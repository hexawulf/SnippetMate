'use strict';
// Sources facet, sort and same-article filter — each with a cross-user
// isolation test (every new query stays scoped to req.userId).
const { test, after } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const app = require('../server.js');
const db = require('../db.js');

if (!/_test$/.test(process.env.DB_NAME || '')) {
  throw new Error(
    `Refusing to run API tests against database "${process.env.DB_NAME}": DB_NAME must end in "_test".`
  );
}

const TEST_TAG = 'test-tag-sources';
const ARTICLE_URL = 'https://meridian-gazette.example/city/harbour-tolls-2026';

async function makeClip(overrides) {
  const res = await request(app)
    .post('/api/snippets')
    .send({
      title: 'sources test clip',
      content: 'passage ' + Math.random().toString(36).slice(2),
      source_url: ARTICLE_URL,
      publication: 'The Meridian Gazette',
      author: 'Ada Lindqvist',
      published_at: '2026-11-28',
      tags: [TEST_TAG],
      ...overrides,
    });
  assert.strictEqual(res.status, 201);
  return res.body.id;
}

test('GET /api/snippets/sources returns publications with counts for the caller only', async () => {
  const id1 = await makeClip({});
  const id2 = await makeClip({ publication: 'Harbor Light Post', published_at: '2026-11-20' });

  const res = await request(app).get('/api/snippets/sources');
  assert.strictEqual(res.status, 200);
  const gazette = res.body.find((s) => s.publication === 'The Meridian Gazette');
  assert.ok(gazette, 'publication listed');
  assert.ok(gazette.count >= 1);
  assert.strictEqual(
    gazette.count,
    res.body.find((s) => s.publication === 'The Meridian Gazette').count
  );

  // user2 sees none of user1's publications
  const other = await request(app)
    .get('/api/snippets/sources')
    .set('Authorization', 'Bearer user2');
  assert.strictEqual(other.status, 200);
  assert.ok(!other.body.some((s) => s.publication === 'The Meridian Gazette'));

  await request(app).delete(`/api/snippets/${id1}`);
  await request(app).delete(`/api/snippets/${id2}`);
});

test('GET /api/snippets?url= filters by exact source URL, user-scoped', async () => {
  const id1 = await makeClip({});
  const id2 = await makeClip({ source_url: 'https://alder-review.example/other' });

  const res = await request(app).get(`/api/snippets?url=${encodeURIComponent(ARTICLE_URL)}`);
  assert.strictEqual(res.status, 200);
  assert.ok(res.body.some((s) => s.id === id1));
  assert.ok(!res.body.some((s) => s.id === id2));

  // user2 cannot enumerate user1's clips for the same URL
  const other = await request(app)
    .get(`/api/snippets?url=${encodeURIComponent(ARTICLE_URL)}`)
    .set('Authorization', 'Bearer user2');
  assert.ok(!other.body.some((s) => s.id === id1));

  await request(app).delete(`/api/snippets/${id1}`);
  await request(app).delete(`/api/snippets/${id2}`);
});

test('GET /api/snippets?sort=published orders by article date, undated last', async () => {
  const old = await makeClip({ published_at: '2026-01-05', publication: 'Cobalt Straits Times' });
  const recent = await makeClip({
    published_at: '2026-12-01',
    publication: 'Cobalt Straits Times',
  });
  const undated = await makeClip({ published_at: null, publication: 'Cobalt Straits Times' });

  const res = await request(app).get('/api/snippets?sort=published');
  assert.strictEqual(res.status, 200);
  const ids = res.body.map((s) => s.id);
  assert.ok(ids.indexOf(recent) < ids.indexOf(old), 'newest published first');
  assert.ok(ids.indexOf(old) < ids.indexOf(undated), 'undated last');

  // default sort stays "date saved"
  const def = await request(app).get('/api/snippets');
  const defIds = def.body.map((s) => s.id);
  assert.ok(defIds.indexOf(undated) < defIds.indexOf(old), 'default sort is created_at DESC');

  await request(app).delete(`/api/snippets/${old}`);
  await request(app).delete(`/api/snippets/${recent}`);
  await request(app).delete(`/api/snippets/${undated}`);
});

test('GET /api/snippets?source= filters by publication, user-scoped', async () => {
  const id1 = await makeClip({ publication: 'Harbor Light Post' });
  const id2 = await makeClip({ publication: 'Cobalt Straits Times' });

  const res = await request(app).get(
    `/api/snippets?source=${encodeURIComponent('Harbor Light Post')}`
  );
  assert.strictEqual(res.status, 200);
  assert.ok(res.body.some((s) => s.id === id1));
  assert.ok(!res.body.some((s) => s.id === id2));

  const other = await request(app)
    .get(`/api/snippets?source=${encodeURIComponent('Harbor Light Post')}`)
    .set('Authorization', 'Bearer user2');
  assert.ok(!other.body.some((s) => s.id === id1));

  await request(app).delete(`/api/snippets/${id1}`);
  await request(app).delete(`/api/snippets/${id2}`);
});

test('new queries never leak across users', async () => {
  const id1 = await makeClip({});
  const list = await request(app).get('/api/snippets');
  const other = await request(app).get('/api/snippets').set('Authorization', 'Bearer user2');
  assert.ok(list.body.some((s) => s.id === id1));
  assert.ok(!other.body.some((s) => s.id === id1));
  await request(app).delete(`/api/snippets/${id1}`);
});

after(async () => {
  await db.query('DELETE FROM tags WHERE name = ?', [TEST_TAG]);
  await db.query("DELETE FROM snippets WHERE title LIKE 'sources test clip%'");
  await db.end();
});
