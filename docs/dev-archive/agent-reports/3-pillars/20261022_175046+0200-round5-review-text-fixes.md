# Round5 review text fixes
tsc lines: 0; eslint lines: 0
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 Test Files  1 failed | 1 passed (2)
      Tests  1 failed | 80 passed (81)
SCHEMA_VERSION=5, SCHEMA_DIGEST=1281849066 unchanged
Neuter (cwd REPO for --all --repair):       Tests  37 passed (37); restored. Containment change, not behaviour change.
+ * A server running a stale `.next` bundle is itself an older builder, so a takeover while it runs ping-pongs
+          detail: `index built by a binary with schema digest ${foreign}, this binary is ${SCHEMA_DIGEST} — answering from the walk; NOT damage; to replace it, run \`trddgrep index-verify --repair --take-over-foreign\` in that corpus (destructive: stop any other process using it first)`,
+          `${foreign.length} built by another binary — take over with trddgrep index-verify --repair --take-over-foreign in that corpus (destructive: stop any other process using it first): ${foreign.slice(0, 5).map((v) => path.basename(v.file)).join(', ')}${foreign.length > 5 ? `, +${foreign.length - 5} more` : ''}`,
+          // "rerun with --take-over-foreign" would be advice the user just followed. The same text also covers another builder re-creating the foreign index right after our delete (at-most-once), where a bare "retry" would re-enter a ping-pong, so the message tells the user to stop other users of the index first.
+            console.error(`${path.basename(file)}: the index changed while it was being taken over (another process replaced or re-created it); stop any other process using this index (e.g. restart a stale ai-maestro server), then retry`)
+    expect(lines[0]).toContain('1 built by another binary — take over with trddgrep index-verify --repair --take-over-foreign in that corpus (destructive: stop any other process using it first)')
+  const REPO = process.cwd()
+  function cli(args: string[], cwd: string = REPO) {
+      cwd,
+    const r = cli(['index-verify', '--all', '--repair'], tmp)

Deviation: cli() also gets TSX_TSCONFIG_PATH env (tsx resolves @/ paths from cwd; cwd=tmp alone failed with exit 1 MODULE_NOT_FOUND). After that:  Test Files  2 passed (2)       Tests  81 passed (81) ; tsc 0 lines, eslint 0 lines. Neuter (REPO cwd) stayed green as expected; restored.
