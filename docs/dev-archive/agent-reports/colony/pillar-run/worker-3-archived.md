# worker-3 — the 10 archived-corpus findings (freeze-aware)

All 10 cards are terminal (`design/archived/`), therefore frozen (rule 12). Result: 0 body/frontmatter
content edits, 10 append-only `## Approval log` audit lines (exempt), 0 freeze violations.
`trddgrep validate` ERROR count: 1 → 1 (unchanged, expected — see 7123D51A below).

## MANDATE-UNKNOWN-AUTHORITY (6 cards)

All six carry `mandated-by: ai-maestro`, `min-approval-requirement: none`. Each card's own
`## Approval log` (pre-existing) already reads "Tier-0 self-mandate … Authored directly as
`planned`" or "MANDATE issued by ai-maestro (min-approval-requirement: none) … Self-mandate".
The overlay rule's own grammar spells this `mandated-by: self` ("'self' at `none`" —
aimaestro-trdd-approval.md). So the intended rung is unambiguous: it is `self`, not an unknown
authority — an authoring-convention gap (agent session name used instead of the literal `self`),
not a forged approval.

**Not corrected.** `mandated-by:` is frontmatter, not the narrow body exception (which covers
only a body line that falsely and machine-verifiably contradicts the terminal column); rule 12
freezes everything on a terminal card except `updated:`. Fixing the class belongs to the
validator (recognize `self` OR any agent-session-name at `min-approval-requirement: none`),
which is worker-1's unit, not a per-card frontmatter edit.

| id | file | evidence |
|---|---|---|
| JAU1ES1C | session-resurrection-hardening | "Tier-0 self-mandate … Authored directly as `planned`" |
| Y916N7WL | agentlenspro-status-metadata-consumption | same pattern |
| P7RPOR5O | server-liveness-capability-probe-file | "Tier-0 self-mandate … Authored as `dev`" |
| 4P1M8I18 | restart-self-frozen-cli-verb | "MANDATE issued by ai-maestro … Self-mandate" |
| OPNDCKVA | headless-stop-parity-unify | "MANDATE issued by ai-maestro … Self-mandate" |
| LY442MKH | kanban-gate-74-tripwire-enumlock | "MANDATE issued by ai-maestro … Self-mandate" |

Each got one appended `## Approval log` line recording the diagnosis for whoever widens the
validator's ladder.

## BODY-STATE-CLAIM — WARN (3 cards)

All three flagged body lines restate the pipeline position (3P-TRDD-10) — duplication, not
contradiction. Checked each against `column:` and, where cited, against git:

| id | file | column | body claim | verdict |
|---|---|---|---|---|
| 70A521D9 | remove-rag-memory | `completed` | "DONE — Phases 0-8 landed…" (3 shas cited) | consistent; 2/3 shas resolve (`e2b1e229`, `087be7a2` OK; `091c2f0cd` not in this history — a citation slip, not a state contradiction) |
| EAC02238 | ledger-per-op-audit | `complete` | "Completed — shipped under follow-up work…" | consistent |
| EF0C6C0A | r21-aio-compliance-audit | `completed` | "Done — all 10 audit items migrated…" | consistent |

None qualifies for the narrow falsely-contradicts exemption (the claims are TRUE, not false), so
none was edited beyond an appended audit line. EAC02238 had no `## Approval log` section at all —
added one carrying the audit line.

## BODY-STATE-CLAIM — ERROR (1 card, the corpus's only ERROR)

**7123D51A** (subconscious-self-change-tracker, `column: completed`). Body: "Implemented
2026-04-20 (core tracker + scanner extension + 5 unit tests shipped in task #250)."

Verified TRUE by two independent checks:
- `git log --follow -- <file>` shows `11516df4 feat(subconscious): config-change tracker
  (TRDD-7123d51a, #250)`.
- `grep -rn startConfigChangeTracker lib/agent.ts` — the function and `configTrackerInterval`
  are live in the codebase today.

So the ERROR is a validator false-positive under the freeze constraint: the body genuinely
restates (does not contradict) the terminal column. Not edited (not false); appended an audit
line with both pieces of evidence, plus a note that this v1 card carries no
`implementation-commits:` field (a separate META-MISSING-class gap, out of this unit's scope).
The ERROR count is therefore correctly unchanged at 1 — fixing the validator's WARN-vs-ERROR
severity for a *verified-true* restatement (vs a genuinely false one) is worker-1's territory.

## Freeze-violation check

`git diff design/archived/` shows zero `column:`/`status:`/checkbox lines changed across all 10
files — every diff is an appended `## Approval log` line (or, for EAC02238, a new
`## Approval log` section). 0 freeze violations.
