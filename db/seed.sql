-- SnippetMate seed data — FICTIONAL demo dataset (no real outlets, people or quotes).
-- Load order: schema.sql first, then this file, as snippetmate_user:
--   mysql -u snippetmate_user -p snippetmate < db/seed.sql
-- TRUNCATE makes this safe to re-run; it wipes existing rows first.
-- All publications, authors, stories and URLs below are invented; the domains
-- use the reserved .example TLD on purpose.

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

TRUNCATE TABLE snippet_tags;
TRUNCATE TABLE snippets;
TRUNCATE TABLE tags;
TRUNCATE TABLE users;

SET FOREIGN_KEY_CHECKS = 1;

INSERT INTO `users` (`id`, `firebase_uid`, `email`, `display_name`) VALUES (1,'seed-demo','demo@snippetmate.local','Seed Demo');

INSERT INTO `tags` (`id`, `name`) VALUES
  (1,'city'),
  (2,'energy'),
  (3,'markets'),
  (4,'science'),
  (5,'culture'),
  (6,'climate'),
  (7,'transport'),
  (8,'politics');

INSERT INTO `snippets`
  (`id`, `user_id`, `title`, `content`, `note`, `source_url`, `publication`, `author`, `published_at`, `created_at`, `updated_at`) VALUES
  (1,1,'Harbour tolls to rise from March','The council voted 9 to 4 to raise harbour tolls for large vessels, saying the fee has not moved in eleven years and the pier repairs are already behind schedule.','Ask Mira about the resident exemption before the vote.','https://meridian-gazette.example/city/harbour-tolls-2026','The Meridian Gazette','Ada Lindqvist','2026-11-28','2026-11-29 08:12:03','2026-11-29 08:12:03'),
  (2,1,'Harbour tolls: what the 9–4 vote actually decided','A clerk\'s summary of the motion lists three deferred items, including the night-ferry surcharge, which was sent back to committee after residents packed the gallery.','Second clip from the same article — the deferred items matter more than the headline.','https://meridian-gazette.example/city/harbour-tolls-2026','The Meridian Gazette','Ada Lindqvist','2026-11-28','2026-11-29 08:14:41','2026-11-29 08:14:41'),
  (3,1,'Grid operator warns of thin winter reserve','The grid operator said the reserve margin could fall below 4 percent in a cold snap, the lowest since the interconnect was upgraded, and asked large consumers to keep flexibility.','Check whether our supplier has a cold-snap tariff.','https://harbor-light-post.example/energy/winter-reserve-margin','Harbor Light Post','Tomas Bergström','2026-11-25','2026-11-26 07:03:11','2026-11-26 07:03:11'),
  (4,1,'Port retrofit scheme beats its first target','The port authority said the shore-power retrofit reached 61 of 80 berths ahead of schedule, cutting hoteling emissions at the quay by about a fifth.','Worth citing in the office energy note.','https://harbor-light-post.example/climate/shore-power-retrofit','Harbor Light Post','Ines Duarte','2026-11-20','2026-11-21 09:47:55','2026-11-21 09:47:55'),
  (5,1,'Alder Review names its book of the year','The Alder Review chose a debut novel about a lighthouse keeper\'s ledger, praising the way quiet arithmetic carries the whole plot.','Buy the paperback; the library hold list is long.','https://alder-review.example/books/book-of-the-year','The Alder Review','Petra Nilsen','2026-11-30','2026-12-01 10:21:07','2026-12-01 10:21:07'),
  (6,1,'Night train adds a second couchette car','The operator added a second couchette car on the northern night train after weekend occupancy passed 90 percent for six weeks running.','Compare against the flight price for the January trip.','https://cobalt-straits.example/transport/night-train-couchette','Cobalt Straits Times','Yusuf Adeyemi','2026-11-27','2026-11-28 06:58:30','2026-11-28 06:58:30'),
  (7,1,'Fjord survey maps the kelp recovery','A volunteer survey counted kelp on 34 transects and found recovery strongest where boat traffic was restricted, with young fronds reappearing inside two seasons.','Send the link to the coastal group chat.','https://fjord-field.example/science/kelp-recovery-survey','Fjord & Field Journal','Marit Solheim','2026-11-18','2026-11-19 11:36:44','2026-11-19 11:36:44'),
  (8,1,'Markets steady as central bank holds','The central bank held its rate and said the next move depends on two more inflation prints, leaving traders to price a slow path either way.','Nothing to act on; keep the note for the year-end review.','https://meridian-gazette.example/markets/central-bank-holds','The Meridian Gazette','Ravi Chandran','2026-12-01','2026-12-02 08:05:19','2026-12-02 08:05:19');

INSERT INTO `snippet_tags` (`snippet_id`, `tag_id`) VALUES
  (1,1),(2,1),(3,2),(4,6),(5,5),(6,7),(7,4),(8,3);
