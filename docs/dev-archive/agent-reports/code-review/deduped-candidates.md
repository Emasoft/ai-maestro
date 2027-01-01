# Code-review max — Phase 1 Deduped Candidates

After running 5 finder angles (A=line, B=removed, C=cross-file, D=lang, E=wrapper) on diff `e8f826b5..6403f812` (892 lines, 3 files: `route.ts`, `haephestos-pipeline.test.ts`, `route-isolation.test.ts`).

40 raw candidates → 22 deduped below.

## CRITICAL — production-breaking, all 5 angles flagged variants

### C1 — section regex `/m` flag truncates body to first line
**File:** `app/api/agents/creation-helper/publish-plugin/route.ts:100`
**Code:** `const sectionRe = new RegExp('^\\[${section}\\]\\s*\\n([\\s\\S]*?)(?=\\n\\[|\\n*$)', 'm')`
**Mechanism:** With `/m`, `$` matches end-of-LINE not end-of-string. The lookahead `\n*$` succeeds at every line end. Non-greedy `[\s\S]*?` captures only the first line. Reported by: A#1+#2, B#1, D#3, E CB-1.
**Empirical proof:** `input "[skills]\nprimary = [\"a\"]\nsecondary = [\"b\"]\n"` → captured body = `primary = ["a"]` — `secondary` invisible to the gate.
**Failure scenario:** TOML with `[skills]\nprimary=["a"]\nsecondary=["b"]\nspecialized=["c"]` and only skills/a/SKILL.md on disk → G2.5 returns 0 errors even though b and c are missing. Publish proceeds. The exact issue-#5 failure mode the gate was filed to fix is only half-fixed.
**Comparison:** the older `extractTomlField` (route.ts:60) uses the same lookahead WITHOUT `/m` → works correctly. This is an accidental copy-paste regression.

### C2 — section regex breaks multi-line TOML arrays entirely
**File:** `app/api/agents/creation-helper/publish-plugin/route.ts:100, 106`
**Mechanism:** Same /m bug, different surface. Multi-line `primary = [\n  "a",\n  "b"\n]` → section body captured as `primary = [` (1 line). keyRe match = null. Returns [].
**Reported by:** A#1, D#3, E CB-2.
**Failure scenario:** PSS make-plugin emits canonical TOML with arrays spanning lines (the normal format). extractSectionArray returns []. G2.5 sees zero references and passes even when none of pytest/vitest/jest skill folders exist.

### C3 — `catch { return [] }` silently swallows errors, contradicting docstring
**File:** `app/api/agents/creation-helper/publish-plugin/route.ts:38-39, 112-113`
**Mechanism:** readFileSync throws (EIO, EACCES, ENOENT race, EAGAIN, encoding) → catch returns []. Docstring at L93-94 explicitly says "do not silently swallow parse failures: a parse error MUST surface as a publish rejection."
**Reported by:** A#6, B#3, C#3, D#1, E #8.
**Failure scenario:** TOML exists per `existsSync(tomlPath)` at line 289 but readFileSync throws between G3 and G2.5 (permission flip, mid-write, lock contention) → all `extractSectionArray` calls return [] → G2.5 issues empty → plugin publishes as quad-valid shell.

## HIGH

### C4 — path traversal in name field passed to `existsSync` probes
**File:** `app/api/agents/creation-helper/publish-plugin/route.ts:158`
**Mechanism:** `join(pluginDir, 'skills', name, 'SKILL.md')` with name taken verbatim from TOML. extractSectionArray doesn't validate name is a safe directory component.
**Reported by:** E PT-1.
**Failure scenario:** Plugin A's TOML has `primary = ["../plugin-b/legitimate-skill"]`. join normalizes to `/build/plugin-b/legitimate-skill/SKILL.md`. If plugin B has that skill, existsSync returns true → plugin A's reference to plugin B's skill PASSES the gate.

### C5 — rule references treated as bare filenames but real role-plugins use `~/.claude/rules/foo.md`
**File:** `app/api/agents/creation-helper/publish-plugin/route.ts:180-184`
**Mechanism:** `join(pluginDir, 'rules', name + '.md')` assumes bare names. But canonical PSS output (e.g. luckas-bot.agent.toml) uses `recommended = ["~/.claude/rules/claim-verification.md"]`.
**Reported by:** A#5.
**Failure scenario:** Once C1/C2 are fixed, this surfaces and starts rejecting every real role-plugin that uses user-level rules. Currently hidden by C1.

### C6 — hooks gate only checks `hooks.json` existence, doesn't validate named hook keys
**File:** `app/api/agents/creation-helper/publish-plugin/route.ts:190-198`
**Mechanism:** Comment defers to CPV. Even with single-line input, an empty `{}` hooks.json passes the gate while declared hooks are fictional.
**Reported by:** A#7, C#7.
**Failure scenario:** PSS emits TOML listing 5 hooks under `[hooks].recommended`. ships stub `hooks/hooks.json: {}`. Gate sees recommended non-empty AND hooks.json exists → passes. Runtime: nothing fires.

### C7 — haephestos test's child_process mock shadows execFile → R21.4 AIO dispatch never exercised
**File:** `tests/integration/haephestos-pipeline.test.ts:124`
**Mechanism:** `vi.mock('child_process', () => ({ execSync: vi.fn(() => Buffer.from('')) }))` provides ONLY execSync. The route's dynamic import of `@/services/element-management-service` triggers `import { execFile } from 'child_process'` → `promisify(execFile)` throws because execFile is undefined. Route's try/catch swallows the import rejection.
**Reported by:** C#4, E HP-1.
**Failure scenario:** R21.4 AIO marketplace-update path NEVER runs in any test in this file. If future refactor removes the try/catch, integration test still passes despite the regression.

## MEDIUM

### C8 — quote-strip regex accepts mismatched quotes
**File:** `app/api/agents/creation-helper/publish-plugin/route.ts:108-110`
**Mechanism:** `/^["']|["']$/g` strips one leading OR trailing quote (any kind) without verifying they match. `"foo'` → `foo`, `"foo` → `foo`, `foo"` → `foo`.
**Reported by:** A#4, D#4.
**Failure scenario:** TOML with malformed `primary = ["foo']` returns `['foo']` — treated as valid. Doc claim parse errors MUST surface is violated.

### C9 — `split(',')` splits inside quoted strings
**File:** `app/api/agents/creation-helper/publish-plugin/route.ts:108`
**Mechanism:** For `primary = ["a,b", "c"]`, keyMatch[1] = `"a,b", "c"`. split(',') → 3 fragments → 3 phantom names.
**Reported by:** A#3.
**Failure scenario:** Skill name with comma → false-positive missing errors block legitimate publish.

### C10 — `vi.mock('fs', ...)` at module scope leaks into all tests in route-isolation.test.ts
**File:** `tests/unit/route-isolation.test.ts:488`
**Mechanism:** `existsSync: vi.fn(() => true)` applies to ALL tests in the file. Tests 1-4 don't need fs but inherit the mock.
**Reported by:** B#5, D#5.
**Failure scenario:** Future hardening adds `if (!existsSync(resolvedPath)) return 404` to range route. Tests 1-4 still pass because mock always returns true → production check added but test coverage silently bypasses it.

### C11 — `vi.mock('child_process', ...)` at module scope in route-isolation.test.ts
**File:** `tests/unit/route-isolation.test.ts:509`
**Mechanism:** Global child_process mock with module-spread. Only Test 5 needs it. Less risk than C7 because spread preserves execFile.
**Reported by:** B#7, E #5.
**Failure scenario:** Dormant — if transitive dep starts using child_process at module-load time, mock would silently intercept.

### C12 — retry test asserts implementation detail not contract
**File:** `tests/unit/route-isolation.test.ts:740`
**Mechanism:** Asserts `expect(fakeReader.open).toHaveBeenCalledTimes(2)`. The contract is "retry happened, final 200". A future optimization that caches readerSid per path and retries readRange alone would break this test even though behavior is correct.
**Reported by:** B#6, C#5, D#6.
**Failure scenario:** Optimization PR fails the test "expected 2 opens, got 1" while retry mechanism works fine. Author either reverts the optimization or edits the test, losing the regression sentinel.

### C13 — `arrayContaining` matchers are additive
**File:** `tests/integration/haephestos-pipeline.test.ts:222`
**Mechanism:** `expect(body.issues).toEqual(expect.arrayContaining([...]))` passes if expected msgs present, ignoring spurious extras. Doesn't pin the "fail-fast: report ALL missing references in one pass" invariant.
**Reported by:** D#7.
**Failure scenario:** Regression introduces spurious error like `Referenced rule "primary" missing` (because [skills] block was misread as [rules]) → tests still pass while error reports become misleading.

## LOW

### C14 — section/key names interpolated raw into RegExp without escaping
**File:** `app/api/agents/creation-helper/publish-plugin/route.ts:100, 106`
**Reported by:** D#2.
**Failure scenario:** Future caller passes `extractSectionArray(toml, 'agents.optional', 'recommended')`. Dot matches any char → spurious match against `[agents-optional]`.

### C15 — gate ordering: G2.5 runs AFTER G3 despite name
**File:** `app/api/agents/creation-helper/publish-plugin/route.ts:283`
**Reported by:** B#2.
**Failure scenario:** Documentation drift; functionally fine. Maintainer reading by gate number looks in wrong place.

### C16 — 422 errors share shape with G2/G3, no machine-readable discriminator
**File:** `app/api/agents/creation-helper/publish-plugin/route.ts:293`
**Reported by:** C#1.
**Failure scenario:** IDE/CLI wrapper wants to bucket failures by category; must regex `issues[]` text. Brittle.

### C17 — path.resolve() coupling in test assertion
**File:** `tests/unit/route-isolation.test.ts:609`
**Reported by:** C#6.
**Failure scenario:** Windows-CI fails on path separator normalization OR future code that normalizes the absolutePath breaks the strict assertion.

### C18 — Test 5 silently depends on fs mock leaking into JsonlReader binary check
**File:** `tests/unit/route-isolation.test.ts:830`
**Reported by:** B#8.
**Failure scenario:** If JsonlReader changes to `fs.promises.access()`, the test breaks for a non-obvious reason.

### C19 — hasSessionCookie not pinned by test, future SEC-PHASE change masks every test
**File:** `tests/unit/route-isolation.test.ts:56`
**Reported by:** E RI-1.
**Failure scenario:** SEC-PHASE adds signed tokens → every test in file 401s, masking layer-1..4 failures.

### C20 — fakeChild.kill `this:any` binding fragility
**File:** `tests/unit/route-isolation.test.ts:821`
**Reported by:** D#8.
**Failure scenario:** If JsonlReader stores `child.kill` as detached callback, `this.exitCode` becomes undefined → flaky hang.

### C21 — Set dedup correctness not regression-tested
**File:** `app/api/agents/creation-helper/publish-plugin/route.ts:156`
**Reported by:** E #4.
**Failure scenario:** Set→Array refactor would cause duplicate error messages without any failing test.

### C22 — Haephestos persona curl-fallback sends no auth headers
**File:** `agents/haephestos-creation-helper.md:270`
**Pre-existing, not in diff.** Reported by: C#2.
**Failure scenario:** With governance configured, `enforceAuth` returns 401 BEFORE G1/G2/G2.5 run. The new G2.5 gate is unreachable via the documented curl-fallback path.
