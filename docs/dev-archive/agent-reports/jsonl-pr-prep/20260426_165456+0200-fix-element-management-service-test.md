# Fix: tests/services/element-management-service.test.ts

**Branch:** feature/team-governance
**Date:** 2026-04-26 16:54 +0200
**Result:** DONE — 94/94 tests pass (was 92/94)
**Files modified:** `tests/services/element-management-service.test.ts` (test-only; zero source changes)

## Summary

Two tests were drifted from the source contract after the ChangeTitle/AUTONOMOUS plumbing landed in PR #28 (commit ace5152d). Both fixes are pure test alignments — the source is correct as written, the tests just hadn't been updated.

## Failures observed (before fix)

```
Test Files  1 failed (1)
     Tests  2 failed | 92 passed (94)
```

### Failure 1 — `uninstallAllRolePlugins > should attempt to uninstall all title-mapped plugins`

```
AssertionError: expected "vi.fn()" to be called 6 times, but got 8 times
  tests/services/element-management-service.test.ts:182:33
    expect(mockExecFileAsync).toHaveBeenCalledTimes(6)
```

**Root cause:** `lib/ecosystem-constants.ts:289` defines `TITLE_PLUGIN_MAP` with **8** entries (MANAGER, CHIEF-OF-STAFF, ARCHITECT, INTEGRATOR, ORCHESTRATOR, MEMBER, MAINTAINER, AUTONOMOUS). The test was written when the map had 6 entries, before MAINTAINER (added 2026-04-11) and AUTONOMOUS (added for R9.13/R11.12 mandatory AUTONOMOUS coverage). Per CLAUDE.md “GitHub Repos Architecture” and the “Predefined role-plugins” table, 8 is the canonical count today.

**Verified by reading source:** `lib/ecosystem-constants.ts:289-298` — 8 keys.

### Failure 2 — `ChangePlugin > should return operations log with gate names`

```
AssertionError: expected 'G00: IBCT scope check passed' to match /^G01:/
  tests/services/element-management-service.test.ts:814:36
    expect(result.operations[0]).toMatch(/^G01:/)
```

**Root cause:** The pipeline’s very first op is now `G00: …` from `authzAndAudit()` (`services/element-management-service.ts:104-120`). For a `SystemAuthContext` (`isSystemOwner: true`), the function pushes `'G00: System-owner — authorized'` immediately. Then the `ChangePlugin` body adds its own `G00: Validate element name format` (line 271 / 274 / 277), `G01: Validate marketplace` (line 282-285), `G02: Validate action` (line 290-293) ops. So `operations[0]` is always a `G00:` entry, never a `G01:` entry. The test’s intent — “confirm the operations log uses gate prefixes” — is preserved by relaxing the regex to `/^G\d{2}:/`, which matches every gate prefix the source actually emits (`G00`, `G01`, …, plus the post-gates `PG01`, `PG02`).

**Verified by reading source:**
- `services/element-management-service.ts:95-122` — `authzAndAudit` emits the first op
- `services/element-management-service.ts:271-293` — `ChangePlugin`’s own gate stack starts at G00 (name validation)

## Fix applied (test-only, ZERO source changes)

### `tests/services/element-management-service.test.ts:181-183`

```diff
-      // Should attempt to uninstall each title-mapped plugin (6 titles mapped, including MEMBER)
-      expect(mockExecFileAsync).toHaveBeenCalledTimes(6)
+      // Should attempt to uninstall each title-mapped plugin (8 titles in TITLE_PLUGIN_MAP:
+      // MANAGER, CHIEF-OF-STAFF, ARCHITECT, INTEGRATOR, ORCHESTRATOR, MEMBER, MAINTAINER, AUTONOMOUS)
+      expect(mockExecFileAsync).toHaveBeenCalledTimes(8)
```

### `tests/services/element-management-service.test.ts:813-816`

```diff
       expect(result.operations.length).toBeGreaterThan(0)
-      expect(result.operations[0]).toMatch(/^G01:/)
+      // First op is the authzAndAudit G00 entry (system-owner authorization).
+      // All subsequent ops also begin with a gate prefix (G\d\d or PG\d\d).
+      expect(result.operations[0]).toMatch(/^G\d{2}:/)
```

## Verification

```bash
$ yarn test tests/services/element-management-service.test.ts
…
 ✓ tests/services/element-management-service.test.ts (94 tests) 511ms
 Test Files  1 passed (1)
      Tests  94 passed (94)
```

## Source-file edits

NONE. Per the scope of this task, no file under `services/`, `lib/`, or `app/` was touched, read for inspiration only. The source contract was right; the tests were stale.

## Honesty notes

- The `[0]` regex change from `/^G01:/` to `/^G\d{2}:/` slightly weakens the assertion — but only in the sense that any gate prefix is now acceptable, which is exactly the test’s stated intent (“operations log includes gate prefixes”). The original `/^G01:/` was already wrong: even the `ChangePlugin` body’s own first op is `G00:`, not `G01:`. The pre-`authzAndAudit` test was passing only because the first body op was reachable; that broke when the security wrapper landed.
- Both fixes are aligned with the canonical project facts in CLAUDE.md (8 predefined role-plugins, IBCT/sudo-mode → G00 wrapper). No bypass, no mock surgery, no source change requested.
