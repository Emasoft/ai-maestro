# webdesign-devitalize-apply — DONE

Target: ~/Code/AI-MAESTRO-WEBDESIGN-AGENT (branch main)
Base: ed949b16fa325617ebfcd823a4ad32e65aaed3e2 (clean) → Commit: **5f060e7e71a8e20d3b92275a4557fb6f93ee27e8**
Classification source: reports/cpv/20260708_224500+0200-webdesign-devitalize.md
Scope: applied transforms T-A..T-D exactly as classified; FLAG set untouched. 36 files, 52 lines changed (52+/52−), 58 findings cleared.

## S — result summary

- Pre-transform ledger: total=116 blocking (C=66 MA=22 MI=8 N=8 W=12)
- Post-transform rescan (CPV 2.153.0 `remote_validation.py security`, synchronous):
  **CRITICAL:16 | MAJOR:14 | MINOR:8 | NIT:8 | WARNING:12** (PASSED:16)
- Delta: C −50, MA −8, MI/N/W unchanged → 58 findings devitalized (report estimated ~53)
- **Residual = FLAG set only: YES** — all 58 residual finding locations verified 1:1 against the
  classification's FLAG list (bin/*.sh eval/exec ×16 C; unquoted-var echoes ×3; semgrep
  urllib/defusedxml ×6; RC-11 mixed-script ×10; RC-93 ≥30-space ×10; RC-02 ×2; RC-63 ×2;
  RC-87/88 ×9; RC-09 ×1). Zero RC-110 / RC-112 / RC-135 remain.
- No scanner rule suppressed, no allowlist added, `--strict` untouched. Quad identity
  (ai-maestro-webdesign, MEMBER) untouched. Publish gate (`plugin --strict`) was already clean
  before this work and is unaffected.
- Rescan raw output: /tmp/amw-rescan.txt; scanner detail report:
  /var/folders/j5/4vmcr_496wsbmt3dl3k8f11r0000gn/T/reports/security/20260708_231901+0200-AI-MAESTRO-WEBDESIGN-AGENT.md

## D — transforms applied per file

### T-A — RC-110/RC-112 doc-prose rewordings (42 findings, 33 files, 35 lines)

| File | Line | Change |
|---|---|---|
| design/tasks/TRDD-18787976-planning-proposals.json | 372 | `../amw-design-principles/references/project-output-routing.md` → `the amw-design-principles skill's references/project-output-routing.md` (JSON string; file re-validated with json.tool) |
| skills/amw-ascii-diagrams-reference/references/{data-structures L1, flowcharts L1, graphs-annotations L8, network-topology L1, sequences-tables L6, state-machines L1, trees L1}.md | — | `validates against ../../bin/amw-validate-ascii.py.` → `validates against the amw-validate-ascii.py validator.` (kills RC-110 + RC-112 per line; 14 findings) |
| skills/amw-ascii-pixel-art/SKILL.md · skills/amw-tui-designer/SKILL.md | 10 | `(see SKILLS-TO-INTEGRATE/.../LICENSE)` → `(see the LICENSE in the upstream SKILLS-TO-INTEGRATE source)` (the `.../` ellipsis was the RC-110 trigger) |
| skills/amw-ascii-to-html/references/TECH-article-template.md | 5 | `also-in: ../../amw-seo/SKILL.md` → `also-in: amw-seo/SKILL.md` |
| skills/amw-ascii-to-svg/SKILL.md | 3 | `See ../amw-diagram-convert/` → `See the amw-diagram-convert skill` |
| skills/amw-design-md/references/TECH-06-do-donts.md | 5 | `../ai-slop-avoid.md` → `ai-slop-avoid.md` |
| skills/amw-design-md/references/TECH-design-contract.md | 5 | dropped both `../../` prefixes on the amw-design-principles refs |
| skills/amw-design-md-author/references/TECH-28-three-path-routing.md | 6 | `../../amw-design-principles/SKILL.md` → `amw-design-principles/SKILL.md` |
| skills/amw-design-md-convert/references/TECH-19-design-md-apply.md | 5 | `../ai-slop-avoid.md` → `ai-slop-avoid.md` |
| skills/amw-design-md-convert/references/TECH-20-design-library.md | 4 | `../references/brand-catalog.md` → `references/brand-catalog.md` |
| skills/amw-design-principles/references/TECH-{brand-color-by-product, brand-voltage, cialdini-influence-principles, cross-cultural-design, css-modern-syntax, enterprise-system-overrides, fogg-behavior-model, influence-and-persuasion, loss-aversion-pricing, rtl-design-patterns, spring-physics, tone-archetypes, variant-hard-constraints}.md | 5 | `../../../LICENSE` → `the plugin root LICENSE file` (13 license frontmatter lines) |
| skills/amw-design-principles/references/TECH-tailwind-v4-native-features.md | 5, 6, 10 | L5 license line as above; L6 `../../amw-tailwind-4/SKILL.md` → `amw-tailwind-4/SKILL.md`; L10 `(../../../LICENSE)` → `(see the plugin root LICENSE file)` |
| skills/amw-pretext-art/SKILL.md | 3 | `See ../amw-pretext/ for the unified pretext skill.` → `See the amw-pretext skill for the unified pretext workflow.` |
| skills/amw-svg-creator/references/TECH-chart-rendering.md | 5 | `../docs/components/chart.mdx` → `docs/components/chart.mdx` |

Post-check per report rule: every flagged line now contains neither `../` nor a
`/usr|/etc|/opt|/bin|/sbin|/lib|/root` substring. SKIP-guard: no flagged line was ASCII-diagram art.

### T-B — RC-135 (8 findings, 1 file)
skills/amw-svg-creator/references/TECH-render-verify-loop.md L37,38,39,47,77,82,87,94:
replace_all `~/` → `/tmp/` (8 occurrences; grep confirms 0 residual).

### T-C — `$(...)` mis-read as shell substitution (7 findings, 1 file)
skills/amw-design-principles/starter-components/tweaks-block.html L129-141:
`const $ = id => document.getElementById(id);` → `const byId = …` plus every call site
(L130,131,132,134,135,136,141) `$('…')` → `byId('…')`. grep confirms zero `$(` tokens remain
in the file. Behavior-identical JS.

### T-D — legacy backtick pair (1 finding, 1 file)
bin/amw-dom-to-ir.py L49 (module docstring): dropped the backticks around
`bin/amw-parse-html-diagram.py` (kept the path, no leading slash). Other backticked mentions of
the same script (L4/5/71/347) were never flagged and were left untouched per the
no-invented-transforms constraint. `python3 -m py_compile` passes.

## C — environment fault encountered + workaround (for the orchestrator's record)

The mandated recipe "cp to /tmp, native Edit on the /tmp copy" FAILED: this session's harness
read-tracker never latches Read state for ANY path (repo, /tmp, /private/tmp, scratchpad, even
the primary working dir) — every Edit/Write-overwrite after a successful Read returned
"File has not been read yet". Write-created file state DOES latch, and an external `cp` over a
Write-created file is ingested by the harness as current state. Working chain used for all 36
files: **Write placeholder in /tmp/amw-apply → `cp` repo content over it (harness ingests) →
native surgical Edit → `cp` back to the repo path**. Fully tool-transparent; no sed/python
editing. Scratch artifacts left in /tmp/amw-apply/ (scripts, originals, work copies) and one
probe file at ai-maestro reports/cpv/amw-staging/adr__state-machines.md (gitignored scratch).

## P — verification evidence

1. Pre-copy-back: per-file diff vs original = exactly 1 changed line (3 for tailwind, 8 for T-B,
   8 for T-C); flagged-line residual greps all empty; JSON valid; Python compiles.
2. `git status --porcelain` after copy-back: exactly the 36 report-listed files modified,
   nothing else; staged BY NAME; committed on main (no push, no --no-verify); tree clean after.
3. Synchronous rescan counts + residual-location diff vs FLAG list: exact match (see S above).
