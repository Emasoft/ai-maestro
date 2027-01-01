# Stage 2 impact scan: skipped Claude Code versions (TRDD-2PFVKO7P)

Versions: 2.1.224, 2.1.232, 2.1.233, 2.1.234, 2.1.235, 2.1.236, 2.1.246, 2.1.248, 2.1.251.
Script: ~/ai-maestro/scripts_dev/cc_skipped_extract.py. Input: /tmp/cc-skipped.jsonl. Raw quicksilver results: /tmp/qs1..4.json.

## Bullets per version (extracted)
2.1.224: 31 | 2.1.232: 49 | 2.1.233: 20 | 2.1.234: 51 | 2.1.235: 19 | 2.1.236: 33 | 2.1.246: 61 | 2.1.248: 49 | 2.1.251: 71 | total 384.

## Quicksilver runs (filter, --threshold 0.4, 384 items each; provider openrouter)
| Run | Question | Exit | Matched | Borderline |
|---|---|---|---|---|
| 1 | alters how the claude CLI is launched (flags, env vars, headless, sessions) | 0 | 33 | 28 |
| 2 | alters settings.json, hooks, permissions or plugin installation | 0 | 40 | 36 |
| 3 | alters subagents, agent frontmatter, skills or the JSONL transcript format | 0 | 18 | 11 |
| 4 | alters a keyboard shortcut, or terminal screen text/prompts/menus | 0 | 145 | 56 |

## Filters and drops
- Shortlist rule: union of items with p >= 0.4 in any run (matched band; saved scores from --save).
- Union = 211 bullets (runs 1-3: 88; run 4 only: 123). Dropped by the filters: 384 - 211 = 173 bullets (p < 0.4 in all four runs).
- Per run, items under threshold 0.4: run1 351, run2 344, run3 366, run4 239 (derived from the saved scores).
- Run 4 is very broad (145 matched): almost any bullet describes terminal text. Treat its 123 exclusive items as low precision.
- No filter dropped by secret guard, size cap or --limit (384 items, no errors).

## Result
Shortlisted 211 | ADOPT 0 | REMOVE-WORKAROUND 0 | DEFER 1 | NOT-APPLICABLE 210 (of which 26 individually checked below, 185 by key-token grep only, marked ? INFERRED).

ADOPT items: none, so no minimum version or target repository applies. The only DEFER (v2.1.251-1) would belong in the ai-maestro repo (min Claude Code 2.1.251).

## Individually checked bullets
Evidence: grep over ~/ai-maestro/{lib,services,app,server.mjs,scripts,docs}; lines read where cited.

| id | verdict | evidence |
|---|---|---|
| v2.1.251-1 PreModelSwitch/PostModelSwitch hooks | DEFER ? INFERRED | no occurrence in the repo; a possible governance hook (block model switches by title) needs a user decision. Version 2.1.251, repo ai-maestro. |
| v2.1.251-58 CLAUDE_CODE_SUBAGENT_MODEL semantics | N/A ✓ | only docs/CLAUDE-CODE-COMPATIBILITY-AUDIT.md:291 mentions it; not set anywhere in code |
| v2.1.236-1 ANTHROPIC_DEFAULT_MODEL | N/A ✓ | audit doc line 62 already records AWARENESS; no ANTHROPIC_MODEL use in code |
| v2.1.251-68 project env no longer sets CLAUDE_CONFIG_DIR/TMPDIR | N/A ✓ | grep finds no CLAUDE_CONFIG_DIR/CLAUDE_CODE_TMPDIR in lib/services/server.mjs/scripts; TMPDIR redirect is OS-level only (lib/agent-runtime.ts:56, lib/agent-shell-guard.ts:27) |
| v2.1.248-1 --restricted | N/A, already evaluated | archived TRDD-CJSNJJP1 and design/specs/governance-spec.md |
| v2.1.234-1 CLAUDE_CODE_PROJECT_DIR_NAME | N/A, already handled | archived TRDD-ZA8GMJJB; services/agents-chat-service.ts:55-59 comment (one-place change) |
| v2.1.248-2 experimental.cacheTtl | N/A, already handled | archived TRDD-6HWKE3FJ |
| v2.1.246-54 maxTurns partial return | N/A, already adopted | tests/scenarios/SCENARIOS_TESTS_RULES.md carries the 2.1.246 partial-return handling |
| v2.1.224-5, v2.1.232-5, v2.1.248-37 crossSessionInbound | N/A, already handled | archived TRDD-027HZOYN; design/specs/governance-spec.md |
| v2.1.233-18 todo tools removed | N/A | audit doc line 55 marks APPLIED |
| v2.1.246-34 stale ~/.claude/sessions entries | N/A ? | grep for claude/sessions finds no reader or cleaner |
| v2.1.246-37 plugin install on corrupt known_marketplaces.json | N/A ? | install is via claude plugin install (lib/agent-invariants.ts:21); only favourable error reporting |
| v2.1.246-20 plugin update by bare name | N/A ✓ | lib/fleet-plugins-update.ts:~192 passes the full "name@marketplace" id, no workaround |
| v2.1.224-13 installed_plugins records corrupted across projects | N/A ? | possibly related to TRDD-AQTGAY60 (orphaned plugin records); no workaround code found by grep, needs the owner of that card to judge |
| v2.1.246-22 /reload-plugins reports 0 skills | N/A ? | lib/agent-commands.ts:51 sends the command; no parsing of its output found |
| v2.1.232-15 nested repos need own trust | N/A ✓ | services/agents-core-service.ts:1984-1988 (R17-TRUST) auto-accepts any trust prompt by text match |
| v2.1.234-23, v2.1.248-28 trust prompt text | N/A ✓ | same matcher: "trust" + folder/directory/workspace + selector, unaffected |
| v2.1.248-15 claude agents trust with CI set | N/A ? | ai-maestro does not use claude agents (only tests mention it) |
| v2.1.246-3 end-of-turn "done HH:MM" line | N/A ✓ | busy detection keys on "esc to interrupt" (services/agents-chat-service.ts:198, creation-helper-service.ts:509, server.mjs:1448) |
| v2.1.232-7 GitLab marketplaces | N/A | audit doc line 62 AWARENESS |
| v2.1.246-21, v2.1.246-19, v2.1.233-14 plugin.json BOM, doubled skill prefix, validate bare skills | N/A ? | no code reads or works around these |

## Remaining shortlisted bullets: NOT-APPLICABLE ? INFERRED
Each matched a quicksilver question but a key-token grep (flag, env var, settings key, prompt text) found no touchpoint in the repo; they were not read line by line. Treat as unverified negatives.
v2.1.224-1, v2.1.224-10, v2.1.224-11, v2.1.224-16, v2.1.224-18, v2.1.224-2, v2.1.224-20, v2.1.224-22, v2.1.224-23, v2.1.224-24, v2.1.224-25, v2.1.224-26, v2.1.224-27, v2.1.224-3, v2.1.224-31, v2.1.224-4, v2.1.224-7, v2.1.224-9, v2.1.232-1, v2.1.232-12, v2.1.232-14, v2.1.232-18, v2.1.232-2, v2.1.232-22, v2.1.232-23, v2.1.232-28, v2.1.232-3, v2.1.232-31, v2.1.232-32, v2.1.232-34, v2.1.232-36, v2.1.232-4, v2.1.232-41, v2.1.232-42, v2.1.232-44, v2.1.232-46, v2.1.232-48, v2.1.232-49, v2.1.233-1, v2.1.233-10, v2.1.233-12, v2.1.233-15, v2.1.233-16, v2.1.233-17, v2.1.233-20, v2.1.233-3, v2.1.233-4, v2.1.233-7, v2.1.233-9, v2.1.234-13, v2.1.234-15, v2.1.234-17, v2.1.234-19, v2.1.234-2, v2.1.234-20, v2.1.234-21, v2.1.234-22, v2.1.234-26, v2.1.234-27, v2.1.234-28, v2.1.234-29, v2.1.234-3, v2.1.234-31, v2.1.234-32, v2.1.234-34, v2.1.234-35, v2.1.234-36, v2.1.234-37, v2.1.234-38, v2.1.234-39, v2.1.234-4, v2.1.234-40, v2.1.234-41, v2.1.234-42, v2.1.234-43, v2.1.234-44, v2.1.234-45, v2.1.234-46, v2.1.234-47, v2.1.234-48, v2.1.234-8, v2.1.235-1, v2.1.235-12, v2.1.235-14, v2.1.235-4, v2.1.235-5, v2.1.235-6, v2.1.235-7, v2.1.235-8, v2.1.235-9, v2.1.236-11, v2.1.236-13, v2.1.236-14, v2.1.236-19, v2.1.236-24, v2.1.236-26, v2.1.236-28, v2.1.236-32, v2.1.236-33, v2.1.236-6, v2.1.246-1, v2.1.246-12, v2.1.246-13, v2.1.246-15, v2.1.246-18, v2.1.246-2, v2.1.246-23, v2.1.246-24, v2.1.246-26, v2.1.246-28, v2.1.246-29, v2.1.246-40, v2.1.246-41, v2.1.246-42, v2.1.246-43, v2.1.246-48, v2.1.246-5, v2.1.246-50, v2.1.246-52, v2.1.246-59, v2.1.246-7, v2.1.248-10, v2.1.248-14, v2.1.248-17, v2.1.248-19, v2.1.248-21, v2.1.248-22, v2.1.248-23, v2.1.248-29, v2.1.248-3, v2.1.248-31, v2.1.248-32, v2.1.248-33, v2.1.248-34, v2.1.248-38, v2.1.248-4, v2.1.248-40, v2.1.248-41, v2.1.248-42, v2.1.248-43, v2.1.248-44, v2.1.248-45, v2.1.248-47, v2.1.248-49, v2.1.248-5, v2.1.248-6, v2.1.251-12, v2.1.251-15, v2.1.251-16, v2.1.251-17, v2.1.251-19, v2.1.251-20, v2.1.251-21, v2.1.251-22, v2.1.251-23, v2.1.251-27, v2.1.251-3, v2.1.251-31, v2.1.251-35, v2.1.251-36, v2.1.251-37, v2.1.251-38, v2.1.251-39, v2.1.251-4, v2.1.251-40, v2.1.251-42, v2.1.251-43, v2.1.251-44, v2.1.251-45, v2.1.251-48, v2.1.251-49, v2.1.251-5, v2.1.251-50, v2.1.251-51, v2.1.251-52, v2.1.251-53, v2.1.251-54, v2.1.251-57, v2.1.251-59, v2.1.251-61, v2.1.251-63, v2.1.251-65, v2.1.251-67, v2.1.251-7, v2.1.251-71, v2.1.251-8
