# Registries + Locking review
Status: complete

Files reviewed:
- `lib/file-lock.ts` (117 lines)
- `lib/agent-registry.ts` (2668 lines)
- `lib/team-registry.ts` (468 lines)
- `lib/governance.ts` (320 lines)
- `lib/group-registry.ts` (410 lines)
- `lib/signed-ledger.ts` (248 lines)

---

## Critical findings

_(none)_

---

## Major findings

### REG-MAJ-01 — agent-registry.ts: schema migration calls `saveAgents()` without the 'agents' lock

**File:** `lib/agent-registry.ts` (approx. line 210 in `loadAgents()`)
**Category:** Lock acquisition gap / TOCTOU

`loadAgents()` detects whether the `claudeArgs → programArgs` field rename migration is needed
and, if so, calls `saveAgents(agents)` directly — **without** holding the `'agents'` lock.
`loadAgents()` is called from every read path (e.g., `getAgent()`, `listAgents()`) and from
inside `withLock('agents', ...)` write wrappers. Any two concurrent requests that both observe
`needsMigration === true` before either write completes will both write — producing redundant
writes (harmless) — but more critically, if a true write (e.g., `createAgent()`) races with the
unlocked migration save, the two `fs.renameSync()` calls may reorder on the filesystem, causing
the post-migration registry to overwrite a freshly committed write.

**Affected code pattern:**
```typescript
// inside loadAgents(), called WITHOUT withLock('agents'):
if (needsMigration) {
  saveAgents(agents)  // no lock held here
}
```

**Fix:** Gate the migration save with `withLock('agents', ...)`, or run migration in a dedicated
startup function that acquires the lock before the server begins accepting requests.

---

### REG-MAJ-02 — team-registry.ts: `blockAllTeams()` reads and writes teams without the 'teams' lock

**File:** `lib/team-registry.ts` (`blockAllTeams()`)
**Category:** Lock acquisition gap / TOCTOU

`blockAllTeams()` is declared `async` but performs a synchronous `loadTeams()` + mutate +
`saveTeams()` sequence without wrapping the entire operation in `withLock('teams', ...)`. If a
`createTeam()` or `updateTeam()` call (both properly locked) races with `blockAllTeams()`, the
following interleaving is possible:

1. `blockAllTeams()` calls `loadTeams()` — reads current snapshot `S0`.
2. `createTeam()` acquires lock, adds team `T_new`, saves snapshot `S1 = S0 + T_new`.
3. `blockAllTeams()` marks all teams in its stale `S0` as blocked, calls `saveTeams(S0_blocked)`.
4. Team `T_new` is silently lost.

The comment in the source acknowledges the risk but only for a different scenario (migration).

**Fix:** Wrap the entire `blockAllTeams()` body in `return withLock('teams', async () => { ... })`.

---

### REG-MAJ-03 — team-registry.ts: `unblockAllTeams()` reads and writes teams without the 'teams' lock

**File:** `lib/team-registry.ts` (`unblockAllTeams()`)
**Category:** Lock acquisition gap / TOCTOU

Identical structural issue to REG-MAJ-02. `unblockAllTeams()` is a synchronous function that
performs a read → mutate → write cycle without holding the `'teams'` lock. Any concurrent write
(e.g., `deleteTeam()`) racing with `unblockAllTeams()` can clobber the deleted team back into
existence, or silently discard the unblock flag.

**Fix:** Make `unblockAllTeams()` return `Promise<void>` and wrap its body in
`return withLock('teams', () => { ... })`.

---

### REG-MAJ-04 — group-registry.ts: `migrateOpenTeamsToGroups()` writes both `groups.json` and `teams.json` without holding either the 'groups' or 'teams' lock

**File:** `lib/group-registry.ts` (`migrateOpenTeamsToGroups()`, called from `loadGroups()`)
**Category:** Lock acquisition gap / TOCTOU — cross-registry

The migration function atomically writes two files (`groups.json` and `teams.json`) but holds
neither the `'groups'` nor the `'teams'` lock. It acquires only `'groups-migration'`, a lock
name that no other code uses. A concurrent `createTeam()` or `updateTeam()` (which hold
`'teams'`) can race with the migration's write to `teams.json`, producing the same lost-write
scenario described in REG-MAJ-02.

Additionally, the migration is invoked via a fire-and-forget `withLock(...)` call (the Promise
is not awaited inside the synchronous `loadGroups()`):
```typescript
withLock('groups-migration', () => { migrateOpenTeamsToGroups() })
// Promise returned by withLock is discarded — errors are swallowed
```
Because the Promise is never awaited, the catch block in the caller (`try { withLock(...) }
catch(err)`) will never fire for async errors from within `migrateOpenTeamsToGroups()` —
those are unhandled rejections.

**Fix:** Have `migrateOpenTeamsToGroups()` acquire both `'groups'` and `'teams'` locks (in
lock-ordering order: teams first, then groups — but since `'groups'` is not in the current
ordering document this should be documented). Alternatively, run migration as a standalone
startup step before the server accepts requests.

---

## Minor findings

### REG-MIN-01 — signed-ledger.ts: `stats()`, `getEntries()`, `getEntriesForPath()` read ledger data without holding the ledger lock

**File:** `lib/signed-ledger.ts`
**Category:** Stale read (non-atomicity)

The three read-only query methods call `this.ensureLoaded()` without first acquiring
`withLock(\`ledger:${base}\`, ...)`. A concurrent `append()` (which does acquire the lock and
forces `this.loaded = false` before re-reading) can partially complete between the read
methods' `ensureLoaded()` call and their in-memory traversal. The result is stale ledger
entries being returned — not a correctness issue for append-only semantics, but any code that
relies on `stats()` to determine whether to rotate the ledger may see an outdated entry count.

**Severity note:** this is low-impact in practice because the ledger is only queried for
diagnostics/auditing, not for security gating. The append-only invariant itself is enforced
under the lock.

**Fix:** Wrap the body of `stats()`, `getEntries()`, and `getEntriesForPath()` in
`withLock(\`ledger:${this.base}\`, ...)` (read-acquire then release).

---

### REG-MIN-02 — agent-registry.ts: `loadAgents()` catches all errors and returns `[]` silently

**File:** `lib/agent-registry.ts` (`loadAgents()`)
**Category:** JSON parse error handling / silent failure

When `registry.json` is corrupt (invalid JSON), `loadAgents()` catches the `SyntaxError` and
returns an empty array `[]`. No backup of the corrupt file is made before returning, unlike
`governance.ts` (which backs up the corrupted file with a `.corrupted.<timestamp>` suffix) and
`group-registry.ts` (which does the same). A process that starts on a corrupt registry will
operate in a "zero agents" state — all agents appear gone — and if any write operation then
follows (e.g., user creates a new agent), the corrupt registry is silently overwritten with the
new single-agent file, permanently destroying the prior data.

**Fix:** Before returning `[]` on `SyntaxError`, copy `registry.json` to
`registry.json.corrupted.<Date.now()>` (matching the pattern in `governance.ts` lines 72-76).
Consider whether to also propagate the error rather than silently returning empty.

---

### REG-MIN-03 — team-registry.ts: `_prevTeams` can be stale when `saveTeams()` is called after an unlocked read

**File:** `lib/team-registry.ts`
**Category:** Stale diff state

`_prevTeams` is the module-level previous snapshot used to compute JSON-patch diffs for the
signed ledger. It is updated only on `saveTeams()`. When `loadTeams()` returns a fresh snapshot
(e.g., because the file was modified externally), `_prevTeams` is not updated. If `saveTeams()`
is then called (e.g., from `blockAllTeams()`), the diff is computed against the stale
`_prevTeams` rather than the actual prior state, producing an incorrect ledger entry — typically
a diff that appears to change more fields than were actually modified.

The same pattern applies to `_prevGroups` in `group-registry.ts`.

**Fix:** Update `_prevTeams` (and `_prevGroups`) at the end of `loadTeams()` / `loadGroups()`,
not just in `saveTeams()` / `saveGroups()`. This matches the pattern used by `governance.ts`
(line 65: `_prevGovernance = parsed` before returning).

---

### REG-MIN-04 — governance.ts: `loadGovernance()` calls `saveGovernance()` without holding the 'governance' lock

**File:** `lib/governance.ts` (`loadGovernance()`)
**Category:** Lock acquisition gap

`loadGovernance()` calls `saveGovernance()` in three paths:
1. First-time initialization (line 46): writes defaults.
2. Missing `userName` auto-generation (line 63): writes the patched config.
3. Corrupt-file recovery (lines 78, 86): writes defaults.

All three are invoked from `loadGovernance()` which is itself called (without a lock) from
`getManagerId()`, `isManager()`, `isChiefOfStaff()`, `verifyPassword()`, `getUserName()`,
`getUserAvatar()`, and others. Concurrent calls to any of these can trigger concurrent
`saveGovernance()` calls, producing redundant (and potentially interleaved) atomic writes.
Because each write uses a PID-scoped tmp file and `renameSync` is POSIX-atomic, the last
rename wins — so no file corruption occurs. However, the ledger receives duplicate `update`
entries for the same field change.

The explicit write operations (`setPassword`, `setManager`, `removeManager`, `setUserName`,
`setUserAvatar`) are correctly wrapped in `withLock('governance', ...)`.

**Fix:** Move the first-time initialization, auto-userName, and corruption-recovery saves into a
dedicated startup function that acquires the `'governance'` lock, or add an internal
`_initialized` flag (similar to `migrationDone` in team-registry) to prevent redundant saves.

---

### REG-MIN-05 — All registries: no cross-process locking

**File:** `lib/file-lock.ts` (design limitation, acknowledged in the file header)
**Category:** Architecture / documented limitation

The in-process mutex in `file-lock.ts` serializes concurrent requests within a single Node.js
process but provides no protection against concurrent writes from a second process (e.g.,
a parallel `next build`, a second `yarn dev`, a Node.js script directly importing the registry).
The file itself documents this: "For multi-process deployments, replace with advisory file locks
(e.g., proper-lockfile)."

Atomic `rename()` prevents file corruption even without cross-process locking, so the actual
risk is limited to lost writes when two processes each read the same snapshot and then both
save (last writer wins). For the current single-process localhost deployment this is acceptable,
but the risk surface grows if `yarn start` and a build/test process run concurrently.

**Fix:** Document in the deployment guide that only one Node.js process may run against the
same `~/.aimaestro/` directory at a time. For Phase 2 (multi-process), replace `withLock` with
`proper-lockfile` advisory locks.

---

## Summary

| ID | Severity | File | Issue |
|----|----------|------|-------|
| REG-MAJ-01 | Major | agent-registry.ts | Migration save without 'agents' lock |
| REG-MAJ-02 | Major | team-registry.ts | `blockAllTeams()` without 'teams' lock |
| REG-MAJ-03 | Major | team-registry.ts | `unblockAllTeams()` without 'teams' lock |
| REG-MAJ-04 | Major | group-registry.ts | Migration writes two files without holding either lock |
| REG-MIN-01 | Minor | signed-ledger.ts | `stats/getEntries/getEntriesForPath` read without lock |
| REG-MIN-02 | Minor | agent-registry.ts | Silent `[]` return on corrupt JSON, no backup made |
| REG-MIN-03 | Minor | team-registry.ts / group-registry.ts | `_prevTeams`/`_prevGroups` stale between load and save |
| REG-MIN-04 | Minor | governance.ts | `loadGovernance()` saves without 'governance' lock |
| REG-MIN-05 | Minor | file-lock.ts (design) | No cross-process locking (documented, Phase 1 only) |

Critical: 0 | Major: 4 | Minor: 5
