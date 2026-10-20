---
trdd-id: ZICJWV6P
title: A PRRD frontmatter field is unreachable when the corpus has no records
column: planned
status: tasked
created: 2026-10-20T09:19:00+0200
updated: 2026-10-20T09:19:25+0200
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: feature
min-approval-requirement: manager
scope: project
project-id: ai-maestro
assignee: main-agent@ai-maestro
mandate: true
mandated-by: manager
approved: true
approval-judge: main-agent@ai-maestro
approval-datetime: 2026-10-20T09:19:00+0200
external-refs: Emasoft/ai-maestro issue #178 (https://github.com/Emasoft/ai-maestro/issues/178)
relevant-rules: [12.1]
---

# A PRRD frontmatter field is unreachable when the corpus has no records

Source: Emasoft/ai-maestro issue #178 (filed from emasoft-complete-ios-app-authoring). PROBLEM: a PRRD's frontmatter cannot be edited through the sanctioned tools, and hand edits are forbidden, so a wrong field in a bootstrap PRRD can never be corrected. MEASURED (2026-10-20, this repo, scratch corpus /tmp/prrd178 with a bootstrap-shaped PRRD): prrdgrep --design-dir <d> exits 1 with 'no PRRD records' — an empty corpus has no records, and the frontmatter is not a record, so there is nothing to pass as <id>; prrdgrep edit --design-dir <d> --at-line 4 --expect 'project: unnamed-project' --replace 'project: my-app' exits 2 with 'edit needs an id'; prrdgrep edit --design-dir <d> G1.1 --at-line 4 --expect ... --replace ... exits 1 with 'no PRRD record G1.1' when the corpus is empty. The SAME command on the same corpus WITH one placeholder rule SUCCEEDS: 'edited PRRD.md', the frontmatter line changed, and the record's own line was untouched. So --at-line CAN address frontmatter — but only by naming an existing record id, and the bootstrap PRRD has zero records, so its frontmatter is UNREACHABLE. ASKED FOR (the issue's own three options): (a) a gated verb that sets a PRRD frontmatter field (e.g. prrdgrep set-meta project <name>), under the document lock, with the same staleness guard as edit; or (b) prrdgrep edit accepting the frontmatter as an addressable target (e.g. edit --frontmatter --at-line N --expect X --replace Y); and (c) the bootstrap taking the project name from the repository (git root folder name or the plugin manifest) instead of writing 'unnamed-project'. The bootstrap writer is ai-maestro-plugin scripts/prrd-trdd/prrd_lib.py:551 (_render_prrd_default: 'project': doc.frontmatter.get('project', 'unnamed-project')), reached by get-prrd.py --init (cmd_init -> _render_prrd_default). ACCEPTANCE: (1) a test that fails before the fix and passes after it, covering the empty-corpus case — a bootstrap PRRD's project field can be set to the real project name through a sanctioned tool, with no hand edit; (2) the positive control — the same edit on a corpus that HAS records still works and still writes only the addressed line; (3) the negative control — a wrong --expect still refuses and leaves the file byte-identical; (4) the bootstrap writes the real project name when the project root is known, and a test that proves it (measured, not asserted from a comment). WHY manager tier: a new write verb on a governance document is a governance-surface change (D3 floor: SILVER PRRD / governance file). This is a self-mandate at the manager floor, issued by the manager-tier authority; it needs no separate approval round-trip.

## Approval log

- 2026-10-20T09:19:00+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: manager). Pre-approved: issuer authority >= required approver. No approval request was sent.

## Acceptance

- [ ] a test that fails before the fix and passes after it: a bootstrap PRRD's project field can be set to the real project name through a sanctioned tool (no hand edit), on a corpus with ZERO records.
- [ ] POSITIVE CONTROL: the same edit on a corpus that HAS records still works and still writes only the addressed line (the record's own line is untouched).
- [ ] NEGATIVE CONTROL: a wrong --expect still refuses and leaves the file byte-identical.
- [ ] the bootstrap writes the REAL project name when the project root is known, and a test proves it by measuring the written file (not by asserting from a comment).
- [ ] the choice among the issue's three options is recorded in the STATE block with the reason (a new verb vs. an addressable frontmatter target vs. bootstrap-only) — the issue asked for ONE of the first two PLUS the bootstrap fix, and the card must say which was taken.
