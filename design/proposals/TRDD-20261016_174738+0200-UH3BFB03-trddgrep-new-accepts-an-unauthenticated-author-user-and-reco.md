---
trdd-id: UH3BFB03
title: trddgrep new accepts an unauthenticated --author user and records the human as mandate issuer
column: proposal
status: proposed
created: 2026-10-16T17:47:38+0200
updated: 2026-10-16T17:52:34+0200
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: security
min-approval-requirement: user
scope: project
project-id: ai-maestro
assignee: main-agent@ai-maestro
approved: false
---

# trddgrep new accepts an unauthenticated --author user and records the human as mandate issuer

## Problem
lib/trdd-identity.ts resolveCliIdentity accepts an explicit --author (and --approver) value with no authentication whenever AID_AUTH is unset: the value only has to parse as an identity form. The human owner's identity form `user` parses, so any agent session can run `trddgrep new --author user` and the card records created-by, current-owner, assignee and approval-judge as `user` and its Approval log as "MANDATE issued by user" — a mandate attributed to the human owner that the human never issued. Under the governance overlay a hand-typed or misattributed approval is a forged one; here the tool writes it.
## Evidence
On 2026-10-16 a worker minting a card for TRDD-6AJ337ZA produced exactly this attribution (card T02X4CIB). It was never committed and is preserved in .trashcan/20261016_174300+0200/. The original worker's actual command was not captured. A later re-minting worker inferred an omitted --author, but resolveCliIdentity makes that impossible on this machine (registry present, no AID_AUTH: an omitted --author refuses), so two mechanisms remain, trigger UNCONFIRMED: (1) `trddgrep new --author user` passed explicitly; (2) the card was created through the server API or aimaestro-trdd.sh create, whose author is `<name>#<uuid>` or `user` (scripts/trddgrep.mjs comment near the createTrdd call) — i.e. the API treating an unidentified caller as the owner, arguably the worse defect. createTrdd writes the same approval-log line on both paths, so the file cannot tell them apart. Counter-example: TRDD-4PDRRODA, minted the same day with --author main-agent@ai-maestro.
## Proposed fix (needs a decision)
First reproduce both mechanisms in Evidence (prerequisite). Then refuse an unauthenticated `user` attribution on the path the reproduction confirms (the CLI resolveCliIdentity and/or the createTrdd API path) unless the caller is the human: e.g. require an interactive TTY / an explicit human-only flag (the PRRD tools use --user for this), or a verified AID that resolves to the human. Decide whether the same applies to the main-agent form. This changes who may record whom, so it is a governance decision, not an agent-autonomous fix.
## Verification
Unit tests on resolveCliIdentity: explicit `user` from a non-interactive caller is refused with a named reason; the sanctioned human path still works; main-agent/default paths unchanged. Neuter run recorded.
Reproduce each candidate before fixing: `trddgrep new --author user` from a non-interactive worker, and an API / aimaestro-trdd.sh create with no AID; record which one writes `user`.
## Notes
Related: ai-maestro#168 (identity resolution). Scope: trddgrep new/move/approve paths that call resolveCliIdentity.
## Acceptance
- [ ] owner decision on who may record `user` recorded
- [ ] the confirmed path(s) — CLI resolveCliIdentity and/or the createTrdd API — refuse an unauthenticated `user` attribution per that decision
- [ ] tests and neuter run recorded
- [ ] corpus audit: list every card whose created-by or approval-judge is `user` and check each against git authorship and session history (cards the owner genuinely authored legitimately carry `user`; this is a list to check, not a list of forgeries)

## Approval log
