# Split decideTrddVerb out of lib/trdd-authz.ts

Moved to lib/trdd-verb-decision.ts (bodies byte-identical, diff-verified): LADDER, LEGACY_TIER, str (now exported, trdd-authz still uses it), readMinApproval, resolveActor (private), trddActorIdentity, decideTrddVerb. Relative imports only.
trdd-authz.ts: imports trimmed, `export { readMinApproval, trddActorIdentity, decideTrddVerb } from './trdd-verb-decision'` added.

## Importers (all via trdd-authz, unchanged, all resolve; tsc clean)
lib/trdd-approval-token.ts (readMinApproval); app/api/trdd/[id]/{route,archive,promote,refuse,approve}/route.ts; app/api/trdd/create/route.ts; scripts/trddgrep.mjs:1678 (decideTrddVerb, untouched; can now point at trdd-verb-decision.ts);
tests: sudo-guard-strict-agent-coverage, trdd-archivable-states, trdd-authz-toctou, trdd-create-route-mandate, manage-trdd-authorization, trdd-authz-archive-authority, trdd-archive-checklist-gate, trdd-identity, tests/api/trdd-archive-route.

## Neuter run
Added `import 'next/server'` to trdd-verb-decision.ts: test "pulls in nothing from node_modules/next/" went RED (1 failed, control green). Reverted (cmp identical to backup, 0 next imports).

## Bundle proof (/tmp/3p-split)
- entry -> trdd-verb-decision.ts: node prints `function`, no __dirname.
- entry -> trdd-authz.ts (control): `ReferenceError: __dirname is not defined in ES module scope`.

## Checks
tsc --noEmit: rc 0, 0 lines. eslint (3 touched files): rc 0, 0 lines. vitest: new test + 9 importer test files = 10 files, 119 tests passed.
