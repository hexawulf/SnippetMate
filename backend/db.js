const mysql = require('mysql2');

const dbConfig = {
  host: process.env.DB_HOST,
  port: process.env.DB_PORT ? Number(process.env.DB_PORT) : undefined,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  // MySQL 8.4 accounts use caching_sha2_password. Until the server has the login in its cache
  // (so after every MySQL restart), the driver needs either TLS or the server's public key.
  // mysql2 3.27 refuses to fetch that key without TLS, because someone on the network path could
  // swap it. On loopback there is no such path. For a remote DB_HOST it stays refused.
  allowPublicKeyRetrieval: ['localhost', '127.0.0.1', '::1'].includes(
    process.env.DB_HOST || 'localhost'
  ),
};

// Use a pool so that multiple requests can share the same database connection instead of opening a new one each time.
// dateStrings for DATE columns: published_at must serialize as a plain
// YYYY-MM-DD string (a JS Date would shift a day in timezones ahead of UTC).
const pool = mysql.createPool({ ...dbConfig, dateStrings: ['DATE'] });

// With .promise, we can use async/await with the database queries.
module.exports = pool.promise();
