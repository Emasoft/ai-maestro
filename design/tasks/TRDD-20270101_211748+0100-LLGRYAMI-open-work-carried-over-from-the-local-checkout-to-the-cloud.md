---
trdd-id: LLGRYAMI
title: Open work carried over from the local checkout to the cloud
column: todo
status: tasked
created: 2027-01-01T21:17:48+0100
updated: 2027-01-02T01:45:51+0100
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: infra
min-approval-requirement: none
scope: project
project-id: ai-maestro
assignee: main-agent@ai-maestro
mandate: true
mandated-by: none
approved: true
approval-judge: main-agent@ai-maestro
approval-datetime: 2027-01-01T21:17:48+0100
---

# Open work carried over from the local checkout to the cloud

## Problem

The local checkout was deleted in January 2027, when the project moved to the cloud. This card lists what was still open, and where the material that lived outside git went.

## Where things are

- `governance-rules` on the fork holds all tracked work.
- The private repository `Emasoft/ai-maestro-archive` is the place for what is not public: local task cards and memory notes, reports that some cards cite by the same path, patches of old local branches and stashes, some helper scripts (the ones the code scanner refused were left out) and the original artwork. Its README lists the folders. Two old branches with unmerged work are on the fork: w4mtw35a-identity-seal (TRDD-W4MTW35A) and f1sl03ck-portfolio-flip (TRDD-F1SL03CK). Chat history, logs and builds were discarded. On 2027-01-02 this repository was still empty: the files were in /tmp/aim-sel-private on the old Mac (commit 124646f59797a9f2aa5d9706985dbdaaee9bec33, 1,594 files) and the owner had to upload them. If the repository is empty, they were not saved.
- The notes and reports that open cards, specs or code refer to are tracked in their own `*_dev` folders.

## Open work

1. Full test run of 2027-01-01 at 031e7e846: 62 tests failed in 20 files and 8,356 passed, plus one file in tests/services that timed out in its setup hook. No earlier run was compared, so it is not known which failures are new. Most are in the trddgrep and pillar CLI tests (trddgrep-archive-verb, trddgrep-new-and-move, pillar-cli-e2e, pillar-design-root). Several jobs ran on the machine at the same time, so some may be timeouts.
2. TRDD-2PFVKO7P: item A7 is fixed in 05af74b14 but was not built or deployed. The reader in getConversationMessages has no test of its own. Item A1 is filed as ai-maestro-janitor#473, ai-maestro-assistant-manager-agent#42 and ai-maestro-integrator-agent#29. The other items of TRDD-LJL6YUZ4 wait for the user.
3. The pre-commit hook in .githooks runs only the address check. The owner should decide whether it also runs the janitor secret shield.
4. First start on the cloud machine. (a) Allow npm install scripts: with `ignore-scripts=true` node-pty and better-sqlite3 have no compiled file and the server stops at `Cannot find module ../build/Release/pty.node`. (b) Start in the normal mode once, because headless mode has no setup routes (they answer 404). (c) The dashboard asks for a code; on a server read it from `~/.aimaestro/setup-code.txt` (valid 5 minutes). (d) Only localhost and Tailscale addresses are accepted. Tested on 2027-01-02 on macOS at the code of aeee75a3e, with an empty home and no Claude CLI: `~/.aimaestro` and `~/agents` were created, and the dashboard, first password, login and empty agent, session and team lists answered 200. That test used compiled node-pty and better-sqlite3 files copied from another install, and it was not run on Linux.
5. The startup fix aeee75a3e (server.mjs and lib/startup-marketplaces.mjs) was pushed without a new run of the full test suite. Item 1 describes an earlier commit.

## Acceptance

- [ ] The full suite runs in the cloud checkout and each failure is fixed or explained.
- [ ] 05af74b14 is built and deployed, and the conversation reader has a test with the 2.1.358 menu.
- [ ] The owner has decided about the secret shield in the pre-commit hook.

## Approval log

- 2027-01-01T21:17:48+0100 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
