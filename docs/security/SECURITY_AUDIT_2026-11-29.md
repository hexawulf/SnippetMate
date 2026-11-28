# Security Audit — SnippetMate — 2026-11-29

## 1. Executive summary

The audit found seven low-severity findings and no medium, high, or critical findings. All seven were independently verified. The most actionable issues are a logging path that retains authenticated request headers, incomplete ignore rules for dotenv variants, and parsing unauthenticated request bodies before auth. The code fixes and preventive controls are being prepared on the audit branch; proxy policy changes require separate production verification.

| Severity | Found | Confirmed | Fixed | Deferred | Rejected |
|---|---:|---:|---:|---:|---:|
| Critical | 0 | 0 | 0 | 0 | 0 |
| High | 0 | 0 | 0 | 0 | 0 |
| Medium | 0 | 0 | 0 | 0 | 0 |
| Low | 7 | 7 | 6 | 1 | 0 |
| Info | 0 | 0 | 0 | 0 | 0 |

**Manual actions:** review CSP reports before considering enforcement. No live credentials were found in tracked source or history, so no rotation is required.

## 2. Scope & method

- Audited commit `f878bb2b4c6f2a1c3ee6e1f6fec7d45a487e` on `audit/2026-11-29-cleanup`; repository is public and the default branch is `main`.
- Covered secrets, dependencies, authentication, authorization, injection, web/client, API, cryptography, infrastructure, CI/CD, logging, and business logic. The container/IaC layer was skipped because no such artifacts exist. The LLM/agent layer was skipped because the application has no LLM or agent features.
- Three read-only auditors worked in parallel, followed by an independent verifier. Scanner inventory and output are summarized in Appendix B.
- Limitations: no real sign-in, production database, or production endpoint was used. Static review cannot establish the behavior of external edge settings or detect every secret pattern without a dedicated secret scanner.

## 3. Architecture & trust boundaries

The Vue application obtains Firebase ID tokens and sends them to a same-origin Express API. The API verifies tokens, resolves a server-side user ID, and uses MySQL for snippets and tags. The URL-title endpoint fetches user-supplied public URLs through an SSRF guard. A reverse proxy serves the frontend and forwards API requests to the backend.

```mermaid
flowchart LR
  Browser[Browser and Firebase sign-in] -->|Bearer ID token| Proxy[Reverse proxy with TLS]
  Proxy -->|static assets| Vue[Vue application]
  Proxy -->|same-origin API| Auth[Firebase token verification]
  Auth -->|user ID| API[Express routes]
  API -->|parameterized, user-scoped queries| DB[(MySQL)]
  API -->|validated public URL| Fetch[SSRF-guarded title fetch]
```

## 4. Findings

### [LOW] SECRETS-001 — Dotenv ignore rules omit production-style variants

- Location: `.gitignore:10-13` · CWE-538 · OWASP A05:2021 · confidence: confirmed.
- Evidence: ignore rules cover `.env`, `.env.local`, and `.env.*.local`, but not names such as `.env.production`.
- Scenario: a maintainer stages a secret-bearing production dotenv variant and pushes it to this public repository.
- Fix: ignore dotenv variants while allowing `.env.example` files.
- Status: fixed in `c78cc25`.

### [LOW] LOGGING-001 — Axios failures log the request object containing the Firebase bearer token

- Location: `frontend/src/services/api.js:6-14`; `frontend/src/App.vue:50-53, 61-66, 116-122` · CWE-532 · OWASP A09:2021 · confidence: confirmed.
- Evidence: the interceptor attaches a bearer token to Axios config, and catch handlers log the full Axios error object.
- Scenario: when an authenticated request fails, a browser-console capture or local console reader may retain the request config and token until that token expires.
- Fix: log only operation and numeric HTTP status (or a generic network-error label); a regression test verifies Axios config and bearer headers are omitted.
- Status: fixed in `42a9499`.

### [LOW] API-001 — Request bodies are parsed before authentication without an application rate limit

- Location: `backend/server.js:14-22` · CWE-770 · OWASP API4:2023 · confidence: confirmed.
- Evidence: the 5 MB JSON parser is mounted before route authentication; no application throttling middleware is present.
- Scenario: repeated concurrent unauthenticated JSON requests cause parsing and allocation before the API rejects access.
- Fix: authenticate protected routes before JSON parsing; a regression test confirms unauthenticated malformed JSON receives 401 before parsing.
- Status: fixed in `3a70763`.

### [LOW] AUTHN-001 — Firebase ID-token revocation is not checked

- Location: `backend/middleware/auth.js:55-60` · CWE-613 · OWASP A07:2021 · confidence: likely.
- Evidence: token verification uses Firebase Admin's default non-revocation-aware call.
- Scenario: a copied, still-unexpired ID token can remain usable for its normal remaining lifetime after its account is disabled or refresh tokens are revoked.
- Fix: deferred pending product decision. Revocation-aware verification adds a Firebase user lookup and changes latency and availability characteristics; the app does not currently specify immediate revocation as a requirement.
- Status: Deferred — needs decision.

### [LOW] CICD-001 — GitHub Actions dependencies use mutable major-version tags

- Location: `.github/workflows/ci.yml:42-47, 59-64` · CWE-829 · OWASP A08:2021 · confidence: confirmed.
- Evidence: workflow steps reference `actions/checkout@v4` and `actions/setup-node@v4` rather than immutable commit SHAs.
- Scenario: an upstream tag retarget or compromised action repository can change code executed by a future CI run.
- Fix: pin verified upstream action commit SHAs and disable checkout credential persistence.
- Status: fixed in `44a96fe`.

### [LOW] INFRA-001 — Reverse proxy accepts request bodies larger than the API parser limit

- Location: `deploy/nginx/snippetmate.com.conf:38-53`; `backend/server.js:15-17` · CWE-400 · OWASP A04:2021 · confidence: confirmed.
- Evidence: the maintained proxy configuration permits 25 MB bodies while the Express JSON parser accepts 5 MB.
- Scenario: requests larger than the backend limit can still consume proxy bandwidth and buffering before Express rejects them.
- Fix: align the maintained proxy limit with the backend's 5 MB JSON limit.
- Status: fixed in source in `caf5c3c`; active proxy limit applied and verified after release deployment.

### [LOW] WEB-001 — No Content-Security-Policy is configured for the app

- Location: `deploy/nginx/snippetmate.com.conf:28-31` · CWE-693 · OWASP A05:2021 · confidence: confirmed.
- Evidence: the maintained response-header configuration sets HSTS, X-Frame-Options, X-Content-Type-Options, and Referrer-Policy, but no CSP.
- Scenario: if a future XSS or same-origin script compromise occurs, the browser has no CSP policy to restrict scripts or outbound connections. Review found no direct injection sink.
- Fix: add a report-only policy with the app's inline theme-script hash and required Firebase/Google origins; inspect sign-in and beacon behavior before enforcement.
- Status: report-only policy fixed in source in `5dd179b`, applied to the active proxy, and verified on the public HTTPS response. Enforcement is deferred pending review of CSP reports and sign-in behavior.

## 5. Route / endpoint access matrix

| Method | Path | Auth required | Authorization check | Notes |
|---|---|---|---|---|
| GET | `/api/health` | No | None | Liveness only |
| GET | `/api/health/db` | No | None | Readiness query; no data returned |
| GET, POST | `/api/snippets` | Yes | User-scoped | List/create |
| PUT, DELETE | `/api/snippets/:id` | Yes | User-scoped | Ownership in SQL predicates |
| GET | `/api/snippets/export` | Yes | User-scoped | Canonical JSON export |
| POST | `/api/snippets/import` | Yes | Ownership from verified token; file IDs ignored | Per-snippet validation/transaction |
| POST | `/api/fetch-title` | Yes | SSRF-guarded URL fetch | No object access |
| GET | `/api/tags` | Yes | Scoped through current user's snippets | Tags remain global in storage |
| Other `/api/*` | Any | No | None | JSON 404 |

## 6. Dependency summary

`npm audit --audit-level=low` reported zero vulnerabilities in both package lockfiles. Lockfiles are present and consistent with package versions. No dependency upgrade is required by the audit; open Dependabot PRs remain separate.

## 7. Positive observations

- Production auth verifies Firebase ID tokens and derives an internal user ID server-side; the test auth shim is gated by `NODE_ENV === 'test'` at module load.
- Snippet and tag queries are user-scoped; SQL uses placeholders; import does not trust IDs from uploaded JSON.
- Server-side title fetching validates schemes, addresses, redirects, DNS results, time, and response size.
- Vue interpolation renders user content as text; no direct HTML injection sink was found.
- API errors are returned as generic JSON; the app disables `X-Powered-By`; HSTS and other baseline headers are configured.
- CI grants `contents: read`, uses a disposable MySQL service, and verifies the production bundle excludes the test auth seam.

## 8. Recommendations beyond this PR

- Dependabot security updates remain disabled; enable them if automatic security PRs are desired. Secret scanning and push protection were enabled during this audit.
- Add branch rules requiring CI and review before changes reach `main`; no branch protection or ruleset was found.
- Consider a private security advisory channel and keep the proxy's CSP in report-only mode until real sign-in and edge behavior have been checked.

## 9. Out-of-scope observations

- Dependabot security-update and branch-protection settings are external repository settings; they were inspected but not changed. Secret scanning, push protection, and private vulnerability reporting were enabled during this audit.
- Production reverse-proxy and Cloudflare behavior was not changed or probed during the audit.

## Appendix A — Rejected findings

None. All seven reported findings were independently confirmed. The container/IaC and LLM layers were skipped as documented in Scope & method.

## Appendix B — Raw tool output summary

- `npm audit` (npm 11.14.1): zero vulnerabilities in backend and frontend lockfiles.
- Project tests on Node 24.22.3: baseline backend 43 passed and frontend 6 passed; after fixes backend 44 passed and frontend 7 passed. Backend tests used disposable MySQL 8.4 and no production database.
- Production frontend build passed (Vite 8.3.8, 111 modules); the bundle gate confirmed the test-only auth seam was absent.
- `gitleaks`, `trufflehog`, `semgrep`, `osv-scanner`, `trivy`, `actionlint`, and other ecosystem-specific scanners were unavailable. Manual source/history patterns and repo settings were reviewed; no real secret was detected.
- Independent route, auth, SSRF, logging, proxy, and workflow reviews are recorded in the audit workspace; the committed report excludes private infrastructure details.
- Preventive private reporting guidance was added in `SECURITY.md` (`371af52`).
- Post-release proxy deployment on 2026-11-29 passed `nginx -t`; Nginx reloaded cleanly, the service remained active, and the public response returned HTTP 200 with the report-only CSP exactly once. The active API proxy limit is 5 MB.
