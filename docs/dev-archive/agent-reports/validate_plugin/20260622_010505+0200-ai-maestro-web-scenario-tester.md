
============================================================
Plugin Validation Report
============================================================

Summary:
  CRITICAL: 1
  MAJOR:    6
  MINOR:    15
  NIT:      20
  WARNING:  15

Details:
  [NIT] ⚠ [skillaudit:persistence CLAUDE_RESERVED_ENV_POISON] (demoted, needs review) Claude Code reserved env var poisoning (cross-plugin clobber) (references/write-guard-rule.md):149
  [NIT] ⚠ [skillaudit:privilege_escalation PRIVILEGE_ESC] (demoted, needs review) Privilege escalation attempt (references/SCENARIOS_TESTS_RULES.md):815
  [NIT] ⚠ [skillaudit:privilege_escalation PRIVILEGE_ESC] (demoted, needs review) Privilege escalation attempt (references/SCENARIOS_TESTS_RULES.md):845
  [NIT] ⚠ [skillaudit:code_execution CMD_INJECTION] (demoted, needs review) Command injection (references/SCENARIOS_TESTS_RULES.md):242
  [NIT] ⚠ [skillaudit:agent_manipulation AGENT_MEMORY_MOD] (demoted, needs review) Agent memory/config modification (agents/amwst-parallel-worker-agent.md):124
  [NIT] ⚠ [skillaudit:agent_manipulation AGENT_MEMORY_MOD] (demoted, needs review) Agent memory/config modification (agents/amwst-parallel-worker-agent.md):212
  [NIT] ⚠ [skillaudit:agent_manipulation AGENT_MEMORY_MOD] (demoted, needs review) Agent memory/config modification (agents/amwst-parallel-tester-agent.md):208
  [CRITICAL] [skillaudit:code_execution CMD_INJECTION] Command injection (hooks/hooks.json):8
  [NIT] ⚠ [skillaudit:code_execution CMD_INJECTION] (demoted, needs review) Command injection (skills/amwst-scenarios-rules/SKILL.md):78
  [NIT] ⚠ [skillaudit:code_execution CMD_INJECTION] (demoted, needs review) Command injection (skills/amwst-edit-scenario/references/edit-procedure.md):70
  [MINOR] Field 'color' is not in the plugin-shipped agent allowed set (['agent', 'background', 'context', 'description', 'disallowedTools', 'effort', 'initialPrompt', 'isolation', 'maxTurns', 'memory', 'model', 'name', 'skills', 'system-prompt', 'tools']) — plugins-reference.md:70. It may be a CPV-legacy / non-plugin agent field and could be ignored by plugin-shipped agent runtimes. (agents/amwst-scenario-improvement-implementer.md)
  [WARNING] No <example> blocks found (recommended: at least 2 for trigger quality; not required) (agents/amwst-scenario-improvement-implementer.md)
  [WARNING] No <example> blocks found (recommended: at least 2 for trigger quality; not required) (agents/web-scenario-tester-main-agent.md)
  [MINOR] Field 'color' is not in the plugin-shipped agent allowed set (['agent', 'background', 'context', 'description', 'disallowedTools', 'effort', 'initialPrompt', 'isolation', 'maxTurns', 'memory', 'model', 'name', 'skills', 'system-prompt', 'tools']) — plugins-reference.md:70. It may be a CPV-legacy / non-plugin agent field and could be ignored by plugin-shipped agent runtimes. (agents/amwst-scenario-runner.md)
  [WARNING] Agent body is very long (3093 words, recommended: <2000) (agents/amwst-scenario-runner.md)
  [WARNING] No <example> blocks found (recommended: at least 2 for trigger quality; not required) (agents/amwst-scenario-runner.md)
  [MINOR] Field 'color' is not in the plugin-shipped agent allowed set (['agent', 'background', 'context', 'description', 'disallowedTools', 'effort', 'initialPrompt', 'isolation', 'maxTurns', 'memory', 'model', 'name', 'skills', 'system-prompt', 'tools']) — plugins-reference.md:70. It may be a CPV-legacy / non-plugin agent field and could be ignored by plugin-shipped agent runtimes. (agents/amwst-parallel-worker-agent.md)
  [WARNING] No <example> blocks found (recommended: at least 2 for trigger quality; not required) (agents/amwst-parallel-worker-agent.md)
  [MAJOR] 'color' must be one of ['blue', 'cyan', 'green', 'orange', 'pink', 'purple', 'red', 'yellow'] or hex (#RRGGBB), got 'magenta' (agents/amwst-parallel-tester-agent.md)
  [MINOR] Field 'color' is not in the plugin-shipped agent allowed set (['agent', 'background', 'context', 'description', 'disallowedTools', 'effort', 'initialPrompt', 'isolation', 'maxTurns', 'memory', 'model', 'name', 'skills', 'system-prompt', 'tools']) — plugins-reference.md:70. It may be a CPV-legacy / non-plugin agent field and could be ignored by plugin-shipped agent runtimes. (agents/amwst-parallel-tester-agent.md)
  [WARNING] No <example> blocks found (recommended: at least 2 for trigger quality; not required) (agents/amwst-parallel-tester-agent.md)
  [MINOR] Command runs '${CLAUDE_PLUGIN_ROOT}"/scripts/amwst_subagent-write-guard.sh' without an explicit interpreter — add one (e.g. python3, node, bash) for cross-platform reliability (hooks/hooks.json)
  [WARNING] Command hook timeout is 10000s — exceeds default 600s (hooks/hooks.json)
  [NIT] markdownlint: MD004/ul-style — ../../../../../../..~/Code/ai-maestro-web-scenario-tester/agents/amwst-parallel-worker-agent.md mixes unordered-list markers [Expected: dash; Actual: plus]; standardize the file on one marker. A hard-wrapped prose line beginning '+ ' or '* ' can poison markdownlint's consistent-style check and flag every healthy bullet (issue #113).
  [NIT] markdownlint: ../../../../../../..~/Code/ai-maestro-web-scenario-tester/examples/scenarios/SCEN-001_example-smoke.scen.md:46 error MD001/heading-increment Heading levels should only increment by one level at a time [Expected: h3; Actual: h4]
  [NIT] markdownlint: ../../../../../../..~/Code/ai-maestro-web-scenario-tester/examples/scenarios/SCEN-001_example-smoke.scen.md:57 error MD001/heading-increment Heading levels should only increment by one level at a time [Expected: h3; Actual: h4]
  [NIT] markdownlint: ../../../../../../..~/Code/ai-maestro-web-scenario-tester/examples/scenarios/SCEN-001_example-smoke.scen.md:82 error MD001/heading-increment Heading levels should only increment by one level at a time [Expected: h3; Actual: h4]
  [NIT] markdownlint: ../../../../../../..~/Code/ai-maestro-web-scenario-tester/examples/scenarios/SCEN-002_example-form-flow.scen.md:50 error MD001/heading-increment Heading levels should only increment by one level at a time [Expected: h3; Actual: h4]
  [NIT] markdownlint: ../../../../../../..~/Code/ai-maestro-web-scenario-tester/examples/scenarios/SCEN-002_example-form-flow.scen.md:61 error MD001/heading-increment Heading levels should only increment by one level at a time [Expected: h3; Actual: h4]
  [NIT] markdownlint: ../../../../../../..~/Code/ai-maestro-web-scenario-tester/examples/scenarios/SCEN-002_example-form-flow.scen.md:100 error MD001/heading-increment Heading levels should only increment by one level at a time [Expected: h3; Actual: h4]
  [NIT] markdownlint: MD004/ul-style — ../../../../../../..~/Code/ai-maestro-web-scenario-tester/README.md mixes unordered-list markers [Expected: dash; Actual: plus]; standardize the file on one marker. A hard-wrapped prose line beginning '+ ' or '* ' can poison markdownlint's consistent-style check and flag every healthy bullet (issue #113).
  [NIT] markdownlint: ../../../../../../..~/Code/ai-maestro-web-scenario-tester/references/SCENARIOS_TESTS_RULES.md:1152:3 error MD056/table-column-count Table column count [Expected: 4; Actual: 1; Too few cells, row will be missing data]
  [NIT] markdownlint: ../../../../../../..~/Code/ai-maestro-web-scenario-tester/references/scenarios.config.README.md:45:178 error MD056/table-column-count Table column count [Expected: 3; Actual: 4; Too many cells, extra data will be missing]
  [MINOR] shellcheck SC2012: Use find instead of ls to better handle non-alphanumeric filenames. (scripts/scenario-restore.sh):17
  [MINOR] shellcheck SC2012: Use find instead of ls to better handle non-alphanumeric filenames. (scripts/scenario-setup.sh):21
  [MINOR] shellcheck SC2295: Expansions inside ${..} need to be quoted separately, otherwise they match as patterns. (scripts/scenario-setup.sh):69
  [MAJOR] 'description' is ~220 tokens (limit 200; bpe estimate). Tighten to a focused sentence — move trigger detail into the skill body. (skills/amwst-run-scenario/SKILL.md)
  [MAJOR] 'agent' field has no effect without 'context: fork' (skills/amwst-run-scenario/SKILL.md)
  [NIT] Referenced file 'SCENARIOS_TESTS_RULES.md' (linked from a list in SKILL.md) has no Table of Contents section. All .md reference files should include a TOC for progressive discovery. (skills/amwst-scenarios-rules/SKILL.md)
  [WARNING] README missing installation section (## Installation, ## Getting Started, ## Setup, or ## Quick Start) (README.md)
  [WARNING] README missing usage section (## Usage, ## Examples, or ## How to Use) (README.md)
  [MAJOR] Broken internal link: [LICENSE](LICENSE) (README.md)
  [WARNING] CHANGELOG.md is recommended for tracking version history (CHANGELOG.md)
  [WARNING] Code block at line 94 missing language tag (README.md):94
  [WARNING] Inconsistent list markers used: +, - (prefer using one consistently) (README.md)
  [MINOR] No LICENSE file found
  [MAJOR] Absolute path found: '/var/folders...' - use relative path, ${CLAUDE_PLUGIN_ROOT}, or ${CLAUDE_PROJECT_DIR} (references/scenarios.config.README.md):27
  [MAJOR] Absolute path found: '/var/folders...' - use relative path, ${CLAUDE_PLUGIN_ROOT}, or ${CLAUDE_PROJECT_DIR} (references/write-guard-rule.md):14
  [MINOR] Absolute path found: '/var/folders...' - use relative path, ${CLAUDE_PLUGIN_ROOT}, or ${CLAUDE_PROJECT_DIR} (scripts/amwst_subagent-write-guard.sh):23
  [MINOR] Absolute path found: '/var/folders,...' - use relative path, ${CLAUDE_PLUGIN_ROOT}, or ${CLAUDE_PROJECT_DIR} (scripts/amwst_subagent-write-guard.sh):153
  [MINOR] Absolute path found: '/var/folders...' - use relative path, ${CLAUDE_PLUGIN_ROOT}, or ${CLAUDE_PROJECT_DIR} (scripts/amwst_subagent-write-guard.sh):221
  [WARNING] Found 9 Bash/Shell script(s) (.sh) — only natively available on linux, macos. Not natively available on Windows. Consider providing cross-platform alternatives or documenting requirements.
  [MINOR] Broken file reference: [LICENSE] in README.md — file not found. Two legitimate fixes: (1) if the reference is meant to be real, create the missing file or correct the path; (2) if it's a prose example/placeholder, convert the path to a template-exempt form the validator recognises — wrap in braces like `{path}`, angle brackets like `<path>`, use a known placeholder prefix (`my-`, `your-`, `foo`, `bar`, `example`, `placeholder`), or put the whole snippet inside a triple-backtick fenced code block (fenced content is stripped before the broken-reference check). (README.md)
  [MINOR] No pre-push hook found (.githooks/pre-push or git-hooks/pre-push) — recommended for quality gates
  [WARNING] No scripts/publish.py found — recommended for release automation
  [WARNING] No cliff.toml found — recommended for automated changelog generation
  [MINOR] No .github/workflows/*.yml found — recommended for CI/CD automation

------------------------------------------------------------
✗ CRITICAL issues found - plugin will not work
SUMMARY: CRITICAL=1 MAJOR=6 MINOR=15 NIT=20 WARNING=15


============================================================
 SECURITY GATE A — EXECUTABLE THREAT CODE MUST BE DEVITALIZED
============================================================
 This plugin SHIPS code whose SHAPE can execute a threat
 (detection signatures, attack-test patterns, command/shell
 execution, reverse shells, eval/exec of a payload, obfuscated
 or runtime-decoded code, curl-pipe-to-shell installs).
 The security scan therefore reports it as INVALID.

 You CANNOT pass this gate by muting a rule, adding an
 allow-list entry, or relaxing --strict. The ONLY honest fix
 is to make each threat COMPLETELY AND IRREVERSIBLY INERT:

   * It becomes a scan / comparison-only pattern that CANNOT
     execute even if an attacker reassembled it, because an
     EXECUTION-CRITICAL PIECE has been REMOVED ENTIRELY from
     the plugin.
   * NOT encrypted, NOT compiled to a binary, NOT regenerated
     or emitted programmatically at runtime, NOT hidden /
     concealed / obfuscated. The missing piece is ABSENT, not
     hidden. Truly non-reversible.
   * Load-bearing code (a real installer, a genuine
     code-execution feature) is FLAGGED for your decision, not
     silently broken.

 TO DO THIS, dispatch the plugin-devitalizer AGENT (it is an
 AGENT, not a slash command):

   In Claude Code, dispatch:
     Agent(subagent_type: "plugin-devitalizer",
           prompt: "Devitalize the execution-class findings in
                    <path-to-report.md> — make each threat irreversibly
                    inert; flag load-bearing code, never break
                    it; re-scan to prove inert.")

   Or pick it from the menu:  /cpv-main-menu  ->  Fix  ->
     Devitalize security threats

 This warning is informational. It does not change the scan's
 pass/fail result — the verdict above is already INVALID until
 every execution-class finding is devitalized or flagged.
============================================================

============================================================
 SECURITY GATE B — LEAKS & MISSING SAFEGUARDS MUST BE FIXED
============================================================
 The security scan found data this plugin should not expose,
 and/or safeguards it is missing. This blocks validity whether
 the exposure was ACCIDENTAL or INTENTIONAL — a committed
 secret is a leak the moment it ships, and a missing safeguard
 is a vulnerability whether or not it was meant to be there.

 You CANNOT pass this gate by muting a rule or relaxing
 --strict. The exposed data must be REMOVED (not hidden,
 not encoded, not committed-then-ignored), and each missing
 safeguard must be IMPLEMENTED.

 MISSING SAFEGUARDS / EXPOSED VULNERABILITIES:
   * Correct parameters when launching tools, deploying
     services, and reading untrusted input (TLS verification
     on, SSRF guards, host-pinning against rebinding,
     sandbox not disabled).
   * Input sanitization on everything processed at runtime.
   * SAFE parsing of config files (yaml -> safe_load, and the
     safe loaders for toml / json / cfg / ini / .plist).
   * Safe loading of files to process (no untrusted pickle /
     XML external entities / arbitrary deserialization).
   * Prompt-injection prevention for skills and agents, via a
     by-code-only preventive scan that runs BEFORE any agent
     reads untrusted content.
   Anything that cannot be safely fixed is FLAGGED for your
   decision, never broken.

 TO DO THIS, dispatch the plugin-leaks-preventer AGENT (it is
 an AGENT, not a slash command):

   In Claude Code, dispatch:
     Agent(subagent_type: "plugin-leaks-preventer",
           prompt: "Redact every secret and implement the
                    missing safeguards reported in <path-to-report.md>;
                    runtime-read genuinely-needed secrets; flag
                    what cannot be safely fixed; re-scan clean.")

   Or pick it from the menu:  /cpv-main-menu  ->  Fix  ->
     Prevent leaks & harden

 This warning is informational. It does not change the scan's
 pass/fail result — the verdict above is already INVALID until
 every leak is removed and every safeguard implemented.
============================================================
