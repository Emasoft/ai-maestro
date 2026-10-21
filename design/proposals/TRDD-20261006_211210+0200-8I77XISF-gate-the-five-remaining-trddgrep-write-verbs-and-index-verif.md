---
trdd-id: 8I77XISF
title: Gate the five remaining trddgrep write verbs and index-verify repair outside the checkout
column: proposal
status: proposed
created: 2026-10-06T21:12:10+0200
updated: 2026-10-21T05:04:50+0200
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: security
min-approval-requirement: manager
scope: project
project-id: ai-maestro
approved: false
implementation-commits: [b39ae4f94864fa9b9f98a352d9c9d3c0585e2ade, 2b4dcd01536c3da3e3a1c58e043a7e906e6fdb1e]
---

# Gate the five remaining trddgrep write verbs and index-verify repair outside the checkout

## Problem
Issue 169 is the residue of issue 161. The write gate in lib/pillar/write-gate.ts (commits 66b6bbbe9 and 6f6812102) now covers prrdgrep add and edit, but trddgrep new, set, append, check-box and move, plus index-verify --repair, still run ungated from outside the checkout. That is exactly the scenario the gate exists for: an agent in an unrelated project mutating a corpus it wandered into. set writes an arbitrary frontmatter field and move relocates a card between lifecycle folders, both higher impact than the gated edit, which carries --expect.
## Current open ask (no comments on the issue, so the original ask stands)
Owner policy call, option (a) or (b). (a) Extend WRITE_VERBS in lib/pillar/write-gate.ts to every mutation verb on all three tools, update the refusal message and tests/unit/pillar-write-gate.test.ts. If (a), resolve the inside check via git rev-parse --show-toplevel and --git-common-dir in the same change, or the gate revokes write verbs for linked git worktrees, which this repo actively uses (the current inside check is a cwd-prefix heuristic). (b) Keep the current scope and document a stated reason per ungated verb.
## Evidence
Audit docs_dev/issue-coverage-audit-20261006.md row 169: verdict NONE, no card mentions it, 0 comments, open ask unresolved. The gate module's own comment records the deferral and the refusal message names the ungated set, but disclosure is not tracking.
## Acceptance
- [ ] Owner picks (a) or (b) and the choice is recorded in this card
- [ ] If (a): all write verbs gated, worktree-safe inside check, tests pin each verb with a neuter run
- [ ] If (b): a stated reason per ungated verb is documented next to the gate
external-refs: Emasoft/ai-maestro issue #169 (https://github.com/Emasoft/ai-maestro/issues/169)

## Approval log
2026-10-20T15:20:00+0200 — THE PRIORITY DIRECTIVE WAS NOT TREATED AS AN APPROVAL, AND THAT IS A DELIBERATE RULING, NOT AN OMISSION. The USER's directive of 2026-10-20 - 'fixing the bugs of trddgrep (and the other 3 tools) must have maximum priority, since you use them to do everything' - is a statement about ORDERING. It was tempting to read it as a manager-floor approval, because the USER is the top rung of the ladder and the tool would have minted a host-signed approval-token. That would have been WRONG on two counts. First, the USER never read this card: it is a proposal written 2026-10-06, still approved: false, describing a design the USER has not been shown - approving a proposal the approver has not read is an unexamined ratification, not a decision. Second, this card was DEMOTED to min-approval-requirement: manager BY AN ADVERSARIAL REVIEW that found its self-issued mandate was at the wrong floor, and its own body records the correction path as 'the owner rules'. Approving it minutes later from the same session that wrote it, on a paraphrase, re-creates the exact condition that review rejected - and with a valid token attached, which makes it HARDER to spot, not easier. The distinction the ladder draws is about WHO MAY DECIDE, not about what counts as a decision: the USER's authority would satisfy the manager floor AFTER the USER reads this card, not before. The tool agrees on the mechanics and refused the unmandate: 'moving a card BACK to column proposal is not a supported transition - a card that left proposals/ was approved, and un-approving it is a governance decision, not a move'. SO: this card STAYS in design/proposals/ with approved: false, awaiting the owner's ruling, and the USER's directive is recorded HERE as the priority it is. No approval-token was minted and no approval-judge was written. The defect this guards against is the review's own: the tool writes a token-backed record of a USER decision that was never made, and no automated check reads the rationale - so the paraphrase becomes the durable record and the next reader sees a USER-approved card. MEASURED, THE DEFECT IS STILL REAL (this is the finding the priority directive points at): 5 of 7 trddgrep write verbs (new, set, append, check-box, move) plus index-verify --repair mutate the corpus with NO refusal outside the checkout - measured from a cwd outside the ai-maestro checkout, while fix and edit were refused. WRITE_VERBS is still ['fix','edit'] for trddgrep. THE BAR FOR ACCEPTANCE, AND THE INVITATION TO RE-PROPOSE: the bar is that the OWNER READS THIS CARD AND RULES ON IT - and the specific question the owner must answer for this card is whether the write gate's scope should be 'the checkout the running tool ships in' (re-keyed to the plugin root) or something a consuming plugin's own corpus can satisfy, because the gate's refusal message is agent-facing rule text that becomes false in every other plugin's context. THE INVITATION: this card stays in design/proposals/, open and re-proposable; a different shape of the fix is welcome and a narrower one is welcome. WORK CONTINUES AS DIAGNOSIS, AND THE TRUTHFUL FORM OF THAT IS: the fix work runs in parallel and its CODE IS PRODUCED IN THE WORKING TREE - the earlier phrasing of this entry asserted a gate the tree does not have, and a reader's conclusion would have disagreed with git status. What is true is narrower: the produced code sits UNCOMMITTED in the working tree, with the diff visible to any reader of git status, and the main agent — the only committer in this session — has not committed under this card. There is NO MECHANISM in this repo that prevents such a commit: this is a COMMITMENT by the main agent, not an enforced gate, and it is recorded as such so no reader mistakes it for a control. If the owner rules NO, the produced code is abandoned, not shipped.
