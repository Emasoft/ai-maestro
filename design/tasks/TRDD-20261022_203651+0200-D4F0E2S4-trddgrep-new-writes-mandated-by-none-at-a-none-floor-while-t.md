---
trdd-id: D4F0E2S4
title: trddgrep new writes mandated-by none at a none floor while the overlay rule names self
column: backburner
status: tasked
created: 2026-10-22T20:36:51+0200
updated: 2026-10-22T22:40:14+0200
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
approval-datetime: 2026-10-22T20:36:51+0200
---

# trddgrep new writes mandated-by none at a none floor while the overlay rule names self

## Problem

- lib/trdd-create.ts:360 writes the line mandated-by with the raw value of opts.authorAuthority. A mandate at the none floor therefore gets the literal word none. On 2026-10-22 trddgrep new produced card TRDD-9ND9EDCP with min-approval-requirement none and mandated-by none.
- The overlay rule rules/aimaestro/aimaestro-trdd-approval.md line 280 defines mandated-by as the TITLE whose authority pre-approves it, with self at the none floor.
- The evaluators accept both spellings and treat self as none (rank 0): lib/trdd-doctor.ts:1449 (AUTHORITY_RANK of by, mapping self to none), lib/trdd-edit-guard.ts:296-300, lib/trdd-watchdog.ts:312,338,375. Both reduce to rank 0, so no MANDATE-FORGED or MANDATE-UNKNOWN-AUTHORITY finding fires on either (doctor lines 1452-1467). The doctor comment at trdd-doctor.ts:1507 says self is not a legal FLOOR value, only a mandated-by synonym.
- trddgrep set refuses to write mandated-by (approval fields are tool-owned), which is correct.
- Census, command: for v in none self; do grep -lE "^mandated-by: $v[[:space:]]*$" design/<zone>/*.md | wc -l; done. Results on 2026-10-22: tasks plus proposals have 103 none and 19 self, not counting this card (this card carries none, so 104 with it). archived has 51 none and 149 self.
- No change in lib/trdd-create.ts: git log -G mandated-by -- lib/trdd-create.ts shows one commit, 744cc3315 (2026-08-20, server-side minting), and since then that file has written the raw authority value. git log -S 'mandated-by: self' over lib, scripts, app and services finds one commit, 80898e1e3 (2026-08-15, the D4 watchdog), whose code reads mandated-by and whose only writes of self are test-fixture cards (measured with git show 80898e1e3). That search sees only the literal string, not a template that assembles it, and it did not cover components/, hooks/ or other repositories (ai-maestro-plugin's prrd-trdd scripts, amama_proposal_approvals.py, the role-plugin skills), so a writer of self outside that scope is not ruled out. Inferred, not measured: the archived self cards were written by hand or by a retired writer. Archived cards are frozen (rule 12), so whichever spelling loses stays on them.

## Question

1. Which spelling is canonical at the none floor: none (what the tool writes) or self (what the overlay prose names)?
2. Is the fix in lib/trdd-create.ts (emit self when the authority is none) or in the overlay prose (document none as legal)?
3. Does the invariant check accept both? Per the reads above yes (self maps to none before the rank lookup); confirm with a test on both spellings.
4. Do the two words mean different things? self says the sender is the receiver; none names a rank. If mandated-by names the author's title, none is coherent and only the rule prose is wrong.

## Acceptance

- [ ] Canonical spelling decided, with the deciding source cited.
- [ ] Tool or prose fixed to match.
- [ ] Invariant check tested on both spellings, with a recorded neuter run. grep -rn "'self' ? 'none'" lib finds five sites (measured 2026-10-22). Two are load-bearing: lib/trdd-doctor.ts, the rankBy read feeding MANDATE-UNKNOWN-AUTHORITY and MANDATE-FORGED, and lib/trdd-edit-guard.ts, validateTrddFieldEdits, the mandate-authority block (spelled byRaw === 'self' ? 'none' : byRaw). Both run only when mandate is true, so every self and none fixture sets mandate: true. At each, removing the ternary leaves rankBy undefined for self: the doctor's self test turns red because MANDATE-UNKNOWN-AUTHORITY fires, the edit-guard's self test turns red because the edit is refused as an unknown authority, and each none test stays green. The other three are the rankBy reads in lib/trdd-watchdog.ts, watchdogSweep: one gated on mandate: true, one feeding MANDATE-BELOW-OBJECTIVE-FLOOR or MANDATE-BELOW-SUSPECT-FLOOR, one feeding MANDATE-FORGED. Each is followed by ?? 0, and AUTHORITY_RANK.none is 0 (lib/trdd-vocabulary.ts), so removing the ternary alone changes nothing. For those, neuter the ternary and the ?? 0 together: rankBy becomes undefined, every comparison against it is false, so the self tests in tests/unit/trdd-watchdog.test.ts that expect MANDATE-BELOW-OBJECTIVE-FLOOR or MANDATE-FORGED must turn red because that finding disappears; record which test reddens at which site. A site no self test reaches is recorded as redundant with ?? 0. A site no existing test reaches gets a test seam first.
- [ ] Decide what happens to active cards with the non-canonical spelling (migrate them on next touch, or leave them), and state that archived cards stay as written because they are frozen.

## Approval log

- 2026-10-22T20:36:51+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
