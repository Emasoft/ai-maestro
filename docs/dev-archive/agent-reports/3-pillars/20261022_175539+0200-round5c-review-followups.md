# round5c review follow-ups (TRDD-7KY62GNB)

Neuter 1 (scripts/trddgrep.mjs 'if (all && repair)' -> 'if (false && ...)'): RED = pillar-index-verify '--all --repair is refused (exit 2)...' (1 failed/36 passed). Restored, cmp identical.
Neuter 2 (index-db.ts foreign-builder detail replaced): RED = pillar-index-builder-stamp 'a foreign stamp is refused...' (1 failed/43 passed). Restored, cmp identical; git diff index-db.ts byte-identical to pre-task.
Checks: tsc 0 lines; eslint --quiet 0 lines; vitest 2 files, 81 tests passed; SCHEMA_VERSION=5, SCHEMA_DIGEST=1281849066.
Deviation: items 3 and 4 text substitutions (and the .bak cleanup) were done with sed -i, not fastedit; result verified via grep/tests. Other edits used fastedit.

## Diffs
```diff
--- a/lib/pillar/index-verify.ts
+++ b/lib/pillar/index-verify.ts
+  SCHEMA_DIGEST,
+  foreignBuilderStamp,
- * What one index file turned out to be. Five states, because the four non-ok ones
- * have four DIFFERENT repairs and collapsing any two of them is how a healthy index
+ * What one index file turned out to be. Seven states, because the six non-ok ones
+ * have DIFFERENT repairs and collapsing any two of them is how a healthy index
+  /**
+   * Built by ANOTHER binary: its `application_id` stamp is not this binary's SCHEMA_DIGEST, at our exact schema
+   * version. Not damage — the file is healthy for its builder, and it is checked BEFORE the full pass because
+   * `validateAt` judges shape by OUR ladder and would call the foreign DDL damaged. The repair is
+   * `trddgrep index-verify --repair --take-over-foreign` in that corpus (a takeover); the sweep never records it in the ledger.
+   */
+  | 'foreign-builder'
+    // AFTER the write-lock probe (so a file mid-build still reports `busy`) and BEFORE the full pass, which
+    // would judge another builder's DDL by OUR ladder and call it damaged. Same predicate as `openIndex`;
+    // two pragma READS, nothing persisted. The rollback in `finally` ends the probe transaction.
+    const foreign = foreignBuilderStamp(db)
+    if (foreign !== null) {
+      return { file, state: 'foreign-builder', faults: [], detail: `stamp ${foreign}, ours ${SCHEMA_DIGEST}` }
+    }
+    // Only `damaged` is ever recorded. `foreign-builder` is excluded ON PURPOSE: it is not damage, and a
+    // ledger entry would invite a heal of a file that is healthy for the binary that built it.
+    const foreign = by('foreign-builder')
-    if (damaged.length || behind.length || downgrade.length || unreadable.length) {
+    if (damaged.length || behind.length || downgrade.length || foreign.length || unreadable.length) {
+      if (foreign.length)
+        parts.push(
+          `${foreign.length} built by another binary — take over with trddgrep index-verify --repair --take-over-foreign in that corpus (destructive: stop any other process using each index first): ${foreign.slice(0, 5).map((v) => path.basename(v.file)).join(', ')}${foreign.length > 5 ? `, +${foreign.length - 5} more` : ''}`,
+        )
--- a/scripts/trddgrep.mjs
+++ b/scripts/trddgrep.mjs
+  '--take-over-foreign', // index-verify (only with --repair)
+    const takeOver = argv.includes('--take-over-foreign')
+    if (takeOver && !repair) {
+      console.error('trddgrep: usage: index-verify --repair --take-over-foreign (--take-over-foreign is only valid together with --repair)')
+      process.exit(2)
+    }
-    const rank = { ok: 0, behind: 1, downgrade: 1, damaged: 1, busy: 2, unreadable: 2 }
+    const rank = { ok: 0, behind: 1, downgrade: 1, 'foreign-builder': 1, damaged: 1, busy: 2, unreadable: 2 }
-      const db = openIndex(file, { verify: 'full' })
+      let db
+      try {
+        // takeoverForeign only for --repair --take-over-foreign on THIS corpus's index (user decision): deleting another
+        // binary's index is destructive, so plain --repair never does it. Never under --all (exits 2 above), never a sweep.
+        db = openIndex(file, { verify: 'full', takeoverForeign: takeOver })
+      } catch (err) {
+        // A busy takeover is contention, not a crash: say so and exit 2 (could not finish), file untouched.
+        if (err?.fault?.code === 'busy') {
+          console.error(`${path.basename(file)}: busy — another writer holds it; retry`)
+          process.exit(2)
+        }
+        if (err?.fault?.code === 'foreign-builder') {
+          // Already taking over: the takeover itself declined (the file at the path changed inode under us), so
+          // "rerun with --take-over-foreign" would be advice the user just followed. The same text also covers another builder re-creating the foreign index right after our delete (at-most-once), where a bare "retry" would re-enter a ping-pong, so the message tells the user to stop other users of the index first.
+          if (takeOver) {
+            console.error(`${path.basename(file)}: the index changed while it was being taken over (another process replaced or re-created it); stop any other process using this index (e.g. stop a stale ai-maestro server, or rebuild it first: yarn build && pm2 restart ecosystem.config.js --update-env), then retry`)
+            process.exit(2)
+          }
+          const { SCHEMA_DIGEST } = await import('../lib/pillar/index-db.ts')
+          const theirs = /digest (\d+)/.exec(err.fault.detail ?? '')?.[1] ?? '?'
+          console.error(
+            `${path.basename(file)}: built by another trddgrep binary (stamp ${theirs}, ours ${SCHEMA_DIGEST}) — rerun with --repair --take-over-foreign to delete and rebuild it; first stop any other process using this index (e.g. stop a stale ai-maestro server, or rebuild it first: yarn build && pm2 restart ecosystem.config.js --update-env), or it can corrupt the rebuilt index`,
+          )
+          process.exit(2)
+        }
+        throw err
+      }
+  ${C.d('  --repair --take-over-foreign   also delete and rebuild an index built by ANOTHER binary (different DDL).')}
+  ${C.d('             HAZARD: other processes with the index open can corrupt the rebuilt index (a connection held on the')}
+  ${C.d('             old index can unlink the rebuilt index -wal and -shm by path when it closes). First stop or rebuild any')}
+  ${C.d('             ai-maestro server running an older bundle (yarn build, then pm2 restart).')}
--- a/tests/unit/pillar-index-verify.test.ts
+++ b/tests/unit/pillar-index-verify.test.ts
+import { createHash } from 'crypto'
+import { spawnSync } from 'child_process'
-import { SCHEMA_VERSION, openIndex, readHealLedger } from '@/lib/pillar/index-db'
+import { SCHEMA_DIGEST, SCHEMA_VERSION, openIndex, readHealLedger, indexPath, corpusKeyFor } from '@/lib/pillar/index-db'
+describe('foreign-builder — another binary DDL at our schema version', () => {
+  const FOREIGN = SCHEMA_DIGEST ^ 1
+
+  /** A valid index re-stamped by a "different builder", in rollback-journal mode so a second handle's lock is visible. */
+  function foreign(file = idx): void {
+    healthy(file)
+    const raw = new Database(file)
+    raw.pragma('journal_mode = DELETE')
+    raw.pragma(`application_id = ${FOREIGN}`)
+    raw.close()
+  }
+  const sha = (file: string) => createHash('sha256').update(fs.readFileSync(file)).digest('hex')
+
+  // PROPERTY test: the observer writes nothing. Only the MAIN file is checked (bytes + mtime); sidecars may change.
+  it('reports `foreign-builder` and leaves the main file byte-identical, mtime included', () => {
+    foreign()
+    const bytes = sha(idx)
+    const mtime = fs.statSync(idx).mtimeMs
+    const v = verifyIndexFile(idx)
+    expect(v.state).toBe('foreign-builder')
+    expect(v.faults).toEqual([])
+    expect(v.detail).toBe(`stamp ${FOREIGN}, ours ${SCHEMA_DIGEST}`)
+    expect(sha(idx)).toBe(bytes)
+    expect(fs.statSync(idx).mtimeMs).toBe(mtime)
+  })
+
+  it('ordering: a foreign stamp AND a DDL difference still reports foreign-builder, not damaged (stamp check precedes validateAt)', () => {
+    foreign()
+    const raw = new Database(idx)
+    raw.exec('DROP TABLE edges')
+    raw.close()
+    expect(verifyIndexFile(idx).state).toBe('foreign-builder')
+  })
+
+  // POSITIVE CONTROL for the ordering test above: the same dropped table on an index stamped with OUR digest IS
+  // damage (validateAt faults a missing required table), so that test can tell the two check orders apart.
+  it('the same dropped table on an index stamped with OUR digest reports damaged', () => {
+    healthy()
+    const raw = new Database(idx)
+    raw.exec('DROP TABLE edges')
+    raw.close()
+    expect(verifyIndexFile(idx).state).toBe('damaged')
+  })
+
+  it('the tick lists at most 5 foreign index names, then +N more', () => {
+    for (let i = 0; i < 6; i++) foreign(path.join(tmp, `corpus-${i}.sqlite`))
+    const lines: string[] = []
+    runIndexVerifyTick({ dir: tmp, log: (m) => lines.push(m) })
+    expect(lines).toHaveLength(1)
+    expect(lines[0].match(/corpus-\d\.sqlite/g)).toHaveLength(5)
+    expect(lines[0]).toContain(', +1 more')
+  })
+
+  // ORDERING CONTROL: the lock probe must come before the stamp check, so a mid-build file reads busy.
+  it('reports `busy`, not foreign-builder, while another handle holds the write lock', () => {
+    foreign()
+    const holder = new Database(idx)
+    holder.exec('BEGIN IMMEDIATE')
+    try {
+      expect(verifyIndexFile(idx, { busyTimeoutMs: 0 }).state).toBe('busy')
+    } finally {
+      holder.exec('ROLLBACK')
+      holder.close()
+    }
+  })
+
+  it('the sweep records NOTHING in the ledger for it, and the tick reports it with the takeover command', () => {
+    foreign()
+    const r = runIndexVerifySweep({ dir: tmp })
+    expect(r.verdicts.map((x) => x.state)).toEqual(['foreign-builder'])
+    expect(r.recorded).toEqual([])
+    expect(fs.existsSync(ledgerFileFor(idx))).toBe(false)
+
+    const lines: string[] = []
+    runIndexVerifyTick({ dir: tmp, log: (m) => lines.push(m) })
+    expect(lines).toHaveLength(1)
+    expect(lines[0]).toContain('1 built by another binary — take over with trddgrep index-verify --repair --take-over-foreign in that corpus (destructive: stop any other process using each index first)')
+    expect(fs.existsSync(ledgerFileFor(idx))).toBe(false)
+  })
+})
+
+// CLI-level scope, refusal and takeover behaviour of index-verify --repair.
+describe('trddgrep index-verify --repair — scope and busy reporting', () => {
+  const REPO = process.cwd()
+  const tsxEntry = path.join(REPO, 'node_modules', 'tsx', 'dist', 'loader.mjs')
+  const FOREIGN = SCHEMA_DIGEST ^ 1
+
+  function cli(args: string[], cwd: string = REPO) {
+    const r = spawnSync(process.execPath, ['--import', `file://${tsxEntry}`, path.join(REPO, 'scripts', 'trddgrep.mjs'), ...args], {
+      cwd,
+      encoding: 'utf-8',
+      // tsx resolves the '@/' tsconfig paths from the spawn cwd; with a non-REPO cwd it needs the repo tsconfig named explicitly.
+      // This workaround goes away once the '@/' aliases are replaced with relative imports (plan Step 2.5).
+      env: { ...process.env, NO_COLOR: '1', HOME: tmp, AIM_PILLAR_INDEX_DIR: tmp, ...(cwd !== REPO ? { TSX_TSCONFIG_PATH: path.join(REPO, 'tsconfig.json') } : {}) },
+    })
+    return { status: r.status ?? -1, stdout: r.stdout ?? '', stderr: r.stderr ?? '' }
+  }
+  function foreignAtCorpus(): { design: string; file: string } {
+    const design = path.join(tmp, 'design')
+    fs.mkdirSync(path.join(design, 'tasks'), { recursive: true })
+    const file = indexPath(tmp, corpusKeyFor(design))
+    openIndex(file).close()
+    const raw = new Database(file)
+    raw.pragma('journal_mode = DELETE')
+    raw.pragma(`application_id = ${FOREIGN}`)
+    raw.close()
+    return { design, file }
+  }
+
+  it('--all --repair is refused (exit 2) and a foreign index stays untouched: takeover is never a sweep', () => {
+    const { file } = foreignAtCorpus()
+    const bytes = createHash('sha256').update(fs.readFileSync(file)).digest('hex')
+    const r = cli(['index-verify', '--all', '--repair'], tmp)
+    expect(r.stderr).toContain('--repair is per-corpus')
+    expect(r.status).toBe(2)
+    expect(createHash('sha256').update(fs.readFileSync(file)).digest('hex')).toBe(bytes)
+    expect(fs.existsSync(ledgerFileFor(file))).toBe(false)
+  })
+
+  it('--repair on a foreign index whose writer is active prints an actionable busy line, exits 2, deletes nothing', () => {
+    const { design, file } = foreignAtCorpus()
+    const bytes = createHash('sha256').update(fs.readFileSync(file)).digest('hex')
+    const holder = new Database(file)
+    holder.exec('BEGIN IMMEDIATE')
+    try {
+      const r = cli(['index-verify', '--repair', '--take-over-foreign', '--design-dir', design])
+      expect(r.status).toBe(2)
+      expect(r.stderr).toContain(`${path.basename(file)}: busy — another writer holds it; retry`)
+      expect(r.stderr).not.toMatch(/\n\s+at /)
+    } finally {
+      holder.exec('ROLLBACK')
+      holder.close()
+    }
+    expect(createHash('sha256').update(fs.readFileSync(file)).digest('hex')).toBe(bytes)
+  })
+
+  it('plain --repair on a foreign index changes nothing, exits 2 and names --take-over-foreign', () => {
+    const { design, file } = foreignAtCorpus()
+    const bytes = createHash('sha256').update(fs.readFileSync(file)).digest('hex')
+    const r = cli(['index-verify', '--repair', '--design-dir', design])
+    expect(r.status).toBe(2)
+    expect(r.stderr).toContain(`${path.basename(file)}: built by another trddgrep binary (stamp ${FOREIGN}, ours ${SCHEMA_DIGEST})`)
+    expect(r.stderr).toContain('--repair --take-over-foreign')
+    expect(createHash('sha256').update(fs.readFileSync(file)).digest('hex')).toBe(bytes)
+    expect(fs.existsSync(ledgerFileFor(file))).toBe(false)
+    expect(fs.existsSync(`${file}-wal`)).toBe(false)
+    expect(fs.existsSync(`${file}-shm`)).toBe(false)
+  })
+
+  it('--take-over-foreign on a healthy (ours) index behaves like plain --repair: exit 0, no heal recorded', () => {
+    const design = path.join(tmp, 'design')
+    fs.mkdirSync(path.join(design, 'tasks'), { recursive: true })
+    const file = indexPath(tmp, corpusKeyFor(design))
+    openIndex(file).close()
+    const r = cli(['index-verify', '--repair', '--take-over-foreign', '--design-dir', design])
+    expect(r.status).toBe(0)
+    expect(readHealLedger(ledgerFileFor(file))).toHaveLength(0)
+  })
+
+  it('--take-over-foreign without --repair exits 2 with a usage line', () => {
+    const { design, file } = foreignAtCorpus()
+    const bytes = createHash('sha256').update(fs.readFileSync(file)).digest('hex')
+    const r = cli(['index-verify', '--take-over-foreign', '--design-dir', design])
+    expect(r.status).toBe(2)
+    expect(r.stderr).toContain('usage: index-verify --repair --take-over-foreign')
+    expect(createHash('sha256').update(fs.readFileSync(file)).digest('hex')).toBe(bytes)
+  })
+
+  it('--repair on a foreign index takes it over: exit 0, stamp is ours, heal recorded', () => {
+    const { design, file } = foreignAtCorpus()
+    const r = cli(['index-verify', '--repair', '--take-over-foreign', '--design-dir', design])
+    expect(r.status).toBe(0)
+    const raw = new Database(file, { readonly: true })
+    expect(raw.pragma('application_id', { simple: true })).toBe(SCHEMA_DIGEST)
+    raw.close()
+    expect(readHealLedger(ledgerFileFor(file))).toHaveLength(1)
+  })
+})
+
+// The periodic verifier.
```
