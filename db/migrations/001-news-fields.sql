-- Migration 001 — news-reading fields on snippets (v4.0.0).
-- Additive and idempotent: safe to run more than once. Run as the app user:
--   mysql -u snippetmate_user -p snippetmate < db/migrations/001-news-fields.sql
--
-- Columns: note (the reader's own thought), publication, author,
-- published_at (article date), plus an index for the Sources facet.
-- The FULLTEXT index ft_title_content is deliberately NOT extended with
-- `note`: no query uses MATCH ... AGAINST (search is LIKE-based), so a
-- FULLTEXT rebuild (InnoDB INPLACE rebuild, short write lock at start/end)
-- would buy nothing. `note` is searchable through the same LIKE path.

SET NAMES utf8mb4;

SELECT COUNT(*) INTO @has_note
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'snippets' AND COLUMN_NAME = 'note';
SET @sql = IF(@has_note = 0,
  'ALTER TABLE snippets ADD COLUMN note TEXT NULL AFTER content',
  'SELECT ''note column already present'' AS info');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SELECT COUNT(*) INTO @has_publication
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'snippets' AND COLUMN_NAME = 'publication';
SET @sql = IF(@has_publication = 0,
  'ALTER TABLE snippets ADD COLUMN publication VARCHAR(200) NULL AFTER source_url',
  'SELECT ''publication column already present'' AS info');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SELECT COUNT(*) INTO @has_author
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'snippets' AND COLUMN_NAME = 'author';
SET @sql = IF(@has_author = 0,
  'ALTER TABLE snippets ADD COLUMN author VARCHAR(200) NULL AFTER publication',
  'SELECT ''author column already present'' AS info');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SELECT COUNT(*) INTO @has_published_at
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'snippets' AND COLUMN_NAME = 'published_at';
SET @sql = IF(@has_published_at = 0,
  'ALTER TABLE snippets ADD COLUMN published_at DATE NULL AFTER author',
  'SELECT ''published_at column already present'' AS info');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SELECT COUNT(*) INTO @has_idx
  FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'snippets' AND INDEX_NAME = 'idx_user_publication';
SET @sql = IF(@has_idx = 0,
  'ALTER TABLE snippets ADD KEY idx_user_publication (user_id, publication)',
  'SELECT ''idx_user_publication already present'' AS info');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
