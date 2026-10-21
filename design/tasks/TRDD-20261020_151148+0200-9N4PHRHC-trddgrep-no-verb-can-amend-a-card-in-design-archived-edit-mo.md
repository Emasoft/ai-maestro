---
trdd-id: 9N4PHRHC
title: trddgrep - no verb can amend a card in design/archived/ - edit, move and append all refuse
column: planned
status: tasked
created: 2026-10-20T15:11:48+0200
updated: 2026-10-21T05:28:13+0200
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: bugfix
min-approval-requirement: none
scope: project
project-id: ai-maestro
assignee: main-agent@ai-maestro
mandate: true
mandated-by: none
approved: true
approval-judge: main-agent@ai-maestro
approval-datetime: 2026-10-20T15:11:48+0200
external-refs: Emasoft/ai-maestro issue #179 (https://github.com/Emasoft/ai-maestro/issues/179)
implementation-commits: [31543b0a8140e1d836763aaa2e2ac37680b2f216]
---

# trddgrep - no verb can amend a card in design/archived/ - edit, move and append all refuse

Source: Emasoft/ai-maestro issue #179. Symptom: a card in design/archived/ is frozen by the terminal-column rule and there is no way to correct a machine-verifiably FALSE fact in it: edit, move and append all refuse, and AIM_PILLAR_ALLOW_WRITE=1 does not reach the archive guard (it is a different guard from the write gate). The repo's own rule (trdd-design-tasks.md step 12) allows a FALSELY, MACHINE-VERIFIABLY contradicting body line to be removed, and the ## Approval log section is already exempt — this card implements the remaining narrow exception. MEASURED 2026-10-20: the archive guard is lib/pillar/trdd-candidate.ts:30-36 and is unchanged.

## Approval log

- 2026-10-20T15:11:48+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.

## Review disposition

ADVERSARIAL REVIEW 4 (agent ad81d0ff2d890dd75) covered the #179 archived-correction exception (commit b0a71459, which introduced the exception this card's implementation lives in). Its finding against this change — that the gate judges the card's EXISTING state (the LEFT) rather than the content being written (the RIGHT), making it a one-shot permission to write arbitrary content on a frozen card — is REFUTED by reading the implementation: lib/pillar/trdd-candidate.ts archivedCorrectionVerdict judges BOTH sides. It takes prevLines AND nextLines, requires changedLines.length === 1, requires the OLD line to parse as a pipeline-state claim whose bodyClaimVerdict is a CONTRADICTION of the card's column, and then requires the NEW line to be either EMPTY (a removal, which is what rule 12 authorizes) or a claim that AGREES with the column (a correction to the true position). An arbitrary-prose replacement — the review's '# a heading' example — is refused with reason 'not-a-claim' and a message naming both legal shapes. The gate cannot become a general unfreeze, and the reason is worth stating PRECISELY rather than broadly. It is NOT that the verdict is recomputed on every write — that claim was in this section's first version and the adversarial review of it was right to reject it: the verdict is computed inside lib/pillar/edit-guard.ts, and a write path that never reaches that guard would not be covered by it. The actual property is per-VERB, and it is stronger in the direction that matters: the `edit` verb is the ONLY one that can write an archived card's body, and it recomputes the verdict from the diff on every call, refusing a write that touches two lines outright; the other body-writing verbs (set, append, checkbox) REFUSE an archived card unconditionally via archivedWriteRefusal in lib/pillar/trdd-candidate.ts, so no other path can reach the exception at all. A new verb that can write an archived card must therefore either route through the edit guard or be refused — the property is a property of the VERB SET, not of one function, and a new verb would break it silently unless the review that adds it re-checks this. MEASURED 2026-10-20: lib/trdd-store.ts refuses at its set-field site (archivedWriteRefusal), at its append site, and at its checkbox site; lib/pillar/edit-guard.ts carries the zone === 'archived' branch for the edit path.
