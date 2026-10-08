---
trdd-id: 3RIWC3FI
status: tasked
title: Capture a live AskUserQuestion menu frame as a fixture so the continuity matcher can be written from it
column: todo
created: 2026-09-05T11:33:12+0200
updated: 2026-10-09T01:15:41+0200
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

## Approval log

- 2026-09-05T11:33:12+0200 — MANDATE issued by emanuelesabetta (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-09-05T11:34:26+0200 — column → todo by manager. Operator/scenario-runner task carved out of U6AS2YWB: its matcher cannot be written without a live-captured frame. Authorization: USER /goal 2026-09-05.
