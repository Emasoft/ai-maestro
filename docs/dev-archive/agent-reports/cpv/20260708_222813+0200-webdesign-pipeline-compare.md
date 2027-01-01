# Webdesign plugin — CI/publish pipeline compare vs sibling

**Local repo:** `~/Code/AI-MAESTRO-WEBDESIGN-AGENT` (pkg `ai-maestro-webdesign`, current branch `main`)
**Sibling ref:** `Emasoft/ai-maestro-web-scenario-tester` (default branch `master`)
**Method:** read-only — local filesystem reads + `gh api` raw reads. No clone, no local git.
**Date:** 2026-07-08

## 1. Workflow inventory

| Workflow | Local | Sibling | Publish-critical? |
|---|---|---|---|
| `ci.yml` | ✓ | ✓ | yes (Lint/Validate/Test gate) |
| `notify-marketplace.yml` | ✓ | ✓ | yes (marketplace dispatch) |
| `release.yml` | ✓ | ✓ | yes (release) |
| `cross-refs.yml` | ✓ (extra) | — | no (local-only extra) |

**Verdict: local pipeline set is COMPLETE.** Local carries all 3 sibling
publish-critical workflows (CI, Release, Notify-Marketplace) plus one extra
`cross-refs.yml`. It is a superset of the sibling → nothing publish-critical
is missing. (Step 3 — "sibling workflows with no local counterpart" — is empty.)

## 2. notify-marketplace trigger branch

- Local `notify-marketplace.yml` `on: push: branches: [main]`.
- Local `.git/HEAD` = `refs/heads/main` (default branch of this repo is `main`).
- **Trigger branch = main → YES, correct.** The notify fires on pushes to the
  repo's own default branch.
- Note: `gh api repos/Emasoft/ai-maestro-webdesign` → 404 (repo not yet
  pushed / renamed / no access), so the GitHub-side default branch could not
  be independently confirmed; local HEAD + workflow config agree on `main`.
- Contrast: sibling default branch is `master` and its notify targets
  `branches: [master, main]` — a two-branch trigger. Local's single `[main]`
  is correct for a main-default repo.

## 3. pytest-split dependency

- **Local: NOT needed.** Local `ci.yml` `test` job matrix = `os:
  [ubuntu-latest, macos-latest]` ONLY. It runs plain `uv run pytest tests/ -v`
  — no `--splits`/`--group` shard flags. Local dev deps = `pytest==9.0.3`,
  `pyyaml==6.0.3` (no pytest-split). Correct and self-consistent.
- **Why the sibling DOES need it (the lesson, TRDD-K7P2XR4Q):** sibling
  `ci.yml` test matrix has TWO dimensions — `os` × `group: [1, 2]` — and runs
  `uv run pytest tests/ --splits 2 --group ${{ matrix.group }} -v`. Those flags
  are provided by `pytest-split`; the sibling therefore declares `pytest-split`
  as a dev dep, otherwise every CI test leg dies with "unrecognized arguments:
  --splits --group" (pytest exit 4).
- The local repo does not shard, so the pytest-split lesson does NOT apply to
  it. Its CI test job will run as-is with the current dev deps.

## Conclusion

Local pipeline set is complete for publishing (superset of sibling). Notify
targets `main` correctly. pytest-split is not required because local CI does
not shard tests.
