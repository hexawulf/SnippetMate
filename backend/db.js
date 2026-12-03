const mysql = require('mysql2');

const dbConfig = {
  host: process.env.DB_HOST,
  port: process.env.DB_PORT ? Number(process.env.DB_PORT) : undefined,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
};

// Use a pool so that multiple requests can share the same database connection instead of opening a new one each time.
// dateStrings for DATE columns: published_at must serialize as a plain
// YYYY-MM-DD string (a JS Date would shift a day in timezones ahead of UTC).
const pool = mysql.createPool({ ...dbConfig, dateStrings: ['DATE'] });

// With .promise, we can use async/await with the database queries.
module.exports = pool.promise();
