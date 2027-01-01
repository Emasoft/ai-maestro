# Apply review findings on commit 9c51aa977 (TRDD-18X03E6N, TRDD-7KY62GNB)

RULE 1: do only this task. Write scope: ~/ai-maestro/design/tasks/ via trddgrep ONLY, and your report under docs_dev/. Never git add/commit.
Every trddgrep call: `trddgrep --design-dir ~/ai-maestro/design <verb> ...`. Read a card whole with
`tldr body "<f>" --from 1 --to "$(grep -ac '' "<f>")" -f text`. Tools: tldr (read), jgrep (locate by meaning), node ~/.claude/skills/quicksilver/scripts/qs.mjs (triage >5 files), fastedit (any non-card file write; none expected).
Never put a backtick inside a --replace / append payload (the shell substitutes it). After every write, re-read the touched line and confirm it.

## 18X03E6N
1. Append to its `## Approval log` (append verb): `- <ISO now from date> — NOTE by main-agent@ai-maestro: the ten column moves at 23:34:03-05 were walked after the fact (code already landed in 88e9882b5/f07c1c52f/374978145) because the move verb refuses to skip columns; no design review, AI review or human review took place.`
2. Block it on its own unfinished deliverable gaps: set `blocked-by` to `[YQLAKLD9, 40U5M0DD]` and move it to `blocked` (use `move <id> blocked` — check `trddgrep help` for how blocked/pre-block-column is recorded; pre-block-column must end up `testing`).
3. In `## Implementation log`, replace (edit verb, --expect exact old text):
   - `N8-N10 are earlier fixes, see docs_dev/20261021_231302+0200-3p-step1-fix2-report.md.` → `N8-N10 are earlier fixes (fix 2); their worker report is a gitignored local file, not part of the repo.`
   - `integration 18/18, tsc 0, eslint 0; unit failures = the 2 pre-existing in tests/unit/pillar-grep-cli.test.ts.` → `integration 18/18, tsc 0, eslint 0 on lib/pillar, scripts/trddgrep.mjs and the integration test (not repo-wide); unit: the 2 failures in tests/unit/pillar-grep-cli.test.ts are inferred pre-existing, not measured at the pre-88e9882b5 commit.`

## 7KY62GNB
4. Remove 7OX24FZU and P8M37GZD from its `eht:` (set verb, keep the other 9 in order). They are not effects of the extraction.
5. Append to its `## Approval log`: `- <ISO now> — NOTE by main-agent@ai-maestro: approved: false is left as is although approval-judge is set; the approval fields are written only by the approval tool, never by hand. Re-scoped 7OX24FZU and P8M37GZD out of eht (not effects of this card).`

## 7OX24FZU and P8M37GZD
6. For each: `set <id> derived false`, `set <id> derived-kind` to empty/remove if the tool allows (else leave and report), `set <id> parent-trdd` to empty/remove likewise. Append a body line under a new `## Scope note` heading: `Standalone card; filed from the 7KY62GNB review but not an effect of that card.`

## Checks
- `trddgrep --design-dir ~/ai-maestro/design validate > /tmp/v.txt 2>&1; echo exit=$?` then grep /tmp/v.txt for the 13 ids (18X03E6N 7KY62GNB 6JTX3ARV CW45QBII 442A41SJ POANUQJJ A79FJBRQ 7OX24FZU CNHB17R3 P8M37GZD PJ7HL21I YQLAKLD9 40U5M0DD); report every line naming them verbatim. Fix any new GRAPH-* or DERIVED-* finding your edits caused.
- `git -C ~/ai-maestro diff --stat` — only those cards.

REPORTING RULES:
- Write ALL detailed output to docs_dev/<date +%Y%m%d_%H%M%S%z>-3p-card-review-fixes-report.md
- Return ONLY: "[DONE/FAILED] <task> - <one-line result>. Report: <filepath>" (max 2 lines)
