# Step 0 review follow-up: comment and describe-name narrowing

Scope: comments in three test files and one describe title. No test logic changed. Written with fastedit only. Nothing staged or committed.

## 1. tests/unit/trddgrep-archived-correction.test.ts (lines 219-220)

```diff
@@ -217,7 +217,8 @@
     const file = card('archived', 'BYPASS01', 'complete', 'Not started')
     const before = fs.readFileSync(file, 'utf-8')
     // The retired bypass variable AIM_PILLAR_ALLOW_WRITE is set deliberately: archive immutability is
-    // not a tool permission, so a future reintroduction of any env-driven bypass reddens this test.
+    // not a tool permission, so a bypass reintroduced under that old name reddens this test. A bypass
+    // under any other name would not; this pins one regression, not the whole class.
     const refused = runCli(
```

Line 219 was already identical to the brief, so fastedit shows it unchanged. Net effect: old line 220 became two lines.

## 2. tests/integration/pillar-cli-e2e.test.ts

Describe title, line 654:

```diff
-describe('containment + write gate', () => {
+describe('containment (the cwd write gate is gone)', () => {
```

envNoBypass comment, lines 669-670 (the brief said about 665; the real lines are 669-670):

```diff
   // removed in b48085869). The env drops AIM_PILLAR_ALLOW_WRITE, a variable no code reads any
-  // more, so no ambient env can mask a regression.
+  // more; it is the only variable scrubbed, so the retired bypass name cannot mask a regression.
```

## 3. tests/unit/pillar-cli-install.test.ts (line 76)

```diff
-    // The write gate was removed in b48085869; the variable is dropped so no ambient env can mask a regression.
+    // The write gate was removed in b48085869; AIM_PILLAR_ALLOW_WRITE is the only variable dropped from the env, so that retired name cannot mask a regression.
```

## Check

Command: `cd ~/ai-maestro && bash scripts/with-node.sh npx vitest run tests/unit/trddgrep-archived-correction.test.ts tests/integration/pillar-cli-e2e.test.ts tests/unit/pillar-cli-install.test.ts > /tmp/vt.txt 2>&1; echo exit=$?`

Full output: /tmp/vt.txt

| Test file | Tests | Result |
|---|---|---|
| tests/unit/pillar-cli-install.test.ts | 8 | passed |
| tests/unit/trddgrep-archived-correction.test.ts | 10 | passed |
| tests/integration/pillar-cli-e2e.test.ts | 35 | passed |

Summary lines: `Test Files 3 passed (3)`, `Tests 53 passed (53)`, `Duration 17.92s`. Exit code: 0.

## Not verified

tsc and eslint were not run; the change is comments and one describe title, and the brief did not ask for them.
