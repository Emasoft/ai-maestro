# Brief — ledger row 30 (lean-worker, dispatched 2026-09-06 ~02:50, returned 02:53 VERDICT: PARTIAL)

READ-ONLY trace task. Repo: ~/ai-maestro (branch governance-rules). Do NOT edit, create, delete, commit, or push anything inside the repo. Do not start project work beyond this brief (RULE 1: no autonomous project assumption).

GOAL: Decide whether the CLI write paths of `trddgrep` run the frontmatter edit guard.

FACTS ALREADY MEASURED (verify, do not trust):
- `~/ai-maestro/lib/trdd-store.ts` line 395: `export function editTrdd(`; line 409: `const guard = validateTrddFieldEdits(` (import at line 28 from './trdd-edit-guard'); line 927: `export function setTrddField(`; line 998: `export function appendTrddSection(`.
- `~/ai-maestro/scripts/trddgrep.mjs` line 1107 imports `setTrddField`; line 1139 imports `appendTrddSection` (both from lib/trdd-store.ts).
- Comments in lib/trdd-doctor.ts:51 and lib/trdd-vocabulary.ts:6 CLAIM the guard "is called FROM trdd-store.ts::editTrdd".

STEPS:
1. `wc -l ~/ai-maestro/lib/trdd-store.ts`; Read the whole file (chunk with offset/limit only if over 2000 lines).
2. Trace: does `setTrddField` call `editTrdd`, or call `validateTrddFieldEdits` itself, or write the file with no guard? Same for `appendTrddSection`. Also: is there ANY other call site of `validateTrddFieldEdits` in the repo (`grep -rn validateTrddFieldEdits ~/ai-maestro/lib ~/ai-maestro/scripts ~/ai-maestro/app`)?
3. Read `~/ai-maestro/scripts/trddgrep.mjs` lines 1090-1180 to confirm which store functions the `set` and `append` verbs call.

REPORT: write `~/ai-maestro/reports/lean-worker/$(date +%Y%m%d_%H%M%S%z)-trdd-store-guard-trace.md` (generate the timestamp with `date`, never type one). Required contents:
- One line exactly `VERDICT: GUARDED` or `VERDICT: UNGUARDED` or `VERDICT: PARTIAL` (PARTIAL = one of set/append guarded, the other not).
- For each of `setTrddField` and `appendTrddSection`: the call chain with `trdd-store.ts:<line>` citations and the quoted lines (verbatim) that prove it.
- Whether the two comments (trdd-doctor.ts:51, trdd-vocabulary.ts:6) are accurate about WHERE the guard is called, and whether that statement covers the CLI paths.
- No home paths in claims about code (cite as `lib/trdd-store.ts:<line>`).

Write scope: ONLY the report file under ~/ai-maestro/reports/lean-worker/. Nothing else.

REPORTING RULES:
- Return to orchestrator ONLY: "[DONE/FAILED] row30 store-guard trace - VERDICT: <word>. Report: <filepath>"
- Max 2 lines back. No code blocks, no file contents.
