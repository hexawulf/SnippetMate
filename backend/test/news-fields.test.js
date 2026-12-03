'use strict';
// News-reading fields (v4.0.0): note, publication, author, published_at —
// validation limits, CRUD round-trip, JSON export v2, import of v1 and v2.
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

const TEST_TAG = 'test-tag-newsfields';

// mysql2 returns DATE columns as a JS Date at local midnight; format in local
// time so the comparison is timezone-independent.
const ymd = (v) => {
  const d = new Date(v);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const NEWS = {
  note: 'Worth re-reading before the hearing.',
  publication: 'The Meridian Gazette',
  author: 'Ada Lindqvist',
  published_at: '2026-11-30',
};

test('create stores the news fields and list returns them', async () => {
  const create = await request(app)
    .post('/api/snippets')
    .send({
      title: 'News fields round-trip',
      content: 'A quoted passage.',
      source_url: 'https://meridian-gazette.example/story/1',
      tags: [TEST_TAG],
      ...NEWS,
    });
  assert.strictEqual(create.status, 201);
  const id = create.body.id;

  const list = await request(app).get('/api/snippets');
  const found = list.body.find((s) => s.id === id);
  assert.ok(found);
  assert.strictEqual(found.note, NEWS.note);
  assert.strictEqual(found.publication, NEWS.publication);
  assert.strictEqual(found.author, NEWS.author);
  assert.strictEqual(ymd(found.published_at), NEWS.published_at);

  const update = await request(app)
    .put(`/api/snippets/${id}`)
    .send({
      title: 'News fields updated',
      content: 'A quoted passage.',
      ...NEWS,
      note: 'Updated note.',
      tags: [TEST_TAG],
    });
  assert.strictEqual(update.status, 200);
  const list2 = await request(app).get('/api/snippets');
  assert.strictEqual(list2.body.find((s) => s.id === id).note, 'Updated note.');

  await request(app).delete(`/api/snippets/${id}`);
});

test('news fields respect the validation limits', async () => {
  const base = { title: 'limits', content: 'c' };
  const cases = [
    [{ ...base, note: 'x'.repeat(20001) }, /note can be at most/],
    [{ ...base, publication: 'x'.repeat(201) }, /publication can be at most/],
    [{ ...base, author: 'x'.repeat(201) }, /author can be at most/],
    [{ ...base, published_at: '2026-02-30' }, /not a real calendar date/],
    [{ ...base, published_at: '30.02.2026' }, /YYYY-MM-DD/],
    [{ ...base, published_at: '2026-13-01' }, /not a real calendar date/],
    [{ ...base, note: 42 }, /note must be text/],
  ];
  for (const [body, re] of cases) {
    const res = await request(app).post('/api/snippets').send(body);
    assert.strictEqual(res.status, 400, JSON.stringify(body).slice(0, 60));
    assert.match(res.body.error, re);
  }
  // A valid date passes.
  const ok = await request(app)
    .post('/api/snippets')
    .send({ ...base, published_at: '2026-02-28' });
  assert.strictEqual(ok.status, 201);
  await request(app).delete(`/api/snippets/${ok.body.id}`);
});

test('export is version 2 and carries the news fields', async () => {
  const create = await request(app)
    .post('/api/snippets')
    .send({
      title: 'Export v2 check',
      content: 'export me',
      source_url: null,
      tags: [TEST_TAG],
      ...NEWS,
    });
  assert.strictEqual(create.status, 201);

  const res = await request(app).get('/api/snippets/export');
  assert.strictEqual(res.status, 200);
  assert.strictEqual(res.body.format, 'snippetmate-export');
  assert.strictEqual(res.body.version, 2);
  const row = res.body.snippets.find((s) => s.title === 'Export v2 check');
  assert.ok(row);
  assert.strictEqual(row.note, NEWS.note);
  assert.strictEqual(row.publication, NEWS.publication);
  assert.strictEqual(row.author, NEWS.author);
  assert.strictEqual(ymd(row.published_at), NEWS.published_at);

  await request(app).delete(`/api/snippets/${create.body.id}`);
});

test('import accepts version 2 files with news fields', async () => {
  const payload = {
    format: 'snippetmate-export',
    version: 2,
    snippets: [
      { title: 'v2 import', content: 'v2 content', source_url: null, tags: [TEST_TAG], ...NEWS },
    ],
  };
  const res = await request(app).post('/api/snippets/import').send(payload);
  assert.strictEqual(res.status, 200);
  assert.strictEqual(res.body.imported, 1);

  const list = await request(app).get('/api/snippets');
  const found = list.body.find((s) => s.title === 'v2 import');
  assert.ok(found);
  assert.strictEqual(found.publication, NEWS.publication);
  assert.strictEqual(ymd(found.published_at), NEWS.published_at);

  await request(app).delete(`/api/snippets/${found.id}`);
});

test('import still accepts version 1 files (no news fields)', async () => {
  const payload = {
    format: 'snippetmate-export',
    version: 1,
    snippets: [{ title: 'v1 import', content: 'v1 content', source_url: null, tags: [TEST_TAG] }],
  };
  const res = await request(app).post('/api/snippets/import').send(payload);
  assert.strictEqual(res.status, 200);
  assert.strictEqual(res.body.imported, 1);

  const list = await request(app).get('/api/snippets');
  const found = list.body.find((s) => s.title === 'v1 import');
  assert.ok(found);
  assert.strictEqual(found.note, null);
  assert.strictEqual(found.publication, null);

  await request(app).delete(`/api/snippets/${found.id}`);
});

test('import rejects unknown versions', async () => {
  const res = await request(app)
    .post('/api/snippets/import')
    .send({ format: 'snippetmate-export', version: 3, snippets: [] });
  assert.strictEqual(res.status, 400);
});

test('news fields never leak across users', async () => {
  const create = await request(app)
    .post('/api/snippets')
    .send({
      title: 'user1 private news clip',
      content: 'only user1 sees this',
      source_url: null,
      tags: [TEST_TAG],
      ...NEWS,
    });
  const id = create.body.id;

  const other = await request(app).get('/api/snippets').set('Authorization', 'Bearer user2');
  assert.ok(!other.body.some((s) => s.id === id));
  const otherExport = await request(app)
    .get('/api/snippets/export')
    .set('Authorization', 'Bearer user2');
  assert.ok(!otherExport.body.snippets.some((s) => s.id === id));

  await request(app).delete(`/api/snippets/${id}`);
});

after(async () => {
  await db.query('DELETE FROM tags WHERE name = ?', [TEST_TAG]);
  await db.query(
    "DELETE FROM snippets WHERE title LIKE '%news%' OR title LIKE '%News%' OR title LIKE 'v1 import' OR title LIKE 'v2 import' OR title LIKE 'Export v2%' OR title LIKE 'limits'"
  );
  await db.end();
});
