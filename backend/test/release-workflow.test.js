// Contract test for .github/workflows/release.yml — keep the release
// tag-driven, least-privilege, SHA-pinned and free of build output.
// Runs in CI with the backend suite (no database needed).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const workflow = readFileSync(
  join(__dirname, '..', '..', '.github', 'workflows', 'release.yml'),
  'utf8'
);

test('release is tag-driven on v* and reads contents only at the top level', () => {
  assert.match(workflow, /tags: \["v\*"\]/);
  assert.match(workflow, /^permissions:\n {2}contents: read$/m);
});

test('publishes a git-archive tarball, one CycloneDX SBOM per package, and one SHA256SUMS', () => {
  assert.match(workflow, /git archive --format=tar\.gz/);
  const sbomCalls = workflow.match(/npm sbom --omit=dev --sbom-format=cyclonedx/g) || [];
  assert.equal(sbomCalls.length, 2, 'one SBOM for backend, one for frontend');
  assert.match(workflow, /sha256sum "snippetmate-\$\{RELEASE_TAG\}\.tar\.gz"/);
  assert.match(workflow, /snippetmate-\$\{RELEASE_TAG\}-backend-sbom\.cdx\.json/);
  assert.match(workflow, /snippetmate-\$\{RELEASE_TAG\}-frontend-sbom\.cdx\.json/);
  assert.match(workflow, /> SHA256SUMS/);
});

test('never ships frontend/dist and never builds in the release workflow', () => {
  assert.doesNotMatch(workflow, /(?:tar|zip|gz).*dist|dist.*(?:tar|zip|gz)/i);
  assert.doesNotMatch(workflow, /npm run build/);
});

test('least privilege: write permissions only on the release job, with attestation', () => {
  assert.match(workflow, / {6}contents: write\n {6}id-token: write\n {6}attestations: write\n/);
  assert.match(workflow, /actions\/attest-build-provenance@[0-9a-f]{40} # v\d+\.\d+\.\d+/);
  assert.match(workflow, /subject-path: \|\n(?: {10}.*\n)+/);
  const checkouts = workflow.match(/actions\/checkout@[0-9a-f]{40}/g) || [];
  assert.ok(checkouts.length >= 1, 'checkout is SHA-pinned');
  assert.match(workflow, /persist-credentials: false/);
});

test('vulnerability gate: npm audit --omit=dev --audit-level=high in both packages before release', () => {
  const audits = workflow.match(/npm audit --omit=dev --audit-level=high/g) || [];
  assert.equal(audits.length, 2, 'backend and frontend are both audited');
});

test('tag version must match both package.json versions; notes come from the CHANGELOG section', () => {
  assert.match(workflow, /require\("\.\/backend\/package\.json"\)\.version/);
  assert.match(workflow, /require\("\.\/frontend\/package\.json"\)\.version/);
  assert.match(workflow, /heading="## \[\$version\]"/);
  assert.match(
    workflow,
    /gh release create "\$RELEASE_TAG"[\s\S]*--verify-tag[\s\S]*--notes-file release-notes\.md/
  );
});
