# Remediation classification — ai-maestro-autonomous-agent & visual-comunicator (Phase-1 self-audit, TRDD-BRRJK57P)

Method: read each audit report's own `## Confirmed`/`## CONFIRMED defects` section (not a
grep on "CONFIRMED" — that needle returned false negatives on visual-comunicator, whose
reports use a `## Confirmed` markdown heading rather than the word in running prose; the
positive control that caught this was checking `grep -n '^#'` per file until a heading
scheme was found that actually appears). Population: `reports/plugin-self-audit/*.md`
(excludes `DELEGATION.md`, a ledger not a report). Cards checked: everything under
`design/{tasks,proposals,archived,refused}` with a `TRDD-20260816` .. `TRDD-20260821`
filename timestamp; judged audit-derived by CONTENT match against a confirmed finding, not
by date alone (per the no-inference-from-date-alone constraint), then separately checked
for an explicit citation string.

## Repo 1 — ai-maestro-autonomous-agent

9 audit reports (8 real reports + `DELEGATION.md` ledger, excluded from the 9-file
population as instructed — actually 8 dated reports). One coordinator report
(`20260816_173755+0200-audit.md`) aggregates all pass-1/pass-2 axis reports and states the
final count explicitly: **14 candidates → 4 distinct CONFIRMED defects** (D2, D3, D4,
D5-wiring-half) after D1 was investigated and WITHDRAWN (refuted by the coordinator itself,
with the false-negative mechanism documented in the report). D5's "safety" half was
separately REFUTED (installed hook is stricter, not weaker).

Design cards since 2026-08-16: 3 cards, all created at the same timestamp
`2026-08-18T19:52:44+0200`, all `column: completed`, all archived:

| Card | Covers | `external-refs:` |
|---|---|---|
| J48IO8F3 | D2 + D3 (dead `do_bump()`, false PRRD attribution) | `[phase-1 audit D2+D3, ai-maestro TRDD-BRRJK57P]` |
| D6P88CM1 | D5 (doc claims wrong hook is live gate) | `[phase-1 audit D5]` |
| 9SIVDRLO | D4 (CPV pin prose drift) | `[phase-1 audit D4, ai-maestro TRDD-88LDC7E0 fleet context]` |

All 4 confirmed defects are covered by exactly these 3 cards, and each card cites its
audit finding in `external-refs:` (as `phase-1 audit D#`, not the literal strings
`plugin-self-audit`/`BRRJK57P` — which is why the initial "1 citing card" grep undercounted:
2 of the 3 cards carry no `BRRJK57P` substring at all, only the `phase-1 audit D#` phrasing).
No open/uncited confirmed defect remains in `design/tasks` or `design/proposals`.

**Verdict: neither (a) nor (b) as stated — full remediation, cited under different wording
than the search term assumed.** If forced onto the two-option scale: closest to the
opposite of (b) (cards exist AND cite the finding); "(a) few findings" is false (there were
4, not few).

## Repo 2 — visual-comunicator

6 audit reports. No coordinator/aggregate report — each axis file carries its own
`## Confirmed` / `## Refuted` / `## Uncertain` sections. Two axis files (axis1b, axis1c)
literally state `(none)` / `(none — every hypothesis raised was refuted on pass 2)` under
Confirmed. Confirmed findings, counted per-file, EXCLUDING two axis2 items (F5, F6)
that the report itself labels "informational (compliance/correctness confirmation), not a
new defect", included in this file's own confirmed list for structural reasons but not
actionable:

| Report | Confirmed defects (actionable) |
|---|---|
| axis3-scripts-and-api-contract | F1 — `amvcp-overlay.js` never invoked by any skill |
| axis1a (skills 0-26) | F1 — SKILL.md tells reader to edit a removed field |
| axis2-governance | F1, F2, F3, F4 — 4 stale/miscolumned TRDDs |
| axis4-bugs-and-conflicts | F1, F2 — G1 gate fails open on network failure; hex8 fallback drift |
| axis1b (skills 27-52) | 0 |
| axis1c (skills 53-78) | 0 |
| **total actionable** | **8** |

Design cards since 2026-08-16: `YY5ISKCJ` (created 2026-08-16T20:10:09, `column: published`)
matches axis4-F1 by content (title: "Gate G1 fails open on network failure") — created
10 minutes after the axis4 report (19:57:57) landed, consistent with being derived from it,
but its frontmatter carries no `external-refs:`/citation back to the audit report or
`BRRJK57P` at all. `LSHTWMTU` (created 2026-08-16T16:20:38) PRE-DATES the first audit report
(17:04:33) by ~44 minutes — it cannot be audit-derived and is pre-existing unrelated work.
`JEFLY6H4` (2026-08-20, `current-owner: janitor`, a GitHub-config ticket) is unrelated fleet
tooling, not audit remediation. Targeted greps for the other 6 confirmed findings
(`amvcp-overlay`, `_trdd_hex8`/`_derive_hex8`, the axis2 stale-TRDD language) found ZERO
matches anywhere in `design/`.

**Verdict: (b)-adjacent but more precisely a third case — remediation is mostly ABSENT, not
merely uncited.** 1 of 8 confirmed defects (axis4-F1) has a plausible remediation card, and
even that card does not cite the audit. The remaining 7 (axis3-F1, axis1a-F1, axis2-F1..F4,
axis4-F2) have no design card anywhere in `design/{tasks,proposals,archived,refused}`.

## Not verified

- Whether any remediation happened OUTSIDE the TRDD system (a direct commit with no card) —
  not checked; out of scope for a `design/` card sweep. `implementation-commits: [807fbbc,
  c1571ee]` on YY5ISKCJ was read but the commits themselves were not inspected for content.
- Whether visual-comunicator's 7 uncited defects were consciously deferred (e.g. via
  `review-after:`) — no such field was found on any card matching their content, but a card
  addressing them under materially different, unsearched wording cannot be ruled out with
  certainty; the targeted greps above are the control for that risk, not a proof of absence.
