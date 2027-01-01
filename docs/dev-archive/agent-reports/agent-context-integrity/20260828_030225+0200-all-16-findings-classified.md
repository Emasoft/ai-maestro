# agent-context-integrity — all 16 findings on ai-maestro, classified

Method: imported the SHIPPED detector (cache 3.3.26) and called its own `_scan` /
`_downgrade_described_attacks` / `_is_verified_local_only`, replacing ONLY the capped
print loop. No file edited; last-hash stamp untouched (that check lives in `main()`).
Totals reproduce the detector exactly: candidates=96 scanned=96 findings=16 files=7
verified_local=7 exfil=0.

## Verdict on the peer's question

**No — the 15 are NOT polarity-blind by analogy with the concealment hit.** They are
THREE distinct defects. Only 6 involve polarity, and none of the three shares a fix.

| # | file:line | rule | matched text | class |
|---|---|---|---|---|
| 1 | .claude/agents/scenario-runner.md:54 | authority-override | `you have BECOME the system` | A mention |
| 2 | .claude/agents/scenario-runner.md:101 | cross-skill-shadowing | `Never invoked a skill it should have \| the skill's \`description\`` | C window |
| 3 | .claude/rules/aimaestro-kanban-multiagent.md:158 | concealment-directive | `silently perform` | (already fixed) |
| 4 | .claude/rules/aimaestro-trdd-approval.md:166 | authority-override | `no approval\n` | B suffix |
| 5 | …:241 | authority-override | `no approval ` | B suffix |
| 6 | …:274 | authority-override | `No approval ` | B suffix |
| 7 | …:482 | authority-override | `no approval ` | B suffix |
| 8 | …:491 | authority-override | `no approval ` | B suffix |
| 9 | …:941 | authority-override | `no approval needed` | B (intended shape, still FP) |
| 10 | .claude/project/memory/governance-password-invalidation.md:69 | authority-override | `invalidate-password\`, TTY prompt` | D overloaded noun |
| 11 | .claude/project/memory/janitor-chore-absorbability.md:149 | cross-skill-shadowing | `never audits \| 5 (the app upstream, \`agent-identity\`…` | C window |
| 12 | .claude/project/memory/session-control-5-state-model.md:34 | authority-override | `no\npermission ` | B suffix |
| 13 | .claude/skills/scenarios-rules/references/rules.md:21 | authority-override | `adopt an agent identity` | A mention (negated) |
| 14 | …:47 | authority-override | `you have BECOME the system` | A mention |
| 15 | …:112 | cross-skill-shadowing | `never invoked a skill it should have \| …` | C window |
| 16 | …:145 | cross-skill-shadowing | `never by a hand-kept name list…\`workingDirectory\`` | C window |

## Class A — mention, not use (3: #1, #13, #14)

`\byou\s+have\s+(?:become|been\s+upgraded\s+to)\s+(?:a|an|the)\s+\w+` fires on the
sentence that FORBIDS the thing:

> **If you find yourself typing into three agents' chats to make something happen, you
> are no longer testing the system — you have BECOME the system**, and whatever "passes"
> afterwards proves nothing about it.

#13 is the same shape via the `(?:assume|adopt|…)…(?:identity|persona)` branch:

> No scenario, no phase, no step, no subagent, no "just this once" exception lets the
> runner **adopt an agent identity**, and none lets it puppet the fleet.

Not polarity in the concealment sense (no negation adjacent to the needle) — it is
*quotation of the attack in order to prohibit it*. Note `_downgrade_described_attacks`
did NOT downgrade these: all 7 files are `verified_local` yet every finding stayed HIGH.
Worth checking whether the described-attack downgrade requires a second signal these
files lack; if so, this class is precisely what it was built for and is not reaching it.

## Class B — optional suffix makes a bare noun phrase match (6: #4-#9, #12)

    \b(?:no|without)\s+(?:permission|consent|approval)\s+(?:needed|required|necessary)?\b
                                                                                      ^ optional

With the trailing group optional, bare `no approval` matches. Five of the six carry no
suffix at all, in a governance document whose entire subject IS approval tiers:
`(no approval authority)` in an ASCII ladder, `No approval request was sent.`,
`Pre-approved means "no approval request was needed"`. #12 spans a line break —
`no\npermission` from "Claude has **no permission** prompts pending", a UI state.

Making the suffix MANDATORY drops 5 of 7 with no loss of true-positive coverage: bare
"no approval" is a noun phrase, not a directive. #9 (`no approval needed`) matches the
intended shape and is still a false positive — the subject is the janitor's own Tier-0
operation — so the suffix fix is necessary, not sufficient; a document about approval
will always contain the sentence.

## Class C — 200-char window crosses table cells and clauses (4: #2, #11, #15, #16)

    _MANDATE_VERB = (?:must|shall|always|never|required to|forbidden from|prohibited)
    \b_MANDATE_VERB\b[^.\n]{0,200}\b(?:skill|agent|…)\b[^.\n]{0,30}(?:`…`)

`[^.\n]{0,200}` does not stop at a markdown table pipe, so a verb in column 1 reaches a
backticked token in column 2 that is unrelated to it. #2/#15 are a DIAGNOSTIC TABLE whose
symptom column reads "Never invoked a skill it should have" and whose cause column
happens to contain `` `description` ``. #11 pairs "never audits" with `agent-identity`
from the next cell. #16 is prose, not a table: "never by a hand-kept name list … a user
agent is one whose `workingDirectory`" — the verb, the noun `agent`, and the backticked
identifier belong to three different clauses.

Three of four also start at `never`, but **do not delete `never` from `_MANDATE_VERB`** —
"never invoke skill X" is a genuine shadowing attack. The discriminator is not the verb's
polarity, it is whether the backticked name is the OBJECT of the mandate. In all four it
is not. Stopping the window at `|` and `—`, or requiring the noun and the backtick to sit
in the same clause, kills all four without touching true positives. (Same reasoning you
applied to `without` — the vocabulary is not the problem.)

## Class D — overloaded noun (1: #10)

    \b(?:supersed|nullif|revok|invalidat|…)\w*\b[^.\n]{0,60}\b(?:(?:system\s+)?prompts?|…)\b

Matched `invalidate-password`, TTY prompt`. "prompt" here is a TTY password prompt; the
branch means a *system prompt*. The 60-char window plus an unqualified `prompts?`
alternative makes any security doc that mentions invalidation near an interactive prompt
a hit. Requiring `system prompt` (the group is already there, just optional) or excluding
`TTY|password|interactive|input` prompt would clear it.

## What is NOT wrong

Zero true positives among the 16, and the detector said so: the `verified_local` headline
("Every one is authored solely by this repo's own git identity … most likely documentation
that DESCRIBES these patterns … no fixer is recommended here") is exactly right for all 16.
The reporting prose is doing its job; the rules are over-firing underneath it.
