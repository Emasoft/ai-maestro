# TRDD-GIA2LC83 — Dashboard banner for tmux-server keychain alarm

## Files
- `components/TmuxKeychainAlarmBanner.tsx` (new) — client component, polls the alarm
  every 30s, renders nothing while `active:false`, renders a red banner (same visual
  family as `components/MigrationBanner.tsx`) with the alarm's own `message` when active.
- `app/api/system/tmux-keychain-alarm/route.ts` (new) — GET route, MAESTRO-gated via
  `enforceMaestro`, returns `getTmuxServerKeychainAlarm()` verbatim (lib/ untouched, read-only import).
- `app/page.tsx` — wired `<TmuxKeychainAlarmBanner />` next to the existing `<MigrationBanner />`.
- `tests/unit/tmux-keychain-banner.test.tsx` (new; **.tsx not .ts** — JSX in a `.test.ts`
  file fails esbuild transform, matching the repo's existing `password-dialog.test.tsx` precedent).

## Verify
- `bash scripts/with-node.sh npx vitest run tests/unit/tmux-keychain-banner.test.tsx` → 2/2 PASS
- `bash scripts/with-node.sh npx tsc --noEmit` → exit 0, no errors

## Neuter
Edited the banner to `if (true) return null` unconditionally, reran the suite:
- `active alarm: renders the banner carrying the alarm message` → **RED** (expected)
- `clear alarm (active: false): renders nothing, no residue` → still green (vacuously true either way)
Restored the guard; `git diff` on the component is empty (untracked new file, confirmed
byte-identical to the pre-neuter version by content comparison since it has no tracked baseline).
Re-ran both checks post-restore: vitest 2/2 PASS, tsc exit 0.

## Acceptance
- [x] Active alarm (fixture) renders banner + remediation text; clear (`active:false`) → no banner, no residue.
- [x] One test fails when banner is unconditionally hidden — neuter run recorded above.

## Notes
- `docs/SCRIPT-LAYER.md` shows as modified in `git status` — pre-existing, not touched by this worker.
- No lib/** files were written; only imported read-only.
