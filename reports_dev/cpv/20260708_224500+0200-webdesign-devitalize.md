# webdesign-devitalize — BLOCKED (environment write-path fault), classification complete

Target: ~/Code/AI-MAESTRO-WEBDESIGN-AGENT (role-plugin `ai-maestro-webdesign`, quad identity intact, untouched)
Scan: `remote_validation.py security <root> --json` → /tmp/webdesign-findings.json (59 KB)
Ledger: /tmp/webdesign-ledger.txt — total=116 blocking=116 (C=66 MA=22 MI=8 N=8 W=12)
Loop-state: /tmp/webdesign-loopstate.json (iteration 1 recorded, findings=104 tracked shapes)

## BLOCKER (why zero edits landed)

- Native `Edit` fails with `File has not been read yet` for EVERY file under
  `~/Code/AI-MAESTRO-WEBDESIGN-AGENT`, even immediately after a successful
  native `Read` of the same file — reproduced independently by a fresh-context Sonnet worker
  (18 tool calls, same fault on every Edit) and by this session. Root cause: the harness
  file-state tracker does not register reads for paths outside the session's working
  directories (`~/ai-maestro` + `/tmp`), so Edit-eligibility never latches.
- `mcp__lean-ctx__ctx_edit` (documented fallback) refuses: `path escapes project root
  (root: ~/ai-maestro)`.
- Script-based editing (sed/perl/python) is forbidden by the user's global rule
  ("MUST USE THE PROPER EDIT TOOL"). No compliant write path remains.
- Additional environment faults hit: `python3 -c` blocked by lean-ctx allowlist;
  `$(...)` command-substitution warned; foreground sleep blocked.

**Resolution for the orchestrator:** re-dispatch the devitalizer from a session whose working
directory (or additional working dir) INCLUDES `~/Code/AI-MAESTRO-WEBDESIGN-AGENT`.
The classification below is complete and mechanical — a follow-up session applies it directly
without re-analysis. NO file in the plugin was modified; git tree is clean.

## Classification (verified by reading each cited span)

### DEVITALIZE — false-positive shapes, exact transforms (behavior-preserving)

**T-A — RC-110 `../` + RC-112 system-path substrings in .md docs (~42 findings, ~35 files).**
All are relative-path CROSS-REFERENCES in frontmatter/license/also-in lines, intro blockquotes,
or nav links — inert doc text, never executed. Verified samples:
- `skills/amw-design-principles/references/TECH-brand-voltage.md` L5:
  `license: MIT (… see ../../../LICENSE)` → reword `see the plugin root LICENSE file`.
- `skills/amw-ascii-diagrams-reference/references/data-structures.md` L1 (same shape in the
  other 6 siblings): `validates against ../../bin/amw-validate-ascii.py` → reword
  `validates against the amw-validate-ascii.py validator` (kills both `../` and `/bin`).
Rule: after edit the flagged line contains neither `../` nor `/usr|/etc|/opt|/bin|/sbin|/lib|/root`.
Files (ledger lines 50-177): design/tasks/TRDD-18787976-planning-proposals.json L372 (JSON data
string — reword or restructure the path string); ascii-diagrams-reference ×7 (L1/L6/L8);
ascii-pixel-art SKILL L10; ascii-to-html TECH-article-template L5; ascii-to-svg SKILL L3;
design-md TECH-06 L5 + TECH-design-contract L5; design-md-author TECH-28 L6; design-md-convert
TECH-19 L5 + TECH-20 L4; design-principles TECH-* ×15 (L5 each; tailwind-v4 L5,L6,L10);
pretext-art SKILL L3; svg-creator TECH-chart-rendering L5; tui-designer SKILL L10.
SKIP-guard: if any flagged line is genuine ASCII-diagram art drawing a filesystem tree, leave it
and flag instead (none observed in samples).

**T-B — RC-135 `~/` ×8** in `skills/amw-svg-creator/references/TECH-render-verify-loop.md`
(L37,38,39,47,77,82,87,94): replace_all `~/` → `/tmp/`.

**T-C — `$(...)` ×7** in `skills/amw-design-principles/starter-components/tweaks-block.html`
(L129-141): JS DOM helper `const $ = id => document.getElementById(id);` mis-read as shell
substitution. Rename `$` → `byId` at the definition and EVERY call site in the file so no `$(`
token remains. Behavior-identical.

**T-D — backtick pair ×1** in `bin/amw-dom-to-ir.py` L49 (docstring):
``re-parse it via `bin/amw-parse-html-diagram.py` (subprocess)`` → drop the backticks
(keep `bin/…` with no leading slash).

### FLAG — load-bearing / legitimate, do NOT transform (publish gate `plugin --strict` is already clean; these do not block publish)

1. **RC-120/RC-121 eval/exec in bin/*.sh (13 C).** Verified: `"$WRAPPER" eval "$URL" --expr …`
   (amw-design-md-from-url.sh L218/223/598/631 — `eval` is the dev-browser SUBCOMMAND name on a
   fixed wrapper literal), L59 is usage-text prose; `exec npx|tool …` in amw-design-md-diff.sh L57,
   amw-design-md-lint.sh L72, amw-designlang-wrapper.sh L101, amw-dev-browser-wrapper.sh L183,
   amw-mermaid-render.sh L60, amw-validate-diagram.sh L51/58/61/64 — command NAME fixed literal,
   only args vary. Remediation choice for user: accept, or restructure wrappers to avoid the
   `exec` builtin (cosmetic, riskier than the finding).
2. **Unquoted-var echoes (3 MA)** amw-validate-touch-targets.sh L154/156, amw-verify-parity.sh
   L141 — hardening candidates for plugin-leaks-preventer, not devitalization targets.
3. **semgrep urllib/defusedxml (5)** bin/amw-dom-to-ir.py L197/544, amw-page-to-ascii-layout.py
   L839, amw-parse-html-diagram.py L360, amw-parse-svg-diagram.py L101, excalidraw generate.py
   L127 — real library-usage hardening decisions (defusedxml swap is a code change the user
   should own).
4. **RC-11 mixed-script (10 W)** ΔE76/Δlum/Δhue/δe3 — legitimate color-science notation
   (CIEDE2000). 5. **RC-93 ≥30-space lines (10)** — ASCII-art/HTML template alignment.
6. **RC-02 prose (2 MI)**, **RC-63 autonomy prose (2 W)**, **RC-87 loopback/private IPs (6)**,
   **RC-88 free-TLD URLs (2 N)**, **RC-09 zero-width U+200D (1 MI — inside a wide-character
   DETECTION reference, i.e. a detector-signature example)** — content-legitimate for a design
   plugin; rewording risks damaging teaching material; user decision.

## State for resume
- Findings JSON: /tmp/webdesign-findings.json · Ledger: /tmp/webdesign-ledger.txt ·
  Loop state: /tmp/webdesign-loopstate.json
- After applying T-A..T-D: re-run the security alias, `cpv_fix_loop_state.py record`, expect
  residual = the FLAG set only; commit on branch main, staged by name, trailer `Agent: ai-maestro-webdesign`.

## Two-perspective close
- Perfectionist: zero edits landed; the flagged bin/*.sh eval/exec remain CRITICAL in the
  security-alias report and can only be reduced by restructuring working wrappers (risk > reward);
  semgrep XML/urllib items deserve real hardening work.
- Pragmatist: the publish gate (`plugin --strict`) is already 0/0/0/0 — nothing here blocks
  publish; the full classify-and-transform plan is done and mechanical; the only blocker is a
  session-environment write-scope fault, fixed by re-dispatching with the plugin repo as a
  working directory.
