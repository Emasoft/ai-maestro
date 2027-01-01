# Configuration, Dependency & Infrastructure Audit

**Date:** 2026-04-03  
**Project:** AI Maestro (Next.js 14 + React 18 + TypeScript)  
**Version:** 0.27.2  
**Auditor:** Claude Opus 4.6

---

## Summary

| Severity | Count |
|----------|-------|
| CRITICAL | 3 |
| HIGH | 8 |
| MEDIUM | 12 |
| LOW | 9 |
| INFO | 5 |
| **Total** | **37** |

---

## 1. package.json

### CRITICAL

**C-01. `form-data` (v4.0.5) — Unused dependency**  
File: `package.json:56`  
No import of `from 'form-data'` or `require('form-data')` exists anywhere in the codebase. The `agents-transfer-service.ts` uses the native `FormData` Web API, not the npm package. This is dead weight (and its transitive deps bloat `node_modules`).  
**Fix:** `yarn remove form-data`

**C-02. `source-map-support` (v0.5.21) — Unused dependency**  
File: `package.json:73`  
No import/require of `source-map-support` exists in any `.ts`, `.tsx`, `.js`, or `.mjs` file. This package is typically needed for Node.js pre-transpilation but `tsx` (which this project uses for runtime) handles source maps natively.  
**Fix:** `yarn remove source-map-support`

**C-03. `minisearch` (v7.2.0) — Unused dependency**  
File: `package.json:61`  
No import of `minisearch` or `MiniSearch` exists anywhere in `lib/`, `services/`, `components/`, or `app/`.  
**Fix:** `yarn remove minisearch`

### HIGH

**H-01. `react-cytoscapejs` (v2.0.0) — Unused dependency**  
File: `package.json:67`  
No import of `react-cytoscapejs` or `CytoscapeComponent` found. `components/AgentGraph.tsx` uses `cytoscape` directly (dynamic import) without this React wrapper.  
**Fix:** `yarn remove react-cytoscapejs`

**H-02. `onnxruntime-node` (v1.21.0) — Not directly imported**  
File: `package.json:63`  
Only referenced in `next.config.js` externals and indirectly via `@huggingface/transformers` in `lib/rag/embeddings.ts`. It is a transitive dependency of `@huggingface/transformers`, so it does not need to be a direct dependency. However, since it is externalized in webpack config, keeping it explicit may be intentional. Verify whether `@huggingface/transformers` actually uses the node backend.  
**Fix:** Verify usage. If `@huggingface/transformers` brings it in transitively, consider removing the direct dep.

**H-03. Package metadata points to upstream (23blocks-OS), not Emasoft fork**  
File: `package.json:8-13`  
`repository.url`, `bugs.url`, `homepage` all point to `https://github.com/23blocks-OS/ai-maestro`. If this is an Emasoft fork, these should be updated to `Emasoft/ai-maestro`.  
**Fix:** Update URLs or leave if intentional (upstream compat).

### MEDIUM

**M-01. Floating major versions with `^` on nearly all deps**  
File: `package.json:44-103`  
While `next` is pinned to `14.2.35` (good), most other deps use `^` which allows minor+patch bumps. Key concern: `@xterm/xterm: "^6.0.0"` could auto-update to 6.x with breaking API changes.  
**Fix:** Consider pinning critical deps (`@xterm/*`, `react`, `react-dom`, `ws`, `node-pty`) to exact versions in a production lockdown.

**M-02. `tsx` uses `~4.21.0` (tilde) while everything else uses `^`**  
File: `package.json:75`  
Inconsistent pinning strategy. The tilde is fine for `tsx` but document why it differs.  
**Fix:** Add a comment in code or CLAUDE.md explaining the tilde pin.

### LOW

**L-01. No `@types/cytoscape` or `@types/cytoscape-dagre` in devDependencies**  
File: `package.json` (missing)  
`types/cytoscape-dagre.d.ts` provides a manual type stub, but `@types/cytoscape` (DefinitelyTyped) would provide full types for the main lib.  
**Fix:** `yarn add -D @types/cytoscape` (optional improvement).

**L-02. `to-ico` (v1.1.5) devDependency — not imported in any source file**  
File: `package.json:100`  
Likely used only in `scripts/generate-social-logos.js`. Since scripts are run manually, this is fine but could be documented.  
**Fix:** Informational only.

**L-03. `sharp` (v0.34.4) devDependency — only referenced in next.config.js externals**  
File: `package.json:98`  
`sharp` is externalized in webpack but not imported in any source file. Next.js uses it internally for image optimization. Fine as devDependency.  
**Fix:** None needed.

---

## 2. tsconfig.json

### INFO

**I-01. Config is well-structured**  
`strict: true` enabled. `bundler` module resolution correct for Next.js 14. `skipLibCheck: true` is standard. `incremental: true` with `noEmit: true` is fine.

### LOW

**L-04. `target: "ES2020"` could be `"ES2022"`**  
File: `tsconfig.json:3`  
Node.js 20+ supports ES2022 features (top-level await, `Error.cause`, array `.at()`). Bumping target enables better codegen.  
**Fix:** Change `"target": "ES2020"` to `"target": "ES2022"`.

---

## 3. next.config.js

### CRITICAL — CORS Misconfiguration

**C-04. `Access-Control-Allow-Origin: *` with `Access-Control-Allow-Credentials: true` is invalid per CORS spec**  
File: `next.config.js:30-34`  
Per the [Fetch specification](https://fetch.spec.whatwg.org/#http-access-control-allow-origin), when `Access-Control-Allow-Credentials` is `true`, `Access-Control-Allow-Origin` MUST be a specific origin (not `*`). Browsers will reject credentialed cross-origin requests with this config.  
**Fix:** Either:
1. Remove `Access-Control-Allow-Credentials: true` (if cookies/auth not needed cross-origin), OR
2. Replace `*` with a dynamic origin based on the request's `Origin` header

### MEDIUM

**M-03. `experimental.optimizePackageImports` — no longer experimental in Next.js 14.2+**  
File: `next.config.js:8-9`  
`optimizePackageImports` graduated from experimental in Next.js 14.1. It can be moved to the top-level config.  
**Fix:** Move from `experimental: { optimizePackageImports }` to top-level `optimizePackageImports`.

**M-04. No security headers configured (X-Content-Type-Options, X-Frame-Options, etc.)**  
File: `next.config.js`  
The `headers()` function only sets CORS headers on `/api/:path*`. Missing standard security headers for all responses:
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: strict-origin-when-cross-origin`  
**Fix:** Add security headers for all paths (`source: '/:path*'`).

---

## 4. .gitignore

### HIGH

**H-04. `llm_externalizer_output/` — 2,753 files on disk, 1,057 tracked in git, NOT in .gitignore**  
File: `.gitignore` (missing entry)  
This directory contains ephemeral LLM analysis reports. Over 1,000 are tracked in git, bloating the repo. The `git status` output shows many pending deletions.  
**Fix:** Add `llm_externalizer_output/` to `.gitignore`. Then `git rm -r --cached llm_externalizer_output/` to untrack.

**H-05. `.mypy_cache/` — Not in .gitignore**  
File: `.gitignore` (missing entry)  
Python type-checker cache. Should never be tracked.  
**Fix:** Add `.mypy_cache/` to `.gitignore`.

**H-06. `.ruff_cache/` — Not in .gitignore**  
File: `.gitignore` (missing entry)  
Python linter cache. Should never be tracked.  
**Fix:** Add `.ruff_cache/` to `.gitignore`.

**H-07. `playwright-report/` — Not in .gitignore**  
File: `.gitignore` (missing entry)  
Test report artifacts. Should not be committed.  
**Fix:** Add `playwright-report/` to `.gitignore`.

### MEDIUM

**M-05. `.serena/` — 3 tracked files, directory not fully gitignored**  
File: `.gitignore` (missing entry)  
`.serena/` has its own `.gitignore` but `project.yml` and `project.local.yml` are tracked. The `.local.yml` file likely contains machine-specific config.  
**Fix:** Consider adding `.serena/` to `.gitignore` or at least `.serena/project.local.yml`.

**M-06. `_dev/` directories not in .gitignore**  
File: `.gitignore` (missing entries)  
The CLAUDE.md describes `docs_dev/`, `scripts_dev/`, `samples_dev/`, `resources_dev/`, `reports_dev/`, `libs_dev/`, `builds_dev/`, `logs_dev/` as gitignored dev folders. But:
- None of these are in `.gitignore`
- 1,118 files across `_dev/` directories ARE tracked in git  
**Fix:** If these are meant to be gitignored (per CLAUDE.md), add them. Otherwise update CLAUDE.md.

**M-07. `rck-*.md` rechecker files in project root — no gitignore pattern**  
File: `.gitignore` (missing entry)  
14 `rck-*.md` files clutter the project root. 9 are tracked, 5 are untracked.  
**Fix:** Add `rck-*.md` to `.gitignore`. Move existing files to `docs_dev/` or `.rechecker/`.

**M-08. `.rechecker/` — gitignored via glob but 30+ files still tracked**  
File: `.gitignore` line with `.rechecker` not found (only matched via rechecker pattern). The `.rechecker/` directory files are still in git index.  
**Fix:** `git rm -r --cached .rechecker/` after confirming `.rechecker` is in `.gitignore`. (Note: `.rechecker` IS present in `.gitignore` as a substring of the existing entry but the directory content is still tracked, suggesting it was added before the gitignore entry.)

---

## 5. ecosystem.config.js (PM2)

### MEDIUM

**M-09. `script: './scripts/start-with-ssh.sh'` — indirection adds fragility**  
File: `ecosystem.config.js:6`  
PM2 launches a bash script that launches `tsx server.mjs`. If the bash script fails (SSH agent issues), PM2's error reporting will be opaque. Consider direct `script: 'server.mjs'` with `interpreter: './node_modules/.bin/tsx'`.  
**Fix:** Optional — current setup works but adds a failure point.

**M-10. No `cwd` set in PM2 config**  
File: `ecosystem.config.js`  
If PM2 is started from a different directory, paths will break. Add explicit `cwd`.  
**Fix:** Add `cwd: '~/ai-maestro'` (or use `__dirname`).

### LOW

**L-05. `listen_timeout: 5000` (5s) may be too short for Next.js cold start**  
File: `ecosystem.config.js:27`  
Next.js 14 production startup can take 3-8 seconds. If it exceeds 5s, PM2 will consider it failed.  
**Fix:** Increase to `listen_timeout: 15000`.

---

## 6. .eslintrc.json

### LOW

**L-06. Minimal eslint config — only extends `next/core-web-vitals`**  
File: `.eslintrc.json:2`  
No custom rules, no TypeScript-specific rules. `next/core-web-vitals` is a reasonable baseline but does not catch unused imports, explicit `any`, or other TS best practices.  
**Fix:** Consider extending `plugin:@typescript-eslint/recommended` if stricter checks desired.

---

## 7. Version Consistency

### INFO

**I-02. All 7 version locations are in sync at 0.27.2**  
Verified consistent in: `version.json`, `package.json`, `README.md` badge, `docs/index.html` (schema + display), `docs/ai-index.html` (schema + prose + quick facts), `scripts/remote-install.sh`, `docs/BACKLOG.md`.

---

## 8. Root Directory Clutter

### HIGH

**H-08. 14 `rck-*.md` rechecker files in project root**  
These are tool artifacts that should not live at the root level. 9 tracked in git, 5 untracked.  
**Fix:** Move to `.rechecker/reports/` or `docs_dev/`. Add `rck-*.md` to `.gitignore`.

### MEDIUM

**M-11. `maestro-credentials.example.yaml` in root**  
File: root level  
Example credential files are fine, but this sits alongside the gitignored `maestro-credentials.yaml`. Naming similarity could lead to accidental commits.  
**Fix:** Informational — current gitignore handles the real file.

**M-12. 6 installer scripts at root level (`install-*.sh`, `update-*.sh`, `verify-*.sh`)**  
Files: `install.sh`, `install-agent-cli.sh`, `install-doc-tools.sh`, `install-graph-tools.sh`, `install-memory-tools.sh`, `install-messaging.sh`, `update-aimaestro.sh`, `update-messaging.sh`, `verify-installation.sh`  
9 shell scripts at root adds noise. These could live in `scripts/installers/`.  
**Fix:** Optional refactor — would need to update all references.

---

## 9. CHANGELOG.md

### MEDIUM

**M-13. Changelog stops at v0.26.0 — current version is 0.27.2**  
File: `CHANGELOG.md:6`  
All changes from v0.26.1 through v0.27.2 (approximately 6 weeks of development) are undocumented. The changelog jumps from 0.26.0 (2026-02-21) to nothing.  
**Fix:** Add entries for v0.26.1 through v0.27.2 covering:
- v0.27.x: Session control (5-state model, stop/restart/approve), network security (Tailscale IP filter), cross-client converter
- v0.26.x: Groups feature, governance simplification, role-plugin marketplace

---

## 10. README.md

### HIGH

**H-09. Broken link: `./plugin/README.md`**  
File: `README.md:285`  
The `plugin/` directory does not exist. Link text: "[Plugin Development](./plugin/README.md)".  
**Fix:** Update to point to the correct docs location (e.g., `./docs/PLUGIN-DEVELOPMENT.md` or the marketplace repo).

### MEDIUM

**M-14. All GitHub links point to `23blocks-OS/ai-maestro`, not `Emasoft/ai-maestro`**  
File: `README.md` (multiple lines: 10-14, 93, etc.)  
Badges, clone URLs, issue links, and discussion links all point to the upstream 23blocks-OS org. If this fork is the active development repo, these should be updated.  
**Fix:** Update all `23blocks-OS/ai-maestro` references to `Emasoft/ai-maestro` (or keep if intentional).

### LOW

**L-07. Quick Start curl references upstream repo**  
File: `README.md:93`  
`curl -fsSL https://raw.githubusercontent.com/23blocks-OS/ai-maestro/main/scripts/remote-install.sh | sh`  
Users of the Emasoft fork would get the upstream script.  
**Fix:** Same as M-14.

---

## 11. Additional Findings

### LOW

**L-08. `tailwind.config.ts` scans non-existent `pages/` directory**  
File: `tailwind.config.ts:5`  
`content: ['./pages/**/*.{js,ts,jsx,tsx,mdx}', ...]` — the `pages/` directory does not exist (App Router only).  
**Fix:** Remove the `./pages/**/*` entry from `content`.

**L-09. CI workflow does not test headless mode**  
File: `.github/workflows/ci.yml`  
Only `yarn test` and `yarn build` are run. No test for headless startup (`MAESTRO_MODE=headless`).  
**Fix:** Add a step to verify headless mode starts without errors.

### INFO

**I-03. `tsconfig.tsbuildinfo` (261KB) — properly gitignored, not tracked. Good.**

**I-04. `yarn.lock` present (297KB) — consistent with yarn v1 lockfile. Frozen lockfile used in CI. Good.**

**I-05. `.env.example` exists with sensible defaults. No `.env.local` present (correct).**

---

## Priority Fix Order

1. **C-04** — CORS misconfiguration (browsers will reject credentialed requests)
2. **H-04-H-07** — Add missing `.gitignore` entries (`llm_externalizer_output/`, `.mypy_cache/`, `.ruff_cache/`, `playwright-report/`)
3. **C-01, C-02, C-03** — Remove unused deps (`form-data`, `source-map-support`, `minisearch`)
4. **H-01** — Remove unused `react-cytoscapejs`
5. **H-08** — Clean up root clutter (`rck-*.md` files)
6. **H-09** — Fix broken `./plugin/README.md` link in README
7. **M-13** — Update CHANGELOG for v0.26.1 - v0.27.2
8. **M-04** — Add security headers to `next.config.js`
9. **M-06, M-07** — Decide on `_dev/` directory and `rck-*.md` gitignore strategy
10. Everything else in order of severity

---

*Generated by config/deps audit agent, 2026-04-03*
