# Card fixes, review round 2 (TRDD-18X03E6N, TRDD-7KY62GNB)

Every write goes through trddgrep with `--design-dir ~/ai-maestro/design`.
Never hand-edit a card. Get every timestamp with `date +%Y-%m-%dT%H:%M:%S%z`, never type one.
`edit` takes `--expect <exact current line> --replace <new line>`; read the exact current line first with
`tldr body "<file>" --from 1 --to "$(grep -ac '' "<file>")" -f text`. Payloads contain backticks NOWHERE: do not
put a backtick in any argument (the shell substitutes it).

## 18X03E6N
1. `set 18X03E6N blocker-holds-if` to exactly:
   match:(40U5M0DD|YQLAKLD9).(backburner|approval|design|design_ai_review|design_human_review|todo|verify_assumptions|plan|dispatch|dev|testing|ai_review|human_review|publish|deploy|live_auditing|blocked|failed|proposal|planned|refused|cancelled).
2. `edit` the Approval-log line that ends with "no design review, AI review or human review took place." so its tail
   reads instead: "no column-gated review (design_ai_review, ai_review, human_review) took place; adversarial review
   forks ran on 88e9882b5 and f07c1c52f (their findings became fix specs 2 and 3, landed as f07c1c52f and 374978145)
   and on 9c51aa977. When the blockers clear, the card goes through ai_review before complete." Keep the rest of the
   line byte-identical.
3. `append 18X03E6N "Approval log"` one line:
   "- <date> — CORRECTION by main-agent@ai-maestro (commit message not amended): 9c51aa977 called all 11 follow-ups EHTs of 7KY62GNB; P8M37GZD is not one (re-scoped), and the message did not disclose that the move to testing walked ten columns with no column-gated review."

## 7KY62GNB
4. `set 7KY62GNB eht` to: [6JTX3ARV, CW45QBII, 442A41SJ, POANUQJJ, A79FJBRQ, 7OX24FZU, CNHB17R3, PJ7HL21I, YQLAKLD9, 40U5M0DD]
5. `append 7KY62GNB "Approval log"` one line:
   "- <date> — NOTE by main-agent@ai-maestro: 7OX24FZU restored to eht: plan Step 5 writes the plugin skill from the overlay text, and the skill must state one spelling of mandated-by for self-mandates, so the mismatch is an effect this extraction must handle. P8M37GZD stays out: it edits the orchestrator's working plan under ~/.claude/plans, outside every repo, and no deliverable of this card depends on its wording. Step 2 onward waits on the npt 18X03E6N, which is blocked until YQLAKLD9 and 40U5M0DD reach a terminal column; those two are the next work."

## 7OX24FZU
6. `set 7OX24FZU parent-trdd 7KY62GNB`, `set 7OX24FZU derived true`, `set 7OX24FZU derived-kind eht`.
7. `edit` the Scope note line "Standalone card; filed from the 7KY62GNB review but not an effect of that card." to
   "Effect of 7KY62GNB (restored to its eht; see the NOTE there): the plugin skill must state one spelling of mandated-by."

## P8M37GZD
8. `edit` its Scope note line "Standalone card; filed from the 7KY62GNB review but not an effect of that card." to
   "Standalone card; filed from the 7KY62GNB review but not an effect of that card: it edits the orchestrator's working plan under ~/.claude/plans, outside every repo, and no deliverable of 7KY62GNB depends on its wording. parent-trdd and derived-kind are empty on purpose: the tool has no key-removal verb."

## Checks
- For each written line: grep it back and confirm it byte-matches the payload (no backslashes, no missing words).
- `trddgrep --design-dir ~/ai-maestro/design validate > /tmp/v3.txt 2>&1; echo $?`, then
  `grep -E '18X03E6N|7KY62GNB|7OX24FZU|P8M37GZD' /tmp/v3.txt` — report every line verbatim.
- `trddgrep --porcelain '40U5M0DD|YQLAKLD9'` from ~/ai-maestro — report rows and exit code.
- `git -C ~/ai-maestro diff --stat` — only the four card files among your changes.
