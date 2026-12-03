'use strict';
// Tests for the <head>-only article metadata fetch (N1) and the per-user
// rate limits on the fetch/import endpoints. No database needed except the
// rate-limit route tests (they run through the app).
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const express = require('express');
const request = require('supertest');

const {
  fetchMetadata,
  extractMetadata,
  parseAllowedUrl,
  BlockedUrlError,
  HEAD_MAX_BYTES,
  JSONLD_MAX_BYTES,
} = require('../lib/safe-fetch.js');

const OG_ONLY = `<html><head>
  <title>Fallback title</title>
  <meta property="og:title" content="OG title &amp; more">
  <meta property="og:site_name" content="The Meridian Gazette">
  <meta name="author" content="Ada Lindqvist">
  <meta property="article:published_time" content="2026-11-28T07:00:00Z">
  <link rel="canonical" href="https://meridian-gazette.example/story/1">
  <meta property="og:description" content="A hint that must never be stored as content.">
</head><body><p>article body, never read</p></body></html>`;

const JSONLD_ONLY = `<html><head>
  <title>Plain title</title>
  <script type="application/ld+json">
  {"@context":"https://schema.org","@type":"NewsArticle","headline":"JSON-LD headline",
   "author":[{"name":"Jonas Beck"}],"datePublished":"2026-11-27",
   "publisher":{"name":"Harbor Light Post"}}
  </script>
</head><body>body</body></html>`;

const BOTH = `<html><head>
  <meta property="og:title" content="OG wins">
  <meta property="og:site_name" content="OG Publication">
  <meta property="article:author" content="OG Author">
  <meta property="article:published_time" content="2026-01-02T00:00:00Z">
  <script type="application/ld+json">{"@type":"Article","headline":"LD headline","author":{"name":"LD Author"},"datePublished":"2026-12-24","publisher":{"name":"LD Pub"}}</script>
</head><body></body></html>`;

const NEITHER = `<html><head><title>Only a title</title></head><body></body></html>`;

test('OpenGraph only', () => {
  const meta = extractMetadata(OG_ONLY);
  assert.strictEqual(meta.title, 'OG title & more');
  assert.strictEqual(meta.publication, 'The Meridian Gazette');
  assert.strictEqual(meta.author, 'Ada Lindqvist');
  assert.strictEqual(meta.published_at, '2026-11-28');
  assert.strictEqual(meta.canonical_url, 'https://meridian-gazette.example/story/1');
  assert.strictEqual(meta.description_hint, 'A hint that must never be stored as content.');
});

test('JSON-LD only (NewsArticle, author array, @graph)', () => {
  const meta = extractMetadata(JSONLD_ONLY);
  assert.strictEqual(meta.title, 'JSON-LD headline');
  assert.strictEqual(meta.publication, 'Harbor Light Post');
  assert.strictEqual(meta.author, 'Jonas Beck');
  assert.strictEqual(meta.published_at, '2026-11-27');
});

test('JSON-LD inside @graph is found', () => {
  const html = `<head><script type="application/ld+json">{"@graph":[{"@type":"Organization","name":"x"},{"@type":"Article","headline":"Graph headline","author":"Solo Author","datePublished":"2026-03-04"}]}</script></head>`;
  const meta = extractMetadata(html);
  assert.strictEqual(meta.title, 'Graph headline');
  assert.strictEqual(meta.author, 'Solo Author');
  assert.strictEqual(meta.published_at, '2026-03-04');
});

test('both present: OpenGraph wins over JSON-LD', () => {
  const meta = extractMetadata(BOTH);
  assert.strictEqual(meta.title, 'OG wins');
  assert.strictEqual(meta.publication, 'OG Publication');
  assert.strictEqual(meta.author, 'OG Author');
  assert.strictEqual(meta.published_at, '2026-01-02');
});

test('neither: falls back to <title>, other fields empty', () => {
  const meta = extractMetadata(NEITHER);
  assert.strictEqual(meta.title, 'Only a title');
  assert.strictEqual(meta.publication, '');
  assert.strictEqual(meta.author, '');
  assert.strictEqual(meta.published_at, '');
  assert.strictEqual(meta.canonical_url, '');
});

test('malformed date yields empty published_at, never throws', () => {
  const meta = extractMetadata(
    '<head><meta property="article:published_time" content="not a date"><title>t</title></head>'
  );
  assert.strictEqual(meta.published_at, '');
  assert.strictEqual(meta.title, 't');
});

test('malformed JSON-LD is skipped, meta tags still work', () => {
  const meta = extractMetadata(
    '<head><meta property="og:title" content="Still here"><script type="application/ld+json">{broken json</script></head>'
  );
  assert.strictEqual(meta.title, 'Still here');
});

test('a huge JSON-LD block is capped before parsing', () => {
  const huge = '{"@type":"Article","headline":"' + 'x'.repeat(10 * 1024 * 1024) + '"}';
  const html = `<head><script type="application/ld+json">${huge}</script><title>cap test</title></head>`;
  const started = Date.now();
  const meta = extractMetadata(html);
  assert.strictEqual(meta.title, 'cap test');
  assert.ok(Date.now() - started < 2000, 'huge JSON-LD was not capped');
  assert.ok(JSONLD_MAX_BYTES <= 64 * 1024);
});

test('fields are length-capped and entity-decoded', () => {
  const decoded = extractMetadata(
    '<head><meta property="og:title" content="A &lt;tag&gt; &amp; B"><title>t</title></head>'
  );
  assert.strictEqual(decoded.title, 'A <tag> & B');
  const capped = extractMetadata(
    `<head><meta property="og:title" content="${'y'.repeat(3000)}"><title>t</title></head>`
  );
  assert.strictEqual(capped.title.length, 500);
});

test('canonical must be absolute http/https', () => {
  const meta = extractMetadata(
    '<head><link rel="canonical" href="/relative/path"><link rel="canonical" href="javascript:alert(1)"><title>t</title></head>'
  );
  assert.strictEqual(meta.canonical_url, '');
});

// --- live fetch behaviour against a local throwaway server -----------------

let server;
let base;
let hits;
let bytesSent;

before(async () => {
  server = http.createServer((req, res) => {
    hits++;
    if (req.url === '/og') {
      res.setHeader('Content-Type', 'text/html');
      return res.end(OG_ONLY);
    }
    if (req.url === '/jsonld') {
      res.setHeader('Content-Type', 'text/html');
      return res.end(JSONLD_ONLY);
    }
    if (req.url === '/huge-after-head') {
      res.setHeader('Content-Type', 'text/html');
      res.write(OG_ONLY);
      const chunk = 'x'.repeat(64 * 1024);
      let sent = 0;
      bytesSent = 0;
      const pump = () => {
        while (sent < 64 * 1024 * 1024) {
          sent += chunk.length;
          bytesSent += chunk.length;
          if (!res.write(chunk)) return res.once('drain', pump);
        }
        res.end();
      };
      res.on('error', () => {});
      return pump();
    }
    if (req.url === '/to-private') {
      res.statusCode = 302;
      res.setHeader('Location', 'http://127.0.0.1:9/private');
      return res.end();
    }
    res.statusCode = 404;
    res.end('<title>nope</title>');
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
  hits = 0;
  bytesSent = 0;
});

after(async () => {
  server.closeAllConnections();
  server.close();
  // the rate-limit test pulls in server.js -> db pool; close it so the
  // test process can exit
  try {
    const db = require('../db.js');
    await db.end();
  } catch {
    // db not loaded in this process
  }
});

test('fetchMetadata reads the head and stops at </head> on a huge page', async () => {
  const started = Date.now();
  const meta = await fetchMetadata(`${base}/huge-after-head`, { allowPrivate: true });
  assert.strictEqual(meta.publication, 'The Meridian Gazette');
  assert.ok(Date.now() - started < 4000, 'did not stop at </head>');
  assert.ok(
    bytesSent < 8 * 1024 * 1024,
    `server sent ${bytesSent} bytes before the client stopped`
  );
  assert.ok(HEAD_MAX_BYTES <= 256 * 1024);
});

test('fetchMetadata follows redirects and parses OG and JSON-LD pages', async () => {
  const og = await fetchMetadata(`${base}/og`, { allowPrivate: true });
  assert.strictEqual(og.title, 'OG title & more');
  const ld = await fetchMetadata(`${base}/jsonld`, { allowPrivate: true });
  assert.strictEqual(ld.title, 'JSON-LD headline');
});

test('redirect to a private address stays blocked (production path)', async () => {
  // Without the test-only allowPrivate, the loopback start URL is refused
  // before any connection, and the redirect target form is refused as well.
  const before = hits;
  await assert.rejects(fetchMetadata(`${base}/to-private`), BlockedUrlError);
  assert.strictEqual(hits, before, 'no connection was made');
  assert.throws(() => parseAllowedUrl('http://127.0.0.1:9/private'), BlockedUrlError);
  assert.throws(() => parseAllowedUrl('http://169.254.169.254/latest/meta-data/'), BlockedUrlError);
});

test('route answers 400 for internal targets and missing url', async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/fetch-metadata', require('../routes/fetch-metadata.js'));

  for (const url of [
    'http://127.0.0.1:8080/api/health',
    'http://10.0.0.5/',
    'http://localhost/',
    'file:///etc/passwd',
  ]) {
    const res = await request(app).post('/api/fetch-metadata').send({ url });
    assert.strictEqual(res.status, 400, url);
    assert.deepStrictEqual(res.body, { error: 'URL not allowed' });
  }
  const missing = await request(app).post('/api/fetch-metadata').send({});
  assert.strictEqual(missing.status, 400);
});

// --- rate limits through the real app (test auth shim) ----------------------

test('fetch endpoints throttle per user at 30/minute', async () => {
  process.env.NODE_ENV = 'test';
  const app = require('../server.js');
  const statuses = [];
  // user2 gets its own bucket; a blocked URL answers fast (400) but still counts
  for (let i = 0; i < 32; i++) {
    const res = await request(app)
      .post('/api/fetch-metadata')
      .set('Authorization', 'Bearer user2')
      .send({ url: 'http://127.0.0.1:9/x' });
    statuses.push(res.status);
  }
  assert.strictEqual(statuses[29], 400, '30th request should still pass the limiter');
  assert.strictEqual(statuses[30], 429, '31st request is throttled');
  assert.strictEqual(statuses[31], 429);
});
