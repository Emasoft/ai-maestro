# loadAgents callers on a corrupt registry (TRDD-8E6XMDEX) — read-only investigation

Branch governance-rules. VERIFIED = I read the lines. INFERRED = not read end to end.

## 1. The catch (VERIFIED)
`lib/agent-registry.ts:210-286` `loadAgents`. ONE `try` wraps `ensureAgentsDir()` (mkdir), `existsSync`, `statSync`, `readFileSync`, `JSON.parse`, the migration block.
- ENOENT: NOT in the catch. `:213` `!fs.existsSync(REGISTRY_FILE)` resets the cache and `return []` silently, no log.
- Any other error (corrupt JSON, EACCES, EBUSY, EISDIR, mkdir failure): `catch (error)` at `:276`, `console.error("[agent-registry] loadAgents failed — returning empty list:", error)` at `:283`, `return []`. The cache `_cachedAgents` is NOT cleared there.
- Valid JSON that is not an array (`{}` or `null`): `:229` `return []` with NO log at all.
So ENOENT and corruption are not distinguished: both give `[]`. Corruption is logged to stderr, non-array JSON is silent.
The block comment at `:276-282` states the `[]` is deliberate ("strictly safer than throwing").

## 2. Callers (grep, all counts exclude `.externbak` and registry-internal; counts are call sites `name(` in lib services app components hooks server.mjs scripts)
| function | call sites | files |
|---|---|---|
| loadAgents (outside registry) | 68 (65 per a narrower grep list; 35 files) | 35 |
| loadAgents (inside lib/agent-registry.ts) | 49 | 1 |
| getAgent | 176 | 70 |
| getAgentByName | 25 | 13 |
| getAgentByNameAnyHost | 8 | 5 |
| getAgentByAlias | 6 | 4 |
| getAgentByLabel / ByPartialName | 1 / 1 | 1 / 1 |
| getAgentBySession | 20 | 11 |
| listAgents | 12 | 10 |
| searchAgents | 2 | 2 |
| resolveAlias | 12 | 1 |
| findAgentByEmail | 2 | 1 |
| getAgentEmailAddresses / getAgentAMPAddresses | 8 / 5 | 1 / 1 |
Dynamic forms: 88 lines match `require(...agent-registry)` or `import(...agent-registry)` (lib services app server.mjs). Examples: `lib/portfolio-check.ts:139` (sync `require`), `app/api/v1/auth/token/route.ts:98`, `services/foreign-approval-service.ts` via `registryNs`.
Not fully enumerated: `tldr references/impact` was NOT run (grep only); INFERRED that counts are within a few of the truth. getEmailIndex/getAMPAddressIndex/findAgentByAMPAddress have 0 outside callers by grep.
Every reader in the file (getAgent*, listAgents, searchAgents, resolveAlias, email/AMP lookups) is built directly on `loadAgents()` (VERIFIED for getAgent :363, getAgentByName :378, listAgents :1056, searchAgents :1329).

## 3. Security-relevant callers on empty list / null
| file:line | conclusion on `[]`/null | verdict |
|---|---|---|
| lib/agent-auth.ts:520-526 `isSoftDeletedAgent` | `getAgent(id,true)` returns null so `Boolean(undefined)` = false = "not soft-deleted". The catch (deny=true) is DEAD: `loadAgents`/`getAgent` never throw (VERIFIED). Used at :176 (AID token), :254 (AMP key), :314 (IBCT) | FAIL-OPEN: a soft-deleted holder with an unrevoked AID token/AMP key/IBCT authenticates when the registry is unreadable. The credential itself is still validated by the other stores. |
| lib/agent-auth.ts:484-506 `findAgentBySessionSecret` | no match, return null, deny | closed (its own catch also dead, harmless) |
| lib/agent-auth.ts:590-605 `assertAidLedgerBacked` (only with enforceAidAssociation on) | agent null, no fingerprint, `return false` | closed |
| lib/agent-auth.ts:530-545 `resolveGovernanceContext` | `isManager` reads governance.json (VERIFIED lib/governance.ts:384), not the registry; non-manager falls to `autonomous` | closed (lowest privilege); a registry-titled architect/integrator is silently demoted |
| lib/portfolio-check.ts:139-148 issuer re-check | issuer not found, `return false`, token denied | closed |
| app/api/v1/auth/token/route.ts:99-117 | fingerprint/alias not found, 404 | closed |
| lib/agent-workdir-policy.ts:122-126 `checkAuthorizedAgentWorkdir` | external workdir with `registered=[]`, refused. Its catch ("registry unreadable, fail closed") is dead for the same reason. Workdirs under ~/agents are allowed without any registry read | closed for external dirs |
| lib/authorization.ts:424-430 (change-title) | target null, deny | closed |
| lib/authorization.ts:1000-1006 `canGuarantorSign`-style (amp-auth.ts:591) | agent null, false | closed |
| lib/authorization.ts lookupGovernanceTitle (~:825) | null title, `autonomous` | closed |
| lib/governance.ts:436,443 `isArchitect`/`isIntegrator` | false | closed (demotion) |
| services/governance-service.ts:262 reachable set | empty list, no reachable agents | closed (denies messaging) |
| services/element-management-service.ts:9886 G08 snapshot + 9894 undo | snapshot of `[]`; `registryDelete` returns false, throws, then `undo` (INFERRED to run on rollback) calls `saveAgents([])` | closed for the delete, but see section 4 (overwrite) |
| server.mjs:1944 workdir invariant | empty, nothing checked | INFERRED neutral |
Only `isSoftDeletedAgent` is a confirmed fail-OPEN; it is the case named in the card. No grant-on-empty path found in the rows above; the other 60+ non-security callers (dashboard lists) simply show no agents.

## 4. Write paths that read through loadAgents then save (VERIFIED unless noted)
`saveAgents` (`lib/agent-registry.ts:322-361`) does an unconditional atomic write; it never checks that the previous file was readable (the `prevAgents` it compares is the cache, not disk).
- createAgent `:537-691`: `agents=loadAgents()` (`[]` on corrupt) then push then `saveAgents(agents)` at `:691`. WOULD OVERWRITE the corrupt registry with a 1-agent file. Also true for a transient EBUSY/EACCES read.
- services/agents-transfer-service.ts:820-834 (import, with and without overwrite): same push-then-save, writes `[imported]`.
- Early-return writers (updateAgent :703, deleteAgent :964, updateAgentStatus :1090, link/unlink/rename/email/AMP etc.): `findIndex===-1` returns before saving, so no overwrite on `[]`. The deleteAgent hard path returns false when the agent is not found (`:968`).
- foreign-approval-service.ts:154-160 and :214-218, agents-repos-service.ts:197-201: save only when an id/index is found, so no overwrite on `[]`.
- element-management-service.ts:9894 G08 undo: `saveAgents(registryBefore)` with a snapshot taken from `loadAgents()` — if the read failed at snapshot time the rollback writes `[]` over the corrupt file (INFERRED that undo runs when G08 itself throws).
- The migration save (`:266`) only runs after a successful array parse, so it cannot clobber.
Result: yes, createAgent and transfer-import turn one bad read into a near-empty registry (lost agents). That is a second, separate risk from the auth one. `saveJsonSafe`/`UnreadableTargetError` exist in `lib/json-io.ts:130` for exactly this, but `saveAgents` does not use them.

## 5. A strict reader already exists (VERIFIED)
`loadAgentsLoud()` at `lib/agent-registry.ts:311` (reads via `readJsonArray`, `lib/json-io.ts:112`): returns `{ok:true,agents}` or `{ok:false,reason:"missing"|"unreadable",error}`. It distinguishes ENOENT (`missing`) from corrupt/non-array/other (`unreadable`). BUT it is ASYNC, uncached, and has exactly one production consumer (`services/element-management-service.ts:8581`, the R51.7 invariant). `isSoftDeletedAgent` and all auth functions in `agent-auth.ts` are SYNCHRONOUS, so they cannot call it as is. Found via `grep -rn loadAgentsLoud` over lib services app server.mjs tests scripts.

## 6. RECOMMENDATION (not verified by running anything)
Smallest change: add one synchronous strict reader beside `loadAgents`, e.g. `loadAgentsStrict(): Agent[]` that reuses the same body but, in the existing `catch` and the non-array branch, THROWS; ENOENT keeps returning `[]` (first-run host unchanged). Make `loadAgents` call it and keep its own `try/catch` returning `[]` for the 60+ lenient callers (no behaviour change for them). Then point ONLY `isSoftDeletedAgent` at a `getAgentStrict`/`loadAgentsStrict` lookup so its already-written `catch` (deny) becomes live. That is one function in agent-registry plus one call site in agent-auth, and the three auth call sites (:176,:254,:314) get fail-closed for free.
Second, separate, small change (own TRDD): make `createAgent` and transfer-import refuse to write when the registry exists but is unreadable (use the strict reader, or `saveJsonSafe`). Do not fold into the auth fix.
Caveat: the dead `catch` blocks in `findAgentBySessionSecret`, `checkAuthorizedAgentWorkdir` and `assertAidLedgerBacked` also claim fail-closed-on-unreadable; they are closed today only by the empty-list outcome, so they would stay correct but should be re-read if the strict reader is adopted there.
