# AUTHN-001 — Firebase ID-token revocation: decision memo

Audit item AUTHN-001 (LOW, `docs/security/SECURITY_AUDIT_2026-11-29.md` §4) is the only
deferred finding. Location: `backend/middleware/auth.js:63` —
`admin.auth().verifyIdToken(token)` without `checkRevoked: true`, so a copied,
still-unexpired ID token stays usable after the account is disabled or its refresh
tokens are revoked, until the token's normal ≤1 h lifetime ends.

## Options

| Option | What changes | Cost / risk |
|---|---|---|
| A. Keep as-is (status quo) | Nothing | A stolen token works up to ~1 h after revocation. No extra latency. |
| B. `verifyIdToken(token, true)` | One-line change at `auth.js:63`; Firebase Admin then calls `getAccountInfo` and rejects revoked tokens | One extra Firebase Auth round-trip per API request (the SDK does not cache the revocation check). Latency +~50–200 ms per request; if Firebase Auth is down, all API calls fail closed. |
| C. Short server-side session cache (verify revocation every N minutes per token hash) | `auth.js` wraps verification in a small TTL cache keyed by token hash | Bounded staleness (≤ N min) instead of ≤ 60 min; ~15 lines + a test. Slightly more code to reason about. |

## Risk today, with evidence

- ID tokens are short-lived (Firebase default 1 h), so the exposure window of a
  revoked-but-unexpired token is at most one hour, and only if the token was copied
  off the device (browser console, proxy logs). The app stores no long-lived
  server-side sessions; every request re-verifies the token (`auth.js:63`).
- The data at stake is the user's own snippet collection; there is no
  cross-user admin surface. The audit rated this LOW / "likely".
- SnippetMate is a single-user-scale app (the operator's own account plus whoever
  they invite via Firebase), so the added latency of option B is not user-visible
  at current traffic.

## Recommendation

**Option B now** (`verifyIdToken(token, true)`): it closes the revocation gap
completely, costs one line plus a regression test, and the per-request Auth lookup
is acceptable at this app's scale. If traffic ever grows to where the extra lookup
matters, move to option C with a 5-minute TTL — the memo's fallback.

## Effort

~1 line in `backend/middleware/auth.js` + one test asserting a revoked token gets
401 (mocked `getAccountInfo` throwing `auth/user-disabled` /
`auth/id-token-revoked`). Effort: S.

## Status

Deferred at audit time (2026-11-29) pending this decision. Recommended for the
next minor release; not a blocker for v4.0.0 because the residual risk is a ≤1 h
window on a low-value, single-user dataset, and enabling it is a one-line change
that can ship independently.
