# TRDD-GA53VW1Q — status-route user-controlled RegExp (ReDoS) fix

Worker: lean-worker, branch `fix/pillar-cli-issues-165-167`, 2026-09-27.

## Approach choice (acceptance box 1)

**Case-insensitive SUBSTRING match** (`toLowerCase().includes()`), not an anchored/escaped
RegExp. Reason: an anchored-escaped pattern still needs an escape function (itself a
security surface someone must maintain); substring has NO pathological input space —
an `includes()` cannot backtrack. Commit 1b3fc7ee6 ("comprehensive codebase audit —
179 files, ~150 bugs fixed", commit message: "ReDoS: user-controlled RegExp replaced
with string.includes()") had already applied exactly this on the route; this task
verified it end to end and pinned it with the missing focused test.

## Findings

- The vulnerability was in `app/api/agents/role-plugins/status/route.ts` (GET, `?filter=`).
  Commit `fef59c7af` introduced `new RegExp(filterParam, 'i')` built from the query string;
  commit `1b3fc7ee6` replaced it with `filterLower` + `searchStr.includes(filterLower)`
  (route.ts lines 119-120 and 193-197 today). No `new RegExp` remains anywhere under
  `app/api` (grep exit 1).
- The headless-router mirror `services/headless-router.ts` (GET role-plugins/status handler,
  lines ~3612-3680) carries the same substring implementation with the same comment — parity
  confirmed.
- The only existing test (`tests/unit/headless-router-auth-mirror.test.ts:406-414`) drives the
  pathological pattern `(a+)+$` with a FORGED token, so it asserts 401 and never reaches the
  filter code. The substring behavior itself was unpinned.

## Change made

One new file: `tests/unit/role-plugins-status-filter.test.ts` (3 tests, drives the route's
exported GET directly with valid mocked auth and a redirected `os.homedir`):

1. `(a+)+$` filter → 200, `agents: []`, `summary.total: 0`, wall-clock < 2s (asserted on the
   result and elapsed time, never on a timeout — a hung regex would blow past the bound).
2. Benign substring `alp` filters to `alpha-agent` only.
3. Label matching `BETA BOT` (case-insensitive, whitespace) filters to `beta-agent`.

No route code needed changing — the fix pre-existed; this is the pin it lacked.

## Behavior-change note (for the card)

Pre-fix the filter was a regex, so meta-character filters like `^alpha` or `alp.a` had
regex semantics; post-fix they are literals (`^alpha` matches nothing unless a name
contains a literal `^`). That semantic narrowing was accepted when 1b3fc7ee6 landed and
is documented on the route's own comment lines.

## Verification

- `bash scripts/with-node.sh npx vitest run tests/unit/role-plugins-status-filter.test.ts`
  → exit 0, 3 passed (5ms).
- `bash scripts/with-node.sh npx tsc --noEmit` → exit 0.
- `grep -rn "new RegExp" app/api` → no matches (exit 1).
- Not committed, nothing pushed (orchestrator owns commits). Files touched: only the new test.
