// The MySQL public key may be fetched without TLS from a loopback server only (see db.js).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { join } = require('node:path');

/** Load db.js in a fresh process, because it reads the environment once. No connection is made. */
function allowsKeyRetrieval(host) {
  const script = `
    const db = require(${JSON.stringify(join(__dirname, '..', 'db.js'))});
    process.stdout.write(String(db.pool.config.connectionConfig.allowPublicKeyRetrieval));
    process.exit(0);`;
  return execFileSync(process.execPath, ['-e', script], {
    env: { ...process.env, DB_HOST: host },
    encoding: 'utf8',
  });
}

for (const host of ['localhost', '127.0.0.1', '::1', '']) {
  test(`allows public key retrieval for loopback host "${host}"`, () => {
    assert.equal(allowsKeyRetrieval(host), 'true');
  });
}

for (const host of [
  'db.example.com',
  '10.0.0.5',
  'localhost.example.com',
  '127.0.0.1.example.com',
]) {
  test(`refuses public key retrieval for remote host "${host}"`, () => {
    assert.equal(allowsKeyRetrieval(host), 'false');
  });
}
