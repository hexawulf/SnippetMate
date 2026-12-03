'use strict';
// POST /api/csp-report — unauthenticated CSP violation collector: 8 kB cap,
// per-IP rate limit, whitelisted fields only, one log line per report, 204.
const { test } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const app = require('../server.js');
const { sanitizeCspReports, createCspReportRouter } = require('../routes/csp-report.js');

test('accepts a legacy report-uri body and logs only whitelisted fields', async () => {
  const lines = [];
  const orig = console.warn;
  console.warn = (...args) => lines.push(args.join(' '));
  try {
    const res = await request(app)
      .post('/api/csp-report')
      .set('Content-Type', 'application/csp-report')
      .send({
        'csp-report': {
          'document-uri': 'https://www.snippetmate.com/?u=https://evil.example&token=SECRET123',
          'violated-directive': 'script-src-elem https://evil.example',
          'blocked-uri': 'https://evil.example/tracker.js?x=1',
          'source-file': 'https://www.snippetmate.com/assets/index.js',
          'line-number': 42,
          'column-number': 7,
          cookie: 'session=SECRET',
          'user-agent': 'should-not-be-logged',
        },
      });
    assert.strictEqual(res.status, 204);
  } finally {
    console.warn = orig;
  }
  assert.equal(lines.length, 1);
  assert.match(lines[0], /^\[csp-violation\] /);
  const logged = JSON.parse(lines[0].slice('[csp-violation] '.length));
  assert.equal(logged.violatedDirective, 'script-src-elem');
  // query strings (tokens) are stripped; origin+path only
  assert.equal(logged.documentUri, 'https://www.snippetmate.com/');
  assert.equal(logged.blockedUri, 'https://evil.example/tracker.js');
  assert.equal(logged.lineNumber, 42);
  assert.ok(!('cookie' in logged));
  assert.ok(!('user-agent' in logged));
  assert.ok(!lines[0].includes('SECRET'));
});

test('accepts a Reporting API array body and caps reports per request', async () => {
  const body = Array.from({ length: 20 }, (_, i) => ({
    type: 'csp-violation',
    body: { 'violated-directive': 'img-src', 'blocked-uri': `https://cdn.example/img${i}.png` },
  }));
  body.push({ type: 'other-type', body: { 'violated-directive': 'script-src' } });
  const res = await request(app)
    .post('/api/csp-report')
    .set('Content-Type', 'application/reports+json')
    .send(body);
  assert.strictEqual(res.status, 204);
  const reports = sanitizeCspReports(body);
  assert.equal(reports.length, 10); // MAX_REPORTS_PER_REQUEST
  assert.ok(reports.every((r) => r.violatedDirective === 'img-src'));
});

test('share-target URLs are masked and keywords kept', () => {
  const [r] = sanitizeCspReports({
    'csp-report': {
      'document-uri': 'https://www.snippetmate.com/shared/abc123XYZ?foo=bar',
      'blocked-uri': 'inline',
    },
  });
  assert.equal(r.documentUri, 'https://www.snippetmate.com/shared/:id');
  assert.equal(r.blockedUri, 'inline');
});

test('garbage bodies still answer 204 but log nothing', async () => {
  const lines = [];
  const orig = console.warn;
  console.warn = (...args) => lines.push(args.join(' '));
  try {
    const res = await request(app)
      .post('/api/csp-report')
      .set('Content-Type', 'application/json')
      .send({ hello: 'world' });
    assert.strictEqual(res.status, 204);
  } finally {
    console.warn = orig;
  }
  assert.equal(lines.length, 0);
});

test('invalid JSON answers 400, oversized body answers 413', async () => {
  const bad = await request(app)
    .post('/api/csp-report')
    .set('Content-Type', 'application/json')
    .send('{"csp-report":');
  assert.strictEqual(bad.status, 400);

  const big = await request(app)
    .post('/api/csp-report')
    .set('Content-Type', 'application/json')
    .send(
      JSON.stringify({ 'csp-report': { 'blocked-uri': 'https://x.example/' + 'a'.repeat(9000) } })
    );
  assert.strictEqual(big.status, 413);
});

test('per-IP rate limit answers 429 once the limit is exceeded', async () => {
  // Dedicated mini-app with limit 3 so the shared default limiter (30/min
  // per IP on the main app) is not exhausted for the other tests.
  const express = require('express');
  const mini = express();
  mini.use('/api/csp-report', createCspReportRouter({ limit: 3 }));
  for (let i = 0; i < 3; i++) {
    const ok = await request(mini)
      .post('/api/csp-report')
      .set('Content-Type', 'application/json')
      .send({ 'csp-report': { 'violated-directive': 'default-src', 'blocked-uri': 'inline' } });
    assert.strictEqual(ok.status, 204, `request ${i + 1} should pass`);
  }
  const limited = await request(mini)
    .post('/api/csp-report')
    .set('Content-Type', 'application/json')
    .send({ 'csp-report': { 'violated-directive': 'default-src', 'blocked-uri': 'inline' } });
  assert.strictEqual(limited.status, 429);
});

test('main app keys the CSP limit on the client IP nginx forwards, not on the proxy', async () => {
  // Behind nginx every request comes from 127.0.0.1; nginx appends the real
  // client (Cloudflare real_ip) as the last X-Forwarded-For hop. Without
  // trust proxy all visitors would share one 30/min bucket.
  const body = { 'csp-report': { 'violated-directive': 'default-src', 'blocked-uri': 'inline' } };
  const send = (xff) =>
    request(app)
      .post('/api/csp-report')
      .set('Content-Type', 'application/json')
      .set('X-Forwarded-For', xff)
      .send(body);
  for (let i = 0; i < 30; i++) {
    assert.strictEqual((await send('203.0.113.7')).status, 204, `request ${i + 1} should pass`);
  }
  assert.strictEqual((await send('203.0.113.7')).status, 429, 'same client is limited');
  assert.strictEqual((await send('203.0.113.8')).status, 204, 'another client has its own bucket');
  // A spoofed left-most hop does not escape the bucket of the real (last) hop.
  assert.strictEqual((await send('198.51.100.9, 203.0.113.7')).status, 429, 'spoofed XFF ignored');
});
