'use strict';

// Receives Content-Security-Policy violation reports (report-uri and the
// Reporting API). No auth: browsers post reports without credentials.
// Body cap 8 kB, per-IP rate limit, whitelisted fields only, one log line
// per report, always 204. Never log cookies, headers, tokens or query strings.

const express = require('express');
const { createRateLimit } = require('../lib/rate-limit.js');

const MAX_VALUE_LENGTH = 200;
const MAX_REPORTS_PER_REQUEST = 10;
const KEYWORD = /^[a-z][a-z-]{0,30}$/i;
const DIRECTIVE = /^[a-z][a-z-]{0,39}$/;

/** A URL reduced to origin + path: no credentials, query or fragment. Share ids are masked. */
function sanitizeUrl(value) {
  if (typeof value !== 'string' || value === '') return undefined;
  if (KEYWORD.test(value)) return value; // "inline", "eval", "self", ...
  try {
    const url = new URL(value);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return url.protocol;
    const path = url.pathname.replace(/\/shared\/[^/]+/, '/shared/:id');
    return `${url.origin}${path}`.slice(0, MAX_VALUE_LENGTH);
  } catch {
    return '[invalid]';
  }
}

/** Violated directives arrive as the whole directive text; keep only the directive name. */
function sanitizeDirective(value) {
  if (typeof value !== 'string' || value === '') return undefined;
  const name = value.trim().split(/\s+/)[0];
  return DIRECTIVE.test(name) ? name : '[invalid]';
}

function sanitizeNumber(value) {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 10_000_000
    ? value
    : undefined;
}

function pick(body, ...keys) {
  for (const key of keys) {
    if (body[key] !== undefined) return body[key];
  }
  return undefined;
}

function sanitizeOne(raw) {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
  const disposition = pick(raw, 'disposition');
  const report = {
    effectiveDirective: sanitizeDirective(pick(raw, 'effective-directive', 'effectiveDirective')),
    violatedDirective: sanitizeDirective(pick(raw, 'violated-directive', 'violatedDirective')),
    blockedUri: sanitizeUrl(pick(raw, 'blocked-uri', 'blockedURL', 'blockedURI')),
    documentUri: sanitizeUrl(pick(raw, 'document-uri', 'documentURL', 'documentURI')),
    sourceFile: sanitizeUrl(pick(raw, 'source-file', 'sourceFile')),
    lineNumber: sanitizeNumber(pick(raw, 'line-number', 'lineNumber')),
    columnNumber: sanitizeNumber(pick(raw, 'column-number', 'columnNumber')),
    disposition: disposition === 'enforce' || disposition === 'report' ? disposition : undefined,
  };
  if (!report.effectiveDirective && !report.violatedDirective && !report.blockedUri) return null;
  return report;
}

/**
 * Turn a report-uri body ({"csp-report": {...}}), a Reporting API body
 * ([{type, body}]) or a plain violation object into whitelisted fields.
 * Everything else in the payload is dropped.
 */
function sanitizeCspReports(payload) {
  const candidates = [];
  if (Array.isArray(payload)) {
    for (const entry of payload) {
      if (typeof entry === 'object' && entry !== null && entry.type === 'csp-violation') {
        candidates.push(entry.body);
      }
    }
  } else if (typeof payload === 'object' && payload !== null) {
    const legacy = payload['csp-report'];
    candidates.push(legacy !== undefined ? legacy : payload);
  }
  const out = [];
  for (const candidate of candidates.slice(0, MAX_REPORTS_PER_REQUEST)) {
    const report = sanitizeOne(candidate);
    if (report) out.push(report);
  }
  return out;
}

/**
 * @param {{ windowMs?: number, limit?: number }} [options]
 * @returns {import('express').Router}
 */
function createCspReportRouter({ windowMs = 60_000, limit = 30 } = {}) {
  const router = express.Router();
  const limiter = createRateLimit({
    windowMs,
    limit,
    message: 'Too many reports, please slow down.',
    keyFn: (req) => req.ip, // no auth: per client IP (server.js trusts the loopback proxy)
  });
  const parser = express.json({
    limit: '8kb',
    type: ['application/csp-report', 'application/reports+json', 'application/json'],
  });

  router.post('/', limiter, parser, (req, res) => {
    for (const report of sanitizeCspReports(req.body)) {
      console.warn('[csp-violation]', JSON.stringify(report));
    }
    res.status(204).end();
  });

  // eslint-disable-next-line no-unused-vars
  router.use((err, req, res, next) => {
    if (err?.type === 'entity.too.large')
      return res.status(413).json({ error: 'Report too large' });
    res.status(400).json({ error: 'Invalid report' });
  });

  return router;
}

module.exports = {
  router: createCspReportRouter(),
  createCspReportRouter,
  sanitizeCspReports,
};
