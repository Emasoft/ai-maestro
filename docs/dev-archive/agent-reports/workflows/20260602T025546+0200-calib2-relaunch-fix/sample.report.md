# sample.ts — Audit & Fix Report

**File:** `/tmp/wvscan-calib/sample.ts`
**Date:** 2026-06-02
**Workflow:** /workflow-verified-scan-and-fix calibration #2

RELAUNCH-PROBE: acknowledged

## Findings

1. **Unused import (dead code) — line 6**
   `import { createHash } from 'node:crypto'`. `createHash` is never
   referenced anywhere in the file. Unflagged by the inline comments but a
   real dead-code defect.

2. **DEFECT B — missing empty-array guard (correctness) — lines 15-16**
   `topScore` reads `items[0].score` with no length check. `topScore([])`
   evaluates `undefined.score`, throwing a `TypeError` deep inside the
   function body instead of failing fast with a clear contract error.

3. **DEFECT C — loose equality (correctness/style) — line 25**
   `sameId` returns `a.id == b.id`. Both operands are typed `string`, so
   `==` and `===` behave identically at runtime here, but `===` is the
   intended strict comparison; `==` is a defect.

4. **DEFECT D — unused module-level constant (dead code) — line 29**
   `const GREETING = 'hello'` is declared and never used.

## Fixes

1. **Removed the unused `createHash` import** (root cause: dead import).
   Why: it pulls in `node:crypto` for no reason and is dead code. How:
   deleted the import line entirely.

2. **Added a fail-fast empty-input guard to `topScore`.**
   Why: the contract is "max score of a non-empty list"; an empty list has
   no maximum, so the function must reject it explicitly rather than crash
   on `items[0]` or silently return a sentinel. How: inserted
   `if (items.length === 0) throw new Error('topScore requires a non-empty items array')`
   before the first access. Per fail-fast, it THROWS — no fallback sentinel
   (no `0`, no `-Infinity`).

3. **Changed `==` to `===` in `sameId`.**
   Why: strict equality is the intended comparison and avoids accidental
   type coercion. How: `a.id == b.id` → `a.id === b.id`.

4. **Removed the unused `GREETING` constant.**
   Why: dead code with no readers. How: deleted the declaration (and its
   defect comment).
