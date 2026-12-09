# Remediate the npm security advisories (cross-spawn, dompurify, glob, terser, minimatch)

## Context

The repository had 6 open pendências, 5 of them Dependabot alerts on
`package-lock.json` (8 alerts, because `cross-spawn` and `glob` had more than
one advisory each) plus one open Dependabot pull request.

| # | Severity | Package | Advisories | Vulnerable range | Installed | First patched |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | critical | `cross-spawn` (dev) | GHSA-w3gc-668g-rf8f, GHSA-m6qr-m48x-3xhh, GHSA-ghv9-86vm-4v8m | `>=7.0.0 <7.1.1` | 7.0.6 | 7.1.1 |
| 2 | high | `dompurify` (**runtime**) | GHSA-hrxw-jjj6-2g2j | `<3.5.0` | 3.4.18 | 3.5.0 |
| 3 | medium | `glob` (dev) | GHSA-c6wh-w8c3-cv3g, GHSA-qxr8-q827-836c | `<=14.0.5` / `>=13.0.5 <=14.0.5` | 13.0.7, 14.0.2, 8.1.0, 7.2.3 | 14.0.6 |
| 4 | medium | `terser` (dev) | GHSA-6jpm-p5cq-9q44 | `>=5.0.0 <5.51.3` | 5.51.2 | 5.51.3 |
| 5 | low | `minimatch` (dev) | GHSA-3924-r96c-gp9w | `>=11.0.6 <=11.0.9` | 11.0.9 (our override) | 11.0.10 |
| 6 | low | PR #2 | Dependabot bump `dompurify` 3.4.18 → 3.5.0, CI green | — | — | merged |

Facts that drive the solution:

- Only `dompurify` is a **runtime** dependency, and it is inlined into
  `assets/shared-bundle.js` (the licence banner carried the version, 3.4.18).
  A lockfile bump without a rebuild would leave the shipped theme sanitising
  with the vulnerable copy, so the fix must include `npm run build`.
- `cross-spawn` is only reachable through `@zendesk/zcli`/Jest dev tooling
  (`execa@5`, `password-prompt`, `@oclif/plugin-update`). `glob` and
  `terser` are development-only too; `terser` is pulled by
  `@rollup/plugin-terser` and by the `vite` copy inside
  `@zendesk/zcli-connectors`.
- `glob` had four installed copies (`13.0.7` from Jest, `14.0.2` from our own
  override, `8.1.0` under `@rollup/plugin-commonjs@25`, `7.2.3` under
  `rimraf@3`/`archiver-utils`). Alert 11 covers **every** version `<=14.0.5`,
  so patching only the root copy would keep the alert open.
- `minimatch` 11.0.9 came from the previous remediation override
  (`plans/2026-11-18-security-alerts-remediation.md`), which is now inside
  the newly published vulnerable range.
- Consumers only use `glob`'s `glob`, `glob.sync`, `globSync`, `hasMagic`
  surface (`jest-config`, `jest-runtime`, `@jest/reporters`, `test-exclude`,
  `archiver-utils/file.js`, `@rollup/plugin-commonjs`, `@zendesk/zcli-themes`
  → `globSync(pattern, { posix: true })`). Only `rimraf@3` uses the removed
  callback form, and it never calls it for plain paths (`hasMagic` is false
  there), which is the only way `@zendesk/zcli-apps` uses it
  (`utils.promisify(rimraf)`).

## Goal

Close all 8 Dependabot alerts without suppressing anything, taking each
package to its latest stable version that is actually compatible with the
consumers in this tree, and keep `npm test`, `npm run typecheck`,
`npm run build`, `npm run validate`, `npm run version:check` and
`npm audit` green — with the rebuilt bundles shipped, because `dompurify` is
runtime code.

## Steps

1. Pre-flight security review: `gh pr list --author app/dependabot --state open`,
   `dependabot/alerts`, `code-scanning/alerts` (0 code-scanning alerts open).
2. Merge PR #2 as-is (mergeable, CI green, only `package.json` +
   `package-lock.json`) → alert 5 fixed on the manifest side.
3. Branch `fix/npm-advisory-remediation`.
4. `package.json`:
   - `dompurify`: `^3.5.1` (latest stable, fixes 3.5.0).
   - `overrides`: replace `glob@^10.0.0 → 14.0.2` and
     `minimatch@>=7.0.0 <11.0.1 → 11.0.9` with a version-bounded pair:
     `glob@<14.0.6 → 15.0.3` (latest stable; still exports `glob`,
     `glob.sync`, `globSync`, `hasMagic`, it only dropped the `globStream*`
     helpers nothing here imports) and
     `minimatch@>=7.0.0 <11.0.10 → 11.0.12` (latest stable, also the floor
     `glob@15` declares).
5. Lockfile: `npm install` + `npm update cross-spawn terser` → `cross-spawn`
   7.1.2 (latest 7.x: 8.0.0 is ESM-only and dropped the callable default the
   three consumers rely on) and `terser` 5.51.4.
6. `npm run build` so `assets/shared-bundle.js` ships DOMPurify 3.5.1 and
   `script.js`/`style.css` are regenerated with terser 5.51.4; commit the
   rebuilt artefacts.
7. Validation: `npm test` (TZ=UTC) with and without `--coverage`,
   `npm run typecheck`, `npm run validate`, `npm run version:check`,
   `npm audit`, plus targeted probes for the forced majors
   (`require("glob").glob.sync`, `globSync(…, { posix: true })`,
   `promisify(require("rimraf"))(plainDir)`, `zcli` template discovery).
8. Docs: rewrite the `### Dependency overrides` table in `docs/setup.md`.
9. Test flake exposed by the coverage run:
   `ApprovalRequestListFilters.test.tsx` asserted the combobox value inside a
   `waitFor` that was **never awaited**, and the assertion could never hold —
   the component is controlled by the `approvalRequestStatus` prop, which the
   test keeps at `any`, and `toHaveValue` receives `undefined` on that element.
   It only "passed" when the rejection landed after the test had finished, so
   the full `--coverage` suite failed 2 out of 3 runs on this branch (and
   passed on `main` by timing luck). The dangling block is replaced by the
   other, real side effect of the handler (`setSearchTerm("")`), which makes
   the suite deterministic.

10. Push, wait for GitHub Actions/CodeQL, re-run the security review
    (`gh run list`, `gh pr checks --watch`) and merge.

## Risks

- **`glob` 15 forced under Jest (`^13.0.6`) and under `@rollup/plugin-commonjs`
  (`^8`)**: a two-major jump. Mitigated by verifying the published typings
  keep the whole surface the consumers use, by probing every call shape
  explicitly and by running the suite with `--coverage` (which exercises
  `@jest/reporters`' glob branch). Fallback: pin the override to `14.0.9`.
- **`rimraf@3` keeps the callback API** and would break on wildcard paths. In
  this tree it is only used by `@zendesk/zcli-apps` on plain directories, so
  `hasMagic` is false and the glob branch is never reached; validated with a
  temp-dir probe and documented in `docs/setup.md`.
- **`cross-spawn` stays on 7.1.2**, not 8.0.0: 8 is ESM-only with named
  `spawn`/`spawnSync` exports, while `execa@5`, `password-prompt` and
  `@oclif/plugin-update` call `require("cross-spawn")` as a function. 7.1.2
  already clears all three advisories.
- **Bundle churn**: the DOMPurify and terser upgrades change the bundles; the
  `build/validate.py` gates (third-party `@license` banners, import map ↔
  `assets/` match) must stay green, and the banner must read 3.5.1.
- **No manual version bump**: `.github/workflows/theme-version.yml` requires
  `manifest.json`, `package.json` and `package-lock.json` to agree; the
  semantic-release job stamps the next patch.
- **Out of scope**: nested `minimatch@5` copies (`filelist`, `readdir-glob`)
  are outside every advisory range and are left untouched.

## Outcome

- PR #2 merged as-is (`dompurify` 3.4.18 → 3.5.0); alert #5 went `fixed`.
- PR #3 (`fix(deps): patch vulnerable npm advisories and rebuild bundles` +
  the test fix) merged; alerts #4, #6, #7, #8, #9, #10 and #11 went `fixed`
  at 2026-12-09T13:46:25Z. **0 open Dependabot alerts, 0 open code-scanning
  alerts, 0 open Dependabot PRs.**
- `npm audit` went from 21 vulnerabilities (1 critical, 1 high) to **0**.
- Semantic release cut `v1.7.1`; `Theme Version`, `CodeQL`,
  `Code scanning AI findings` and `Build Artifacts` all succeeded, and the
  release ZIP was uploaded.
- Final lockfile: `cross-spawn` 7.1.2, `dompurify` 3.5.1, `glob` 15.0.3,
  `minimatch` 11.0.12, `terser` 5.51.4; `assets/shared-bundle.js` carries the
  `DOMPurify 3.5.1` banner.
- `glob` 15 and the forced majors held up: 758/758 tests with and without
  coverage, `tsc --noEmit` clean, `build/validate.py` all gates passed.
