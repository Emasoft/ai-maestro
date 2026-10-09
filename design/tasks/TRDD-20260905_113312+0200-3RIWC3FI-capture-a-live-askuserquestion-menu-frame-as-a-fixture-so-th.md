---
trdd-id: 3RIWC3FI
status: tasked
title: Capture a live AskUserQuestion menu frame as a fixture so the continuity matcher can be written from it
column: todo
created: 2026-09-05T11:33:12+0200
updated: 2026-10-09T06:11:53+0200
current-owner: emanuelesabetta
created-by: emanuelesabetta
task-type: artifact
min-approval-requirement: none
assignee: emanuelesabetta
mandate: true
mandated-by: none
approved: true
approval-judge: emanuelesabetta
approval-datetime: 2026-09-05T11:33:12+0200
---

# Capture a live AskUserQuestion menu frame as a fixture so the continuity matcher can be written from it

TRDD-U6AS2YWB (the AskUserQuestion continuity event) has all of its machinery landed (770880b1, d530ec7b, 80e927a6, e7fdf068) and its unit gaps closed on 2026-09-05, but its `ask-user-question` event MATCHER cannot be written: the card forbids guessing the TUI copy, and no live-captured AskUserQuestion frame exists anywhere in the repo or fixtures. This card is that capture — operator / scenario-runner territory, not a lean-worker unit: drive a real Claude Code session into an AskUserQuestion menu (a prompt that makes it call the AskUserQuestion tool), capture the rendered tmux pane with the same idiom `defaultContinuityDeps().captureFrame` uses (visible-only capturePane), and commit the frame as a fixture next to the existing continuity fixtures under tests/unit/. Then U6AS2YWB can write the matcher from the fixture and run its driven end-to-end box.

## Acceptance

- [ ] a rendered AskUserQuestion menu frame captured from a LIVE Claude Code session (not typed from memory) is committed as a fixture under tests/unit/ with its capture date and Claude Code version in a comment
- [ ] the capture shows both the menu body and the idle prompt line that follows dismissal, so the matcher and the cursor-ready poll can both be written from it
- [ ] U6AS2YWB's blocked-by is cleared by the coordinator when this card closes
2026-10-09T01:11:09+0200 — CAPTURE ATTEMPTED, BLOCKED ON USAGE: drove tmux session 'frank' (live CC 2.1.295, Opus 5.5) with an AskUserQuestion-triggering prompt via send-keys; the session's CC replied 'Your organization has disabled Claude subscription access' on every beat — it cannot call the tool. Monitor watching for the menu render fired a FALSE POSITIVE (the grep matched the injected prompt text itself, pgrep-self-match class); the full pane frame at /tmp/frank-frame.txt shows no menu. No live-capturable session exists while every rotator account is at its usage limit. The prompt stays queued in frank; the capture resumes on the next window. Boxes stay open.
2026-10-09T01:15:40+0200 — REVIEW CORRECTIONS (three findings paid): (1) ATTRIBUTION FIXED — the pane evidence says 'Your organization has disabled Claude subscription access', an org/account POLICY state, NOT the rotator's usage-limit alert; a usage window does not lift it. Resume condition corrected: capture only when a live session's CC can actually call tools — VERIFY the subscription block cleared, never assume a usage window suffices. (2) QUEUED PROMPT CONSEQUENCE — the prompt parked in frank's input line will render an OPEN AskUserQuestion menu when CC regains tool access, blocking frank until answered; the resume pass must capture the frame AND dismiss the menu (Esc or an option selection). (3) CORRECTED MONITOR PATTERN for the resume: match ONLY menu-specific shapes an injected plain-text prompt cannot contain (box-drawing borders ─│┌┐└┘, option rows like '❯ 1.' / '· 2.'), never generic words — the false positive's 'Question' alternative matched 'AskUserQuestion' inside the injected prompt itself (pgrep-self-match class).
2026-10-09T01:26:36+0200 — SUBMIT-STATE RESOLVED BY MEASUREMENT (review fork finding 1): the pane now shows the injected prompt STILL SITTING AT THE ❯ INPUT LINE, UNSUBMITTED — the subscription-error blocks above it are frank's own scheduled beats (1:06 AM, 1:21 AM), which pre-date the injection, so the earlier appends' 'the session's CC replied' attribution described an error that predates the prompt. The resume pass is therefore SIMPLER and now records a BRANCH: (a) if the prompt still sits unsubmitted at ❯ (current state, re-verify with one capture-pane): press Enter ONCE to submit it and trigger the capture — no re-send needed; (b) if already submitted: capture the frame AND dismiss the open menu (Esc or an option selection) per the 01:15 correction. Finding 3 closed: all 7 box-drawing/❯ characters in the 01:15 correction byte-verified present in the committed card (grep count 1 each). Finding 4 rationale recorded: the queued text was LEFT rather than cleared because clearing requires another send-keys into a pane whose identity/authority was never verified, and the text is visible state, not hidden. Finding 2's mechanism wording downgraded to inference-grade: 'the menu will render when tool access returns' has never been observed; the branch above does not depend on it.
2026-10-09T01:30:37+0200 — REVIEW FIXES PAID (five one-clause findings, second fork; no cycle reopen): (1) BRANCH (a) PRECONDITION — the Enter instruction is CONDITIONAL on the subscription block having first cleared: re-verify with capture-pane that 'subscription access disabled' is GONE before pressing Enter, else the prompt is consumed by a subscription error and the queued state is destroyed. (2) MECHANISM SCOPE — corrected to: branch SELECTION is mechanism-free (read the pane, pick a or b); both branches' capture steps still depend on the unobserved claim that tool access returning renders the menu. (3) IDENTITY CHECK — both branches carry the deferred registry/identity check for frank BEFORE any send-keys. (4) ❯ DECOMPOSITION corrected: 1 in the 01:15 pattern + 3 in the 01:26 append = 4 (the earlier provenance split was wrong; total was right). (5) 01:11-recharacterization softened: that append's 'replied on every beat' already carried the beat attribution; ambiguous at worst, not misattributed.
2026-10-09T06:11:48+0200 — QUEUED PROMPT RESOLVED: DESTROYED, NOT PENDING (re-verified before any send-keys, per the card's own precondition). Measurements: (1) frank's input line is EMPTY now ('❯ ' bare, capture-pane -e), (2) frank's CC transcript dd6fb1b3 contains ZERO non-heartbeat user messages on 2026-10-09 (17 heartbeat messages, nothing else — the color prompt never reached CC as input), (3) the pane shows CC RESTARTED at least twice after the prompt was typed (process relaunch lines, beats at 3:06/3:21 and 5:51/6:06 AM) — a CC restart clears the queued input line. So branch (a)'s 'press Enter once' instruction is VOID: there is nothing to submit. Branch (b)'s dismiss-a-menu step is likewise moot (no menu was ever rendered). The subscription block ('Your organization has disabled Claude subscription access') STILL stands on every scheduled beat — the resume precondition 'a live session whose CC can actually call tools' remains unmet and this card stays blocked on it. Next resume must RE-TYPE the prompt (a fresh send-keys), not press Enter on a ghost.

## Approval log

- 2026-09-05T11:33:12+0200 — MANDATE issued by emanuelesabetta (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-09-05T11:34:26+0200 — column → todo by manager. Operator/scenario-runner task carved out of U6AS2YWB: its matcher cannot be written without a live-captured frame. Authorization: USER /goal 2026-09-05.
