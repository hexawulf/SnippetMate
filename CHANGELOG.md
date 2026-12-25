# Changelog

All notable changes to SnippetMate are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [4.0.1] - 2026-12-26

Security and maintenance release. No feature changes and no database migration.

### Fixed

- The backend can log in to a local MySQL 8.4 server again after a server restart or on a fresh install. `mysql2` 3.27 stopped fetching the server's public key without TLS, so the first `caching_sha2_password` login failed with `PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED`. It is now allowed for a loopback `DB_HOST` only. If your database is on another machine, connect through an SSH tunnel or a similar loopback address: a direct connection fails until MySQL has the login cached. CI now runs the backend tests with an empty login cache. No release had this problem; `main` did.

### Security

- Backend: `mysql2` 3.27.0 (was 3.24.6) fixes GHSA-f763-mv98-7rv9 (high: SQL injection when the MySQL server runs in `NO_BACKSLASH_ESCAPES` mode). `semver` 7.8.6 (was 7.7.4) fixes GHSA-rfgr-cjwv-66j6 (moderate: ReDoS in range parsing).
- Frontend: `axios` 1.22.0 (was 1.21.1) fixes GHSA-26pv-57r2-4g6r (moderate: `allowAbsoluteUrls` bypass with a slash-only `baseURL`).

### Added

- `/llms.txt` describes the app for AI search and agents, with a check in the live E2E spec.

### Changed

- Routine updates: Firebase SDK (`@firebase/app` 0.16.8, `@firebase/auth` 1.13.13), `firebase-admin` 14.7.0, Vue 3.5.48, SweetAlert2 11.26.28, Vite 8.4 and the lint and test tools.
- The `snippets` prop of `SnippetList` has an exact type, which the newer `vue-tsc` needs.

## [4.0.0] - 2026-12-03

### Added

- Lint and type gates in both packages: ESLint flat config (eslint-plugin-vue on the frontend), Prettier (`format` / `format:check`), and a checkJs type gate (`tsc -p jsconfig.json` on the backend, `vue-tsc --noEmit` on the frontend). New scripts: `lint`, `lint:fix`, `format`, `format:check`, `typecheck`. CI gained a `lint` job running format check, lint and typecheck for both packages.
- News-reading fields on snippets: `note`, `publication`, `author`, `published_at` (additive, idempotent migration `db/migrations/001-news-fields.sql` + matching `db/schema.sql`; index `idx_user_publication` for the Sources facet). Validation limits in `backend/lib/validate.js` (`note` ≤ 20 000 chars, `publication`/`author` ≤ 200, `published_at` must be a real YYYY-MM-DD). The FULLTEXT index is deliberately unchanged: search is LIKE-based, so adding `note` to it would force a production FULLTEXT rebuild for no behavioural gain.
- JSON export is now `snippetmate-export` **version 2** (adds the four fields); import accepts version 1 (unchanged) and version 2, with a test for each.
- Markdown export renders the passage as a blockquote followed by a citation line ("— Publication · Author · date · [source](url)") and the note; the card shows the passage as a quote, the citation line, and the note in a separate box. The capture form gains Passage / Your note / Publication / Author / Article date fields.
- `db/seed.sql` is now a fully fictional demo dataset (invented publications, authors, quotes, `.example` URLs).
- Article metadata fetch: new `POST /api/fetch-metadata` reads only the page `<head>` (stops at `</head>` or a 64 KiB cap; each JSON-LD block capped at 32 KiB before parsing) through the existing SSRF guard and returns `title`, `publication`, `author`, `published_at`, `canonical_url` and a `description_hint` (never stored). `/api/fetch-title` keeps working for old clients. The capture form's button is now "Fetch details" and fills title/publication/author/date (canonical URL wins as source).
- Per-user rate limits (30/min) on `/api/fetch-title`, `/api/fetch-metadata` and `/api/snippets/import` (in-memory, no new dependency), with a 429 regression test.
- Capture from the reading page, no extension: a bookmarklet (shown in the empty state and the About dialog) opens `/?u=&t=&q=` from `window.getSelection()`, and a PWA Web Share Target (`manifest.webmanifest`, GET) makes Android "Share → SnippetMate" work (iOS: bookmarklet in Safari). Prefill is length-capped, must be an absolute http/https URL, is kept in sessionStorage across the Google sign-in when signed out, and NEVER saves by itself — the capture form opens prefilled and the user presses Save; the N1 metadata fetch then runs automatically for the URL. Prefilled text is rendered as text only (no v-html).
- Find it again: a **Sources** facet (publications with clip counts) next to the tag rail and in the mobile filter strip (`GET /api/snippets/sources`, user-scoped), a sort switch (newest saved / article date, `?sort=published`), and a "same article" link on each card (`?url=`, exact source-URL match). One cross-user isolation test per new query.
- No-login **/demo**: the real workspace components on 14 fictional clips from 5 invented publications (tags, notes, article dates, two clips from one article), read-only — save/edit/delete/import show a "sign in to save" hint, and an E2E test asserts the page makes zero `/api` requests. It exits to the normal app when a real user is signed in and is linked from the signed-out home ("Try the demo").
- Positioning for online news reading (v4.0.0): README intro/features/import-format example, `index.html` title, meta description and OG/Twitter tags, About dialog, sign-in screen and empty states now pitch clipping passages from articles (bookmarklet / Share Target, publication·author·date, note, sources) instead of code. "AI prompts", "MDN or SourceForge" and "Keep-inspired" are gone from all new public copy (historical CHANGELOG entries unchanged); the About dialog mentions CodePatchwork once for code. No-login `/demo` linked from the signed-out home.
- Cite and share out: "Copy as Markdown quote" and "Copy citation" buttons on each card (clipboard only, no server call), plus a Wayback Machine link per source URL (opens `https://web.archive.org/web/*/<url>` only).
- Sources facet is now enforced server-side: `GET /api/snippets?source=<publication>` filters by exact publication (still user-scoped), with an isolation test.
- Playwright E2E suite (`frontend/e2e/`, 54 tests across desktop Chromium and a Pixel 7 project): signed-out home and headers, signed-in workspace CRUD, capture form incl. prefill/bookmarklet flow, axe WCAG 2.1 AA checks, 390px geometry (Save button stays in the viewport and hit-testable with the on-screen keyboard up, both themes), UI screenshots, and a read-only live spec (`npm run test:e2e:live`, skipped locally). New scripts: `test:e2e`, `test:e2e:live`, `build:e2e`. The auth seam is compile-time gated to `--mode e2e` and CI asserts the production bundle contains neither `e2eAuth` nor `seed-demo`. CI gained an `e2e` job (MySQL 8.4 service, backend in test mode on :5096, `vite preview` on :5099 proxying `/api`, `playwright install --with-deps chromium`). `vite preview` now proxies `/api` (config: `preview.proxy`).
- `dateStrings: ['DATE']` on the MySQL pool so `published_at` DATE columns are returned as `YYYY-MM-DD` strings instead of shifting a day in non-UTC timezones.
- CSP violation collection: `POST /api/csp-report` (no auth, 8 kB body cap, per-IP rate limit 30/min keyed on the real client — the backend trusts only the loopback nginx proxy (`trust proxy: loopback`), so spoofed `X-Forwarded-For` hops are ignored — whitelisted fields only — URLs reduced to origin+path with query strings stripped, share ids masked — one log line per report, always 204). `deploy/nginx/snippetmate.com.conf` (repo copy) now sends `report-uri /api/csp-report` and `report-to csp-endpoint` plus a `Reporting-Endpoints` header with the Report-Only policy.
- The theme-init script moved from inline in `index.html` to `public/theme-init.js`: Prettier had reformatted the inline bytes, which silently broke the `sha256-…` hash in the CSP `script-src` (found by re-hashing; on main the hash matched). With an external file, `script-src 'self'` covers it and no hash can drift; the stale hash is removed from the repo nginx conf. Note for deploy: apply the conf change together with the v4.0.0 dist (until then the old inline script is only reported, never blocked, because the header is Report-Only).
- Tag-driven release workflow (`.github/workflows/release.yml`, `v*` tags): audits production dependencies in both packages (`npm audit --omit=dev --audit-level=high` must be 0), checks the tag against both `package.json` versions, and publishes a `git archive` source tarball, one CycloneDX SBOM per package (`npm sbom --omit=dev --sbom-format=cyclonedx`) and a single `SHA256SUMS`, attested with `actions/attest-build-provenance` (SHA-pinned; `id-token: write` + `attestations: write` on that job only). Release notes are extracted from the matching CHANGELOG section; `--verify-tag` requires a signed tag. `frontend/dist` is never built or shipped (the build bakes the Firebase web config). A contract test (`backend/test/release-workflow.test.js`, run by the backend suite in CI) pins all of this.

### Fixed
- Desktop sidebar "All notes" now clears an active Sources filter too (it previously kept the source filter and stayed visually pressed); the mobile chip already did.
- E2E flakiness on desktop: the search/filter/sort spec waits for the `/api/snippets` reload around sort changes and asserts the capture modal is hidden after save. `test:e2e:live` runs green against the live v3 build pre-deploy; v4-only assertions (demo link, `/demo` workspace, CSP `report-uri`) are opt-in via `E2E_LIVE_V4=1` for the post-deploy run. Cloudflare's `/cdn-cgi/rum` beacon is excluded from the no-POST check.

### Changed

- Backend: `dotenv` 17 → 18.0.10 (supersedes Dependabot #11). `server.js` now calls `config({ quiet: true })`: dotenv 18 writes its "injected env" line to stderr, which would have added a line to the error log on every start. SnippetMate uses neither of the features 18 removed (`.env.vault`, `-r dotenv/config` preloading).
- CI runs on Node.js 24 (was 22), the same as production. The Firebase SDK (`@firebase/app` 0.16.7, `@firebase/auth` 1.13.11) requires Node.js 24.12 or newer; the README prerequisites now say so.
- Backend: npm `overrides` pins transitive `websocket-driver` to 0.8.3 (via `firebase-admin` → `faye-websocket`, whose range `>=0.5.1` allows it). 0.7.5 has six published DoS advisories (GHSA-c4gv-fww2-jp3r et al.); `npm audit --omit=dev --audit-level=high` is now 0. SnippetMate uses Firebase Auth only, not the Realtime Database, so the websocket path is dormant.

## [3.0.0] - 2026-11-29

### Changed

- Refreshed the signed-in workspace with a Keep-inspired note grid, roomy cards, quick search, and a label-focused navigation rail in the 0xWulf teal palette.
- Reworked the navigation, empty states, snippet actions, and editor modal for clearer hierarchy and touch-friendly controls.
- Updated both package versions to 3.0.0.

## [2.3.0] - 2026-11-29

### Added

- Security audit report and private vulnerability reporting guidance.
- Report-only Content Security Policy for the reverse proxy.

### Changed

- Ignore dotenv variants while allowing example files, redact API error logs, authenticate before parsing protected request bodies, pin GitHub Actions to verified commit SHAs, and align the proxy body limit with the API.
- Cleanup: keep backend validation limits and frontend dialog accents private, and use the project contact address in the README.

### Fixed

- `/robots.txt` and `/sitemap.xml` are static files in the frontend build (the sitemap was the SPA HTML fallback). `robots.txt` allows crawling and points at `https://www.snippetmate.com/sitemap.xml`. The homepage sets a canonical URL and a meta description.

## [2.2.1] - 2026-11-24

### Changed

- About dialog: the contact list is now a **Developer** line, "Erling Wulf Weinreich (0xWulf) · dev@0xwulf.dev", and a **GitHub Repo** link, matching the About dialogs of the other 0xWulf apps.

## [2.2.0] - 2026-11-24

### Added

- Teal colourway matching sibling apps (`#0f766e` accent, `#0d9488` brand tile, slate neutrals) in `frontend/src/assets/theme.css`.
- Light and dark mode following `prefers-color-scheme`, persisted in `localStorage` with a pre-paint inline script in `frontend/index.html` and a NavBar/sign-in theme toggle (`frontend/src/utils/theme.js` + unit tests).
- Sibling-style signed-out hero screen with logo tile, feature summary, GitHub link, and version footer.
- Responsive mobile tag filter strip (`< md`) and consolidated `Data` export/import dropdown menu in `NavBar`.
- Explicit backend error banner with retry button on load failures, plus distinct empty vs zero-match filter messaging.
- E2E build-mode auth seam (`vite build --mode e2e`) and CI check verifying production builds exclude it.
- `CHANGELOG.md` with release history from v2.0.0 onward.

### Changed

- Dropped Bootswatch "United" (eliminating third-party Google Fonts requests and 56 WCAG AA contrast violations) in favour of plain Bootstrap 5.3 CSS + `theme.css`.
- Replaced duplicate Bootstrap UMD JS bundle (`bootstrap.bundle.min.js`) with direct `bootstrap/js/dist/modal` imports and removed direct `@popperjs/core` dependency (~130 kB smaller JS bundle).
- Replaced `nodemon` with Node's built-in `node --watch server.js` in `backend/package.json` (0 audit vulnerabilities across all deps).
- Updated SweetAlert2 dialogs via shared `frontend/src/utils/swal.js` helper to match the teal accent and light/dark themes.
- Replaced rainbow card borders with neutral 1 px card borders, rendered snippet content in keyboard-focusable `<pre tabindex="0">` blocks, made card and sidebar tags accessible `<button>` filters, and formatted timestamps cleanly.
- Updated `frontend/public/favicon.svg` to the teal brand tile (`#0d9488`) and refreshed `docs/snippetmate_screenshot.png`.

### Fixed

- Replaced real LAN IP addresses and production port in `backend/test/fetch-title.test.js` with generic RFC1918 / localhost addresses.
- Set `application/json` MIME type when downloading JSON exports (`frontend/src/utils/markdown.js`).
- Added missing modal ARIA attributes, form labels, `modal.dispose()` cleanup, and `rel="noopener noreferrer"` on the sidebar GitHub link.
- Updated drifted documentation in `README.md` and `AGENTS.md`.

## [2.1.0] - 2026-06-26

JSON snippet import and export.

- GET /api/snippets/export — authoritative, uid-scoped JSON export (canonical round-trip format).
- POST /api/snippets/import — validation, dedup skip, tag reconciliation, per-snippet transactions.
- NavBar: Import + Export JSON, with post-import list/tag refresh.

Closes the import/export loop from the README.

## [2.0.0] - 2026-06-25

## SnippetMate v2.0.0

First multi-user release of SnippetMate — capture, tag, and search text & code snippets, now with authenticated accounts.

### Highlights

- **Google sign-in (Firebase Auth)** — snippets are now scoped to your account.
- **About modal** — accessible "About" dialog in the navbar with project info and links.

### Fixes

- **Auth: firebase-admin v14 migration** — backend updated to the modular `firebase-admin/app` + `firebase-admin/auth` imports. The legacy `admin.apps` / `admin.auth()` namespace pattern was removed in v12+, which had been causing every authenticated request to fail with a silent 401. Authenticated routes now verify ID tokens correctly.
- **Frontend auth header** — axios request interceptor now attaches the `Authorization` bearer token via `AxiosHeaders.set()`.
- **UI polish** — refined the navbar info button and accessibility labels on the About modal.

### Stack

Vue 3 · Vite · Bootstrap 5 · Express · MySQL 8 · Firebase Auth
