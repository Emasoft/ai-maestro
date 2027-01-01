# CPV audit — `Emasoft/ai-maestro-maintainer-agent`

**Verdict: FAIL (publish-blocking).** Both CPV gates return INVALID.
Caveat that changes how to read this: the overwhelming majority of the blocking
findings are **self-detection** — this plugin *is* a security scanner, so CPV's scanners
flag its own detector signatures, its test fixtures, and its documentation prose.
Verified below, finding by finding.

---

## Audit metadata

| Field | Value |
|---|---|
| Target repo | `https://github.com/Emasoft/ai-maestro-maintainer-agent` |
| Audited commit SHA | `7f8a552cef341cec8cc5ece2621de3a92f6a1022` |
| Commit date / subject | 2026-07-10 09:06:59 +0200 — `chore: bump version to 1.7.9` |
| Clone location | `/tmp/scen-mtr-cpv-audit/ai-maestro-maintainer-agent` (read-only, throwaway) |
| CPV version | `claude-plugins-validation` **2.157.2** |
| Entry points | `scripts/validate_plugin.py --strict` · `scripts/validate_security.py --strict` |
| Auditor | `scen-mtr-cpv` (MANDATE from MANAGER `jack-bot`, msg `msg_1783978402279_v3ul751`) |
| Mode | **READ-ONLY** — no edit, no commit, no push, no PR, no publish pipeline run |

---

## Severity counts

### Pass 1 — `validate_plugin.py --strict` → **INVALID**

| Severity | Count |
|---|---|
| CRITICAL | **1** |
| MAJOR | **1** |
| MINOR | 0 |
| NIT | 0 |
| WARNING | **12** |
| PASSED | 553 |

Repo lint surface: 6 languages — 10 JSON, 115 MD, 77 PY, 2 SH, 3 TOML, 16 YAML.
Cache-discipline audit: **clean** (0 warnings).

### Pass 2 — `validate_security.py --strict` → **INVALID**

| Severity | Count |
|---|---|
| CRITICAL | **34** (across 14 rules) |
| MAJOR | **22** (across 17 rules) |
| MINOR | **22** (across 12 rules) |
| NIT | **89** |
| WARNING | 0 |
| INFO | 66 |
| PASSED | 14 |
| Syntactic Score | **0/100** |

---

## Scan integrity — the scan was NOT degraded

This matters because the mandate says a partial scan is a FAIL on its own terms. It was not
partial. **All 27 steps ran to completion; 0 files skipped** (237 files scanned per step).

The clean steps are as informative as the dirty ones:

| Scanner / step | Findings |
|---|---|
| Secret scan | **0** |
| External: trufflehog (~700 secret rules) | **0** |
| External: semgrep (`p/security-audit`) | **0** |
| External: cc-audit (100+ AI rules) | **0** |
| External: tirith (terminal-security) | **0** |
| Prompt-injection scan | **0** |
| Data-exfiltration scan | **0** |
| Supply-chain scan | **0** |
| Sandbox-escape scan | **0** |
| Hook-abuse / MCP-abuse / permission-escalation | **0 / 0 / 0** |
| Dangerous file detection (`.env`, `.ssh/`, …) | **0** |
| **External: Cisco AI Defense (skill-scanner)** | **131** ← the bulk of the noise |
| SkillAudit native (50 rules / 490 patterns, mandatory) | 2 |
| Injection / path-traversal / user-path / credential-harvest | 7 / 6 / 13 / 2 |

**Read that table twice.** Every scanner whose job is to find a *live, exploitable* threat —
trufflehog, semgrep, cc-audit, tirith, and the dedicated secret / exfiltration /
supply-chain / sandbox-escape / prompt-injection passes — returned **zero**. 131 of the 167
findings come from a single scanner (Cisco AI Defense) doing substring pattern-matching.

---

## The two pass-1 blockers — both are one line of Markdown prose

CRITICAL and MAJOR both resolve to the **same file:line**:

```
skills/maintainer-generate-docs/references/templates/SECURITY.md.template:19
  [CRITICAL] [skillaudit:code_execution CMD_INJECTION] Command injection
  [MAJOR]    [skillaudit:reconnaissance ENV_RECON]     Environment fingerprinting
```

The actual content of that line (✓ VERIFIED — read the file):

```markdown
16| Please include:
17|
18| - The project version.
19| - Your platform (`uname -a` on Unix; PowerShell `$PSVersionTable`
20|   on Windows).
```

It is a **SECURITY.md template** telling a human bug-reporter to paste their platform
string. `uname -a` trips ENV_RECON; the backticked `$PSVersionTable` shell-variable shape
trips CMD_INJECTION. Nothing executes: it is prose in a `.template` file.

---

## Top pass-2 CRITICALs — verified individually

I read the source at each cited line rather than trusting the rule name.

| Rule | Count | Location | ✓ Verified reality |
|---|---|---|---|
| `cisco:SECRET_GITHUB_TOKEN` | 8 | *(unreported)* | **Fake test fixtures.** Every `ghp_*` in the repo is `ghp_aaaaaaaa…` / `ghp_ABCDEF…` / `ghp_AAAAAAAA` inside `tests/test_redact.py`, `tests/test_fast_security_scan.py`, `tests/test_sentinel_rules_a.py`. Corroborated: trufflehog = 0. |
| `cisco:SECRET_AWS_KEY` | 2 | *(unreported)* | **Fake test fixtures.** All are `[REDACTED-BY-SECRET-SHIELD. Type: aws-access-key. ID: 88bca895-7ed1-4c84-b601-db67e449e5c8]` — AWS's own published documentation example key — plus `AKIAEXAMPLEKEY`. Not credentials. |
| `RC-124` Python `compile(mode='exec')` | 1 | `scripts/sentinel/rules/missing_frozen_lockfile.py:79` | **False positive.** The line is `BUNDLE_OTHER = re.compile(r"\bbundle\s+(?:exec\|add\|…)")` — a *regex* compile, not the `compile()` builtin. No RCE class here at all. |
| `cisco:COMMAND_INJECTION_EVAL` "Pattern detected: `compile (`" | 4 | *(unreported)* | **Same `re.compile` misfire**, seen by the other scanner. |
| `RC-114` / `RC-115` pipe-to-shell | 3 | `tests/test_sentinel_rules_a.py:998,1014,1029` | **The plugin's own test fixture.** Line 998 is `run: curl -fsSL https://example.com/install.sh \| sh`; **line 1000 is `findings = CurlPipeShell().check(...)`**. It is feeding a `curl\|sh` string to its own `CurlPipeShell` detector to prove the detector fires. |
| `RC-112` absolute Unix system path | 4 | `scripts/sandbox/dockerfiles/*.Dockerfile` | **Legitimate.** `ENTRYPOINT ["/usr/bin/tini", "--"]` — the correct, required way to write a Docker entrypoint. |
| `RC-146` credential harvest | 2 | `scripts/sentinel/sha_resolver.py:4`, `rules/git_config_global.py:43` | Docstring text + the plugin's own `git config` detector rule. |
| `RC-110` directory traversal | 1 | `scripts/sentinel/sha_resolver.py:50` | Inside a **docstring**: `"""Query 'gh api …/commits/{tag}' for the SHA…"""`. |
| `RC-113` Windows absolute path | 1 | `…/CONTRIBUTING.md.template:123` | A **redaction example**: `C:\Users\<anyone>\<rest> → %USERPROFILE%\<rest>`. |
| `RC-164` in-plugin chmod +x | 1 | `skills/maintainer-commit-msg-why/references/audit-script.sh:33` | Real but intentional — an audit script marked runnable. |
| `[skillaudit] CMD_INJECTION` | 1 | `SECURITY.md.template:19` | The doc-prose line above. |

### The MAJOR block is the same story
15 of the 22 MAJORs are `RC-135` "hardcoded user-home path". Two of them land on
`scripts/redact.py:63` and `:70` — ✓ VERIFIED, that code is:

```python
Rule(name="home-mac",   pattern=r"/Users/[^/\s]+(/[^\s]*)?", replacement=r"$HOME\1")
Rule(name="home-linux", pattern=r"/home/[^/\s]+(/[^\s]*)?",  replacement=r"$HOME\1")
```

That is **the home-path redactor being flagged for containing a home-path pattern.** The rest
of the `RC-135` hits are Dockerfile `~/`, `~/` (correct container
paths) and `<anyone>`-placeholder examples in doc templates and `redaction-map.md`.

---

## Genuinely actionable findings (not false positives)

Stripping the self-detection, this is what an owner should actually act on. The first one is
a real, user-visible defect and is the single most valuable output of this audit.

1. **`RC-DEP-TAG-MISSING` — broken dependency resolution. ✓ VERIFIED, and it is real.**
   The repo has **26 `v*` tags and 0 `ai-maestro-maintainer-agent--v*` tags** (confirmed via
   `git tag --list`). Claude Code resolves a version-constrained dependency *only* against
   `<plugin>--v*` tags. **Any plugin that declares a dependency on this one fails to install
   with `no-matching-tag` and is silently DISABLED.** It stays invisible until someone
   installs clean. Companion finding `RC-DEP-TAG-PIPELINE`: `scripts/publish.py` tags
   `v{version}` but never the plugin-scoped ref, so every future release reproduces the bug.

2. **Dead link (HTTP 404)** — `https://cli.github.com/packages` in
   `skills/maintainer-tooling-bootstrap/references/install-recipes.md`.

3. **Thin test coverage (advisory)** — 22 of 49 testable components have no discoverable
   test, despite a 20-file suite (several `maintainer-*` skills and ~14 commands).

4. **Pipeline drift (`RC-PIPELINE-DRIFT-001`, 5 files)** — split verdict, and the direction
   matters: `publish.py`, `git-hooks/pre-push`, `ci.yml`, `.mega-linter.yml` are *behind*
   canon, but **`release.yml` and `notify-marketplace.yml` are at or AHEAD of canon** (they
   carry hardening the template lacks). CPV explicitly warns **do not run
   `--force-templates`** — it would *downgrade* those two.

5. **Agent body length** — `agents/ai-maestro-maintainer-agent-main-agent.md` is 4,156 words
   (recommended < 2,000).

6. **Windows portability** — 2 `.sh` scripts with no cross-platform alternative documented.

---

## Verdict

**FAIL — publish-blocking, as CPV reports it.** Both gates (A: devitalize executable threat
code; B: leaks & missing safeguards) return INVALID, the syntactic security score is 0/100,
and CPV's own rules state this gate cannot be passed by muting a rule or relaxing `--strict`.
On the tool's terms, the plugin does not currently pass.

**But the verdict and the risk are not the same thing, and the difference is the point of
this audit.** `ai-maestro-maintainer-agent` is itself a security-scanning plugin. It ships
detector signatures (`ghp_*`, `AKIA*`, `curl|sh`), test fixtures that deliberately contain
attack strings to prove its detectors fire, and doc templates that quote shell commands.
CPV's scanners pattern-match those strings and report them as threats. I verified the top
findings individually against the source: the "leaked GitHub token" is `ghp_aaaaaaaa`, the
"AWS key" is AWS's own documentation example, the "RCE via `compile()`" is `re.compile()`,
the "pipe-to-shell" is a fixture whose very next line invokes `CurlPipeShell().check()`, and
the "hardcoded home path" is the home-path redactor's own regex. Meanwhile **every scanner
that hunts live exploitable threats — trufflehog, semgrep, cc-audit, tirith, and the
dedicated secret, exfiltration, supply-chain, sandbox-escape and prompt-injection passes —
returned exactly zero.** I found **no evidence of a live secret, backdoor, or exploitable
vulnerability** at this SHA.

The honest reading: the blocking findings are a *devitalization* problem (CPV Gate A's
stated purpose — make signature strings provably inert so a scanner can't mistake them for
live code), not a compromise. The one finding that costs real users something today is
**RC-DEP-TAG-MISSING** — dependent plugins silently fail to install — and that one has
nothing to do with security.

**Recommended next step (NOT taken — this was a read-only audit):** the dependency-tag gap
and the 404 link are worth an issue on the repo. Per the cross-project rule, no fix was
attempted, no PR opened, and the user's own checkout was never touched. Awaiting MANAGER
direction.

---

## Scope compliance

- ✅ Cloned to `/tmp` only; never into the workdir or any existing checkout.
- ✅ Read-only: no edit / commit / push / PR / publish-pipeline run on the target.
- ✅ Bounded: one clone, one validate pass, one security pass, one report. No fix→revalidate
  loop, no agent fan-out.
- ✅ Raw scanner output retained at `/tmp/scen-mtr-cpv-audit/out/` (`validate-report.txt`,
  `security-report.txt`) for the life of the tmpdir.
