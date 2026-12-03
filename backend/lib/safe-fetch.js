'use strict';

// Fetch the <title> of a user-supplied URL without letting the request reach
// anything that is not on the public internet (SSRF protection).
//
// - only http/https on the default ports, no credentials in the URL
// - the address the socket actually connects to is checked inside the DNS
//   lookup, so a name that resolves to a private address (or changes between
//   check and connect) is refused
// - redirects are followed by hand, each hop checked the same way
// - one deadline for the whole operation and a cap on bytes read

const http = require('node:http');
const https = require('node:https');
const dns = require('node:dns');
const net = require('node:net');

const MAX_REDIRECTS = 3;
const TIMEOUT_MS = 5000;
const MAX_BYTES = 256 * 1024;
const USER_AGENT = 'Mozilla/5.0 (compatible; SnippetMate/1.0)';

const blocked = new net.BlockList();
/** @type {[string, number][]} */
const BLOCKED_V4 = [
  ['0.0.0.0', 8], // "this" network
  ['10.0.0.0', 8], // private
  ['100.64.0.0', 10], // carrier-grade NAT
  ['127.0.0.0', 8], // loopback
  ['169.254.0.0', 16], // link-local, cloud metadata
  ['172.16.0.0', 12], // private
  ['192.0.0.0', 24], // IETF protocol assignments
  ['192.0.2.0', 24], // documentation
  ['192.168.0.0', 16], // private
  ['198.18.0.0', 15], // benchmarking
  ['198.51.100.0', 24], // documentation
  ['203.0.113.0', 24], // documentation
  ['224.0.0.0', 4], // multicast
  ['240.0.0.0', 4], // reserved, broadcast
];
for (const [addr, prefix] of BLOCKED_V4)
  blocked.addSubnet(addr, /** @type {any} */ (prefix), 'ipv4');
/** @type {[string, number][]} */
const BLOCKED_V6 = [
  ['::', 127], // unspecified and loopback
  ['64:ff9b::', 96], // NAT64
  ['100::', 64], // discard
  ['2001:db8::', 32], // documentation
  ['fc00::', 7], // unique local
  ['fe80::', 10], // link-local
  ['ff00::', 8], // multicast
];
for (const [addr, prefix] of BLOCKED_V6)
  blocked.addSubnet(addr, /** @type {any} */ (prefix), 'ipv6');

class BlockedUrlError extends Error {
  constructor(message) {
    super(message);
    this.name = 'BlockedUrlError';
  }
}

/** True when the address is not a public unicast address. */
function isBlockedAddress(address) {
  const family = net.isIP(address);
  if (family === 4) return blocked.check(address, 'ipv4');
  // IPv4-mapped IPv6 (::ffff:a.b.c.d) is matched against the IPv4 rules.
  if (family === 6) return blocked.check(address, 'ipv6');
  return true; // not an IP address at all
}

/** Parse and check the URL itself. Throws BlockedUrlError. */
function parseAllowedUrl(raw) {
  if (typeof raw !== 'string' || raw.length > 2048) {
    throw new BlockedUrlError('URL must be a string of at most 2048 characters');
  }
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new BlockedUrlError('Not a valid URL');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new BlockedUrlError('Only http and https URLs are allowed');
  }
  if (url.username || url.password) {
    throw new BlockedUrlError('URLs with credentials are not allowed');
  }
  if (url.port !== '') {
    throw new BlockedUrlError('Only the default ports are allowed');
  }
  // URL.hostname keeps the brackets around IPv6 literals.
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (net.isIP(host) && isBlockedAddress(host)) {
    throw new BlockedUrlError('Address is not allowed');
  }
  return url;
}

/** dns.lookup replacement that refuses private results. */
function guardedLookup(hostname, options, callback) {
  dns.lookup(hostname, options, (err, address, family) => {
    if (err) return callback(err);
    const list = Array.isArray(address) ? address : [{ address, family }];
    if (list.length === 0 || list.some((a) => isBlockedAddress(a.address))) {
      return callback(new BlockedUrlError('Address is not allowed'));
    }
    callback(null, address, family);
  });
}

function requestOnce(url, { allowPrivate, signal, maxBytes = MAX_BYTES, stopAtHeadEnd = false }) {
  return new Promise((resolve, reject) => {
    const lib = url.protocol === 'https:' ? https : http;
    const req = lib.get(
      url,
      {
        headers: { 'User-Agent': USER_AGENT, Accept: 'text/html,application/xhtml+xml' },
        lookup: allowPrivate ? undefined : guardedLookup,
        signal,
      },
      (res) => {
        const status = res.statusCode || 0;
        if (status >= 300 && status < 400 && res.headers.location) {
          res.resume();
          return resolve({ redirect: res.headers.location });
        }
        const chunks = [];
        let size = 0;
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          res.destroy();
          resolve({ body: Buffer.concat(chunks).subarray(0, maxBytes).toString('utf8') });
        };
        res.on('data', (chunk) => {
          if (done) return;
          size += chunk.length;
          chunks.push(chunk);
          const text = Buffer.concat(chunks).toString('utf8');
          if (stopAtHeadEnd) {
            const headEnd = text.toLowerCase().indexOf('</head>');
            if (headEnd !== -1) {
              // Only the <head> is needed for metadata; stop reading here.
              chunks.length = 0;
              chunks.push(Buffer.from(text.slice(0, headEnd + 7), 'utf8'));
              return finish();
            }
          }
          if (size >= maxBytes) {
            // Enough to find what we need; stop reading.
            finish();
          }
        });
        res.on('end', () => {
          if (done) return;
          done = true;
          resolve({ body: Buffer.concat(chunks).toString('utf8') });
        });
        res.on('error', (err) => {
          if (done) return;
          done = true;
          reject(err);
        });
      }
    );
    req.on('error', reject);
  });
}

function extractTitle(html) {
  const match = html.match(/<title[^>]*>([^<]*)<\/title>/i);
  return match ? match[1].replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim().slice(0, 300) : '';
}

// ---------------------------------------------------------------------------
// Article metadata, read from the page <head> only (never the body).
// ---------------------------------------------------------------------------

// The metadata fetch stops at </head> or this cap, whichever comes first.
const HEAD_MAX_BYTES = 64 * 1024;
// Each JSON-LD block is capped before JSON.parse, so a huge script tag cannot
// exhaust memory or CPU (ReDoS/DoS hardening for the parser path).
const JSONLD_MAX_BYTES = 32 * 1024;
const MAX_FIELD = 500;

/** Decode the handful of HTML entities that appear in <head> values. */
function decodeEntities(value) {
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

/** Trim, collapse whitespace and cap the length of an extracted field. */
function cleanField(value) {
  if (typeof value !== 'string') return '';
  return decodeEntities(value).replace(/\s+/g, ' ').trim().slice(0, MAX_FIELD);
}

/**
 * All <meta> tags of the head as {key, content} pairs, where key is the
 * property= or name= attribute. Attribute parsing is bounded per tag, and the
 * head itself is byte-capped, so no regex here can backtrack catastrophically.
 */
function extractMetaTags(head) {
  const metas = [];
  const tagRe = /<meta\s[^>]*>/gi;
  let tagMatch;
  while ((tagMatch = tagRe.exec(head)) !== null) {
    const tag = tagMatch[0];
    if (tag.length > 4096) continue; // one absurdly long tag is not metadata
    const attrs = {};
    const attrRe = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
    let attrMatch;
    while ((attrMatch = attrRe.exec(tag)) !== null) {
      attrs[attrMatch[1].toLowerCase()] = attrMatch[2] ?? attrMatch[3] ?? '';
    }
    const key = attrs.property || attrs.name;
    if (key && attrs.content !== undefined)
      metas.push({ key: key.toLowerCase(), content: attrs.content });
  }
  return metas;
}

function metaValue(metas, ...keys) {
  for (const key of keys) {
    const hit = metas.find((m) => m.key === key);
    if (hit) {
      const value = cleanField(hit.content);
      if (value) return value;
    }
  }
  return '';
}

/** <link rel="canonical" href="..."> — only http/https URLs are kept. */
function extractCanonical(head) {
  const re = /<link\s[^>]*>/gi;
  let match;
  while ((match = re.exec(head)) !== null) {
    const tag = match[0];
    if (!/rel\s*=\s*(?:"[^"]*"|'[^']*')/i.test(tag)) continue;
    const rel =
      (tag.match(/rel\s*=\s*"([^"]*)"/i) || tag.match(/rel\s*=\s*'([^']*)'/i) || [])[1] || '';
    if (!/(^|\s)canonical(\s|$)/i.test(rel)) continue;
    const href = (tag.match(/href\s*=\s*"([^"]*)"/i) ||
      tag.match(/href\s*=\s*'([^']*)'/i) ||
      [])[1];
    if (!href) continue;
    try {
      const url = new URL(href);
      if (url.protocol === 'http:' || url.protocol === 'https:') return url.toString();
    } catch {
      // not an absolute URL — ignore
    }
  }
  return '';
}

/** Parse the JSON-LD blocks of the head (each capped at JSONLD_MAX_BYTES). */
function extractJsonLd(head) {
  const blocks = [];
  const re =
    /<script[^>]*type\s*=\s*(?:"application\/ld\+json"|'application\/ld\+json')[^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = re.exec(head)) !== null) {
    const raw = match[1].slice(0, JSONLD_MAX_BYTES);
    try {
      blocks.push(JSON.parse(raw));
    } catch {
      // malformed JSON-LD is skipped, never fatal
    }
  }
  return blocks;
}

/** Flatten a JSON-LD node or its @graph into a list of nodes. */
function jsonLdNodes(block) {
  const nodes = [];
  const walk = (node) => {
    if (Array.isArray(node)) return node.forEach(walk);
    if (!node || typeof node !== 'object') return;
    nodes.push(node);
    if (Array.isArray(node['@graph'])) node['@graph'].forEach(walk);
  };
  walk(block);
  return nodes;
}

function jsonLdType(node) {
  const t = node['@type'];
  const list = Array.isArray(t) ? t : [t];
  return list.filter((x) => typeof x === 'string').map((x) => x.toLowerCase());
}

function firstAuthorName(author) {
  if (typeof author === 'string') return cleanField(author);
  if (Array.isArray(author)) {
    for (const a of author) {
      const name = firstAuthorName(a);
      if (name) return name;
    }
    return '';
  }
  if (author && typeof author === 'object' && typeof author.name === 'string') {
    return cleanField(author.name);
  }
  return '';
}

/** Normalize an ISO-ish date to YYYY-MM-DD (UTC), or '' when unparseable. */
function normalizeDateValue(value) {
  if (typeof value !== 'string' || !value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

/**
 * Extract article metadata from a page <head> (OpenGraph + JSON-LD + title +
 * canonical). og:description is returned as a hint only — callers must never
 * store it as snippet content.
 */
function extractMetadata(headHtml) {
  const head = String(headHtml || '');
  const metas = extractMetaTags(head);
  const jsonLd = extractJsonLd(head).flatMap(jsonLdNodes);
  const article = jsonLd.find((n) =>
    jsonLdType(n).some((t) => t === 'newsarticle' || t === 'article')
  );

  const title =
    metaValue(metas, 'og:title', 'twitter:title') ||
    (article && typeof article.headline === 'string' ? cleanField(article.headline) : '') ||
    (article && typeof article.name === 'string' ? cleanField(article.name) : '') ||
    extractTitle(head);

  const publication =
    metaValue(metas, 'og:site_name') ||
    (article && article.publisher && typeof article.publisher === 'object'
      ? cleanField(article.publisher.name || '')
      : '') ||
    (article && typeof article.publisher === 'string' ? cleanField(article.publisher) : '');

  const author =
    metaValue(metas, 'article:author', 'author', 'twitter:creator') ||
    (article ? firstAuthorName(article.author) : '');

  const publishedRaw =
    metaValue(metas, 'article:published_time', 'datepublished', 'date') ||
    (article && typeof article.datePublished === 'string' ? article.datePublished : '');
  const published_at = normalizeDateValue(publishedRaw);

  return {
    title,
    publication,
    author,
    published_at,
    canonical_url: extractCanonical(head),
    // Hint only: never store this as snippet content.
    description_hint: metaValue(metas, 'og:description', 'description', 'twitter:description'),
  };
}

/**
 * Fetch the page title of a public URL.
 * `options.allowPrivate` and `options.allowPorts` exist for tests against a
 * local server and must never be set from request input.
 */
async function fetchTitle(rawUrl, options = {}) {
  const { allowPrivate = false, allowPorts = false, timeoutMs = TIMEOUT_MS } = options;
  const check = (value) => {
    if (!allowPrivate && !allowPorts) return parseAllowedUrl(value);
    const url = new URL(value);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      throw new BlockedUrlError('Only http and https URLs are allowed');
    }
    return url;
  };

  const signal = AbortSignal.timeout(timeoutMs);
  let url = check(rawUrl);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const result = await requestOnce(url, { allowPrivate, signal });
    if (result.redirect === undefined) return extractTitle(result.body);
    let next;
    try {
      next = new URL(result.redirect, url).toString();
    } catch {
      throw new BlockedUrlError('Invalid redirect');
    }
    url = check(next);
  }
  throw new Error('Too many redirects');
}

/**
 * Fetch article metadata of a public URL, reading only the page <head>
 * (stops at </head> or HEAD_MAX_BYTES). Same SSRF guard, redirect limit and
 * deadline as fetchTitle. `options.allowPrivate` exists for tests only.
 */
async function fetchMetadata(rawUrl, options = {}) {
  const { allowPrivate = false, allowPorts = false, timeoutMs = TIMEOUT_MS } = options;
  const check = (value) => {
    if (!allowPrivate && !allowPorts) return parseAllowedUrl(value);
    const url = new URL(value);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      throw new BlockedUrlError('Only http and https URLs are allowed');
    }
    return url;
  };

  const signal = AbortSignal.timeout(timeoutMs);
  let url = check(rawUrl);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const result = await requestOnce(url, {
      allowPrivate,
      signal,
      maxBytes: HEAD_MAX_BYTES,
      stopAtHeadEnd: true,
    });
    if (result.redirect === undefined) return extractMetadata(result.body);
    let next;
    try {
      next = new URL(result.redirect, url).toString();
    } catch {
      throw new BlockedUrlError('Invalid redirect');
    }
    url = check(next);
  }
  throw new Error('Too many redirects');
}

module.exports = {
  fetchTitle,
  fetchMetadata,
  extractMetadata,
  extractMetaTags,
  HEAD_MAX_BYTES,
  JSONLD_MAX_BYTES,
  parseAllowedUrl,
  isBlockedAddress,
  guardedLookup,
  extractTitle,
  BlockedUrlError,
  MAX_BYTES,
};
