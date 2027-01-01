# Ratchet A/B at 3e1dc1a3f^ vs 3e1dc1a3f (tests/unit/amp-curl-abort-ratchet.test.ts)

- PRE (3e1dc1a3f^): rc=0, 3/3 pass.
- POST (3e1dc1a3f): rc=1, 2 pass, FAIL "the scan set is real - a broken scanner must FAIL here": "expected 31 to be greater than 35" (test line 99).
- Verdict: the commit INTRODUCED the failure, by moving call sites out of the scanner's regex reach; the scanner is not broken.
- Mechanism: the commit rewrote the 6 amp-kanban-*.sh scripts' API calls from `VAR=$(curl ...)` to `VAR=$(_aim_curl ...)` (or `printf | _aim_curl`). The scanner regex requires `=$(\s*curl\b`, so `_aim_curl` sites no longer match. Raw grep of that regex over scripts/amp-*.sh: 44 pre, 32 post (scan under set -e: 43 pre per the test comment, 31 post). Floor stays at >35, so it trips.
- The commit changed only tests/unit/amp-kanban-cli-auth.test.ts, cli-secrets-off-argv.test.ts, continuity-cli-restart-self.test.ts; it did NOT touch amp-curl-abort-ratchet.test.ts (its message claims "ratchet ceiling 67 -> 35" which is a different test).
- Side concern (not verified): the ratchet no longer covers the _aim_curl assignments for set -e abort (TRDD-2U56TLBX); fix should extend the regex to `(?:_aim_)?curl` and re-measure the floor.
- Worktrees removed; porcelain --ignored showed only node_modules.
