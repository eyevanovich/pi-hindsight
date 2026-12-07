---
title: "Release"
---

A maintainer starts each release by running **Create release** on `main`. The workflow reads Conventional Commit titles from merged PRs and doesn't open a release PR. Direct commits and non-Conventional PR titles don't count.

A `fix:` PR bumps the patch version, `feat:` bumps the minor version, and a `!` or `BREAKING CHANGE:` marker bumps the major version, even before 1.0. Put reviewed changelog bullets under `## What Changed` in a PR body. Otherwise, the workflow uses the PR title.

## One-time GitHub setup

Create a dedicated GitHub App with **Contents: Read and write** and install it only on `eyevanovich/pi-hindsight`. Add its client ID as the Actions variable `RELEASE_APP_CLIENT_ID` and its private key as the Actions secret `RELEASE_APP_PRIVATE_KEY`. Keep the repository setting that allows Actions to create and approve PRs turned off.

If a branch ruleset requires PRs, allow the App to bypass only that requirement. Keep tag, deletion, and non-fast-forward protections separate. If a tag rule restricts creation of release tags, allow the App to create the matching `vX.Y.Z` tags without giving it permission to move or delete them.

## Release checks

Before publishing a release, run or confirm:

```bash
npm run check
npm run check:coverage
npm run typecheck:tsc
npm run audit:signatures
npm run pack:verify
```

For memory-path changes, also prove the live Hindsight path:

```bash
export HINDSIGHT_BASE_URL=http://localhost:8888
# export HINDSIGHT_API_TOKEN=... # if needed (or HINDSIGHT_API_KEY)
npm run smoke:hindsight
```

`check:release` combines the normal check suite, coverage, secondary `tsc` typecheck, audit signatures, pack verification, and live smoke:

```bash
npm run check:release
```

## Create a release

1. Merge a releasable PR into `main` and dispatch **Create release** on `main`.
2. The workflow prepares the version and changelog, checks the package, and atomically pushes the App's release commit and `vX.Y.Z` tag. It then creates the GitHub Release and starts the cross-platform verification without publishing to npm.

The first release starts after the fork handoff (`1fa589c`). Later releases start after the latest fork tag. The workflow updates `package.json`, `package-lock.json`, `extensions/version.ts`, and `CHANGELOG.md` together.

If the atomic push succeeds but GitHub Release creation fails, create the missing GitHub Release for that **existing tag**, using its changelog section. Don't rerun **Create release** to recover a missing GitHub Release or a failed npm publish; retry verification or publication against the same tag.

## Live smoke

The smoke test creates a temporary bank, retains a unique marker with `updateMode: "append"`, recalls it, and runs `reflect`.

It also exercises:

- official Hindsight client path
- extension Adapter path (`createHindsightClient`)
- memory operations service
- explicit retain/flush/recall/reflect/receipts
- native file retain when the connected server supports it
- directives, mental models, documents, operations, and memory inspection when the connected server supports those endpoints
- tiny Pi JSONL import dry-run/write/recall flow
- GitHub Actions Markdown summary output
- temporary-bank cleanup on success

Step markers include:

```text
bank_ok
retain_ok
recall_ok
reflect_ok
adapter_retain_ok
adapter_recall_ok
adapter_reflect_ok
operations_retain_ok
operations_flush_ok
operations_recall_ok
operations_reflect_ok
operations_receipts_ok
file_retain_ok or file_retain_skipped
directives_ok or directives_skipped
mental_models_ok or mental_models_skipped
document_inspection_ok or document_inspection_skipped
operations_list_ok or operations_list_skipped
memory_inspection_ok or memory_inspection_skipped
clear_observations_ok or clear_observations_skipped
import_dry_run_ok
import_ok
import_recall_ok
cleanup_ok
```

Successful temp banks are cleaned up. Failure artifacts are kept for debugging. If `PI_HINDSIGHT_SMOKE_BANK_ID` points at a configured bank, cleanup is skipped.

## GitHub live integration

The `Hindsight Integration` workflow runs on PRs, nightly schedule, and manual dispatch. It runs live smoke only when enabled.

Required repository variable:

- `HINDSIGHT_INTEGRATION_ENABLED=true`

Required secret when enabled:

- `HINDSIGHT_BASE_URL`

Optional secret and variables:

- `HINDSIGHT_API_TOKEN` (fallback: `HINDSIGHT_API_KEY`)
- `HINDSIGHT_SMOKE_ATTEMPTS`, default `20`
- `HINDSIGHT_SMOKE_CLEANUP_TIMEOUT_MS`, default `5000`
- `PI_HINDSIGHT_SMOKE_BANK_ID`

An unconfigured workflow skip is not release proof for memory-path changes. Capability-gated smoke steps are evidence only for the server capabilities that actually ran; skipped advanced steps must be called out in PR verification notes.

## Publish to npm

For the first release, confirm the upstream license notice and inspect the tarball from the verified tag. Publish that tarball once with your npm account and 2FA to create the public `@eyevanovich/pi-hindsight` package. Track first-release checks in [issue #2](https://github.com/eyevanovich/pi-hindsight/issues/2).

Then, in [npm trusted publishing](https://docs.npmjs.com/trusted-publishers/), set the GitHub owner to `eyevanovich`, repository to `pi-hindsight`, and workflow filename to `publish.yml`. Allow `npm publish`. No npm token is needed in GitHub.

To publish a later release, dispatch **Verify and publish package** on the existing release tag:

```bash
gh workflow run publish.yml --ref vX.Y.Z
```

Manual runs publish by default after verifying the tag, its GitHub Release, and the package. Pass `-f publish=false` to verify without publishing. **Create release** and scheduled runs still only verify.

For older tags that don't include this default, pass `-f publish=true` to publish explicitly.
