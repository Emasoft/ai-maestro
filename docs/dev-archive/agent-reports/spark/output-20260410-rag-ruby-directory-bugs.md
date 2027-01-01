# Quick Fix Instructions: RAG indexer, embeddings alignment, Ruby parser nesting
Generated: 2026-04-10T00:15:00Z

## Changes Made

Change 1:
- File: `lib/rag/code-indexer.ts`
- Line(s): 478-489
- Change: Replaced manual string `.replace()` with `path.resolve(path.dirname(...))` for nested `../` paths
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS (no new errors)
- Type check: PASS (no errors in file)

Change 2:
- File: `lib/rag/embeddings.ts`
- Line(s): 79-95, 117-136 (tolist early return), 176-195 (fallback path)
- Change: Tracked `validIndices[]` alongside `validTexts[]`; re-expand output to match original input length with zero-vectors for filtered positions; fixed both return paths (tolist and fallback); fixed `embeddingDim` variable shadowing
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS (no new errors)
- Type check: PASS (no errors in file)

Change 3:
- File: `lib/rag/parsers/ruby-parser.ts`
- Line(s): 102-108, 138-142, 172-176, 230-240
- Change: Added `classStack[]` array; push outer context on nested class/module entry; pop on `end` to restore outer context instead of clearing to null
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS (no new errors)
- Type check: PASS (no errors in file)

Change 4:
- File: `services/agents-directory-service.ts`
- Line(s): 36
- Change: NOT A BUG. `rebuildLocalDirectory()` is synchronous (returns `AgentDirectory`, not a Promise). No `await` needed.
- Fix Applied: N/A (no change required)

## Files Modified
1. `lib/rag/code-indexer.ts` - Fix resolveRelativeImport for nested ../ paths using path.resolve
2. `lib/rag/embeddings.ts` - Preserve 1:1 index alignment between input texts and output embeddings
3. `lib/rag/parsers/ruby-parser.ts` - Replace single-variable class tracking with context stack for nesting

## Notes
- Bug 4 (agents-directory-service.ts) was not confirmed: `rebuildLocalDirectory` is synchronous per its definition in `lib/agent-directory.ts:139`.
- Type check shows 11 pre-existing errors in `lib/meeting-registry.ts` and `services/messages-service.ts` (unrelated to these changes).
- The embeddings fix required addressing both return paths (v3 tolist API and fallback data/dims) and a variable shadowing issue (`embeddingDim` declared twice in the same scope).
