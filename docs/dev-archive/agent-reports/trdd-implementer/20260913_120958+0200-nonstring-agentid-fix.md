# Fix: `resolveDesignDir` non-string `agentId` bypass

## File
`lib/trdd-design-dir.ts:13-46` (function `resolveDesignDir`)

## Defect
`if (auth != null && typeof auth.agentId === "string")` used a TYPE test as
an IDENTITY test. A truthy non-string `agentId` (e.g. a number crossing a
JSON boundary) failed the `typeof` check and fell through to the owner
path, where the caller-supplied `requestedAgentId` is honored — more
permissive than the code it replaced.

## Fix
```diff
-  if (auth != null && typeof auth.agentId === "string") {
-    if (auth.agentId === "") {
+  if (auth != null && auth.agentId != null) {
+    const id = typeof auth.agentId === "string" ? auth.agentId : ""
+    if (id === "") {
       return defaultDesignDir()
     }
-    const agent = getAgent(auth.agentId)
+    const agent = getAgent(id)
```
Owner is now reachable ONLY on true absence of identity (`auth === null` or
`agentId == null`); a present-but-malformed `agentId` (empty string or
non-string) falls to the default corpus, never owner power, never
`requestedAgentId`.

## Comment mangling found and fixed
`lib/trdd-design-dir.ts:19-29` — the SECURITY comment block had "--" in
place of em-dash (3 occurrences) and "another agents design/" missing the
apostrophe (1 occurrence). All fixed as part of the same edit. Checked the
rest of the file (imports, docstring, `isValidTrddId`) — no other mangling
found.

## Verification

1. `yarn tsc --noEmit` — **0 errors** (both before and after the fix).
2. `yarn vitest run tests/unit/trdd-design-dir-authz` — **7/7 pass** after
   the fix (before adding the new test).
3. Neuter (`if (false && auth != null && auth.agentId != null)`): predicted
   exactly 2 failures ("...naming ANOTHER agent id..." and "...with no
   requested agentId..."). **ACTUAL: 4 failures** — the prediction was
   wrong; disabling the whole condition also breaks the empty-string and
   registry-miss tests, which likewise depend on entering this branch. All
   3 owner-path tests stayed green as predicted. Restored via `fastedit
   undo`; confirmed by re-running the target test file (7/7 pass) and by
   `fastedit diff` reporting no backup remaining.
4. Added test `tests/unit/trdd-design-dir-authz.test.ts:43-48` — an
   authenticated caller with `agentId: 123 as unknown as string` must get
   the default corpus, never `requestedAgentId`. 8/8 pass. Neutered the
   guard back to `typeof auth.agentId === "string"`: **exactly 1 failure**,
   the new NON-STRING test, as predicted. Restored via `fastedit undo`;
   confirmed clean.

Final state: `yarn tsc --noEmit` 0 errors; `yarn vitest run
tests/unit/trdd-design-dir-authz` 8/8 pass.

## Note on `fastedit --replace`
Two `fastedit edit --replace` calls duplicated a closing `})` when the
snippet included the target `describe(...)`'s own outer call syntax
(observed twice on `describe:resolvedesigndir-gap-hardening-empty`).
Worked around by giving `--replace` only the inner body (without the
`describe("...", () => { ... })` wrapper) — the tool then preserves the
existing wrapper correctly. Not filed further; worked around within scope.

## No git changes made (per instructions).
