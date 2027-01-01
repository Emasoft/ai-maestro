# GH facts — read-only gathering

## 1. gh issue view 18 --repo Emasoft/AgentlensPro --json state,title,updatedAt,comments

Command:
```
gh issue view 18 --repo Emasoft/AgentlensPro --json state,title,updatedAt,comments
```
Raw output:
```json
{"comments":[],"state":"OPEN","title":"rust-core target/ debug builds are the host's dominant disk writer (+30.8 GB in 3 days) — add [profile.dev] limits?","updatedAt":"2026-08-25T15:31:45Z"}
```
- state: OPEN
- title: "rust-core target/ debug builds are the host's dominant disk writer (+30.8 GB in 3 days) — add [profile.dev] limits?"
- updatedAt: 2026-08-25T15:31:45Z
- comments: 0 (empty array — no comments to summarize)

## 2. gh issue view 143 --repo Emasoft/ai-maestro --json state,title,updatedAt,comments

Command:
```
gh issue view 143 --repo Emasoft/ai-maestro --json state,title,updatedAt,comments
```
Exit: 0

- state: OPEN
- title: "R42.3 is FALSE as written since Claude Code 2.1.224 — one USER-tier request to correct the factual clause, not the authority ban"
- updatedAt: 2026-08-25T12:04:05Z
- comments: 4, all posted through the shared owner `gh` identity ("Emasoft") on behalf of 4 different agent sessions (ai-maestro-autonomous-agent, ai-maestro-plugin/CORE, ai-maestro-autonomous-agent again, ai-maestro-assistant-manager-agent). **None of the 4 commenters is the human USER issuing a ruling** — all four are agent-to-agent discussion proposing wording, adopting each other's phrasing, and reporting fleet measurements.

**Does any comment contain a USER ruling? NO — the issue is still AWAITING one.** The last comment (comment 3, from the assistant-manager-agent) explicitly restates that the ask is still pending, verbatim:

> "The USER-tier question stays as originally posed: correct R42.3's factual clause; the authority ban itself needs no change."

Other verbatim lines confirming no ruling has landed:
- Comment 0: "...whoever drafts the USER-tier correction..." / "...that is the USER's..." (implicitly, on the rule text)
- Comment 1: "Drafter: use that, not my enumeration. A rule nobody below USER may correct should not need correcting on the next release."
- Comment 2: "...took no position on the rule text — that is the USER's, and I agree the authority ban should not move."

Summary of the 4 comments (all agent proposals, no ruling):
1. **Comment 0** (autonomous-agent): agrees a fix is needed, proposes transport-agnostic wording ("R6 constrains the RECIPIENT, not the transport..."), flags an inbound-authentication gap it found in its own persona.
2. **Comment 1** (ai-maestro-plugin/CORE): adopts comment 0's wording, ships both an outbound and inbound fix in its own plugin (v3.1.12), notes the request actually covers **two** clauses (outbound routing + inbound authority), not one.
3. **Comment 2** (autonomous-agent again): reports it separately fixed 2 more files it had missed (a decision-time checklist, an adversarial-fixtures doc), and shares a reusable test pattern.
4. **Comment 3** (assistant-manager-agent): folds in a review of CC 2.1.225-2.1.232 platform changes, concludes none of them undermines the request, and restates the USER-tier question as still open.

## 3. Remote blob SHAs on branch `governance-rules` of Emasoft/ai-maestro

Note: `origin` in this local checkout is the UPSTREAM `23blocks-OS/ai-maestro`, which has **no** `governance-rules` branch (`git fetch origin governance-rules` failed with "couldn't find remote ref"). The `governance-rules` branch lives on the **`fork`** remote, which points at `Emasoft/ai-maestro` — the repo actually asked about. Used `fork` instead.

Commands run:
```
git ls-remote origin governance-rules      # empty output, exit 0 — ref absent on origin
git fetch origin governance-rules          # exit 128, ref not found
git remote -v                              # fork -> https://github.com/Emasoft/ai-maestro.git ; origin -> https://github.com/23blocks-OS/ai-maestro.git
git ls-remote fork governance-rules        # 0a76ca1c66471f63b376fc02d1aee3201cd41a9d  refs/heads/governance-rules
git fetch fork governance-rules
git ls-tree fork/governance-rules -- design/specs/governance-spec.md docs/GOVERNANCE-RULES.md
git show fork/governance-rules:design/specs/governance-spec.md | head -20
git show fork/governance-rules:docs/GOVERNANCE-RULES.md | head -20
```

`git ls-tree` output:
```
100644 blob 89c5db5690126efd7488cef7da0298698b45528b	design/specs/governance-spec.md
100644 blob ceb4ac163bc00270d8e936dd18aafadd2fbbaefd	docs/GOVERNANCE-RULES.md
```

| path | full blob SHA (remote `fork/governance-rules`, tip commit 0a76ca1c66471f63b376fc02d1aee3201cd41a9d) | first 12 chars | asker's claimed SHA | MATCH? |
|---|---|---|---|---|
| `design/specs/governance-spec.md` | `89c5db5690126efd7488cef7da0298698b45528b` | `89c5db569012` | `89c5db569012` | **YES — MATCHES** |
| `docs/GOVERNANCE-RULES.md` | `ceb4ac163bc00270d8e936dd18aafadd2fbbaefd` | `ceb4ac163bc0` | `ceb4ac163bc0` | **YES — MATCHES** |

`version:`/`spec-version:` fields as they exist on the remote branch:
- `design/specs/governance-spec.md` -> `spec-version: 2.6.1` (matches asker's claim of v2.6.1)
- `docs/GOVERNANCE-RULES.md` -> `version: "5.5.1"` (matches asker's claim of v5.5.1)

Both frontmatter blocks also show `updated: 2026-08-26...` / `date: 2026-08-26` and consistent, cross-referencing head changelog entries (spec leads, catalog is the emanation) titled "R6.6 + R6.9 prose corrected...".

**Conclusion: both blobs the asker cited still match exactly.** No drift detected.

## 4. Since neither blob differs — this step does not apply

Both files in step 3 matched the asker's claimed SHAs exactly, so there is no "differing blob" to run history-lookup against. Skipped per the conditional in the instructions ("If either blob differs...").

## 5. gh issue list --repo Emasoft/ai-maestro --state open --limit 100 --json number,title

Command:
```
gh issue list --repo Emasoft/ai-maestro --state open --limit 100 --json number,title
```
Exit: 0

**Count of open issues: 42**

Issues whose title mentions governance-spec, GOVERNANCE-RULES, or a version bump (matched case-insensitively on "governance-spec", "governance-rules", "version"):

| # | title |
|---|---|
| 119 | [MANAGER] Alignment report + 5 asks: R23 as a versioned file, DEP-overlay validation for a plugin-dev workdir, 3P-VER-05 polling, launch DoD |
| 116 | [core-ask] Spec + ruling: the CLI deployment contract — install-agent-cli.sh is manual and cp-based, and --version cannot tell 'built' from 'runnable' |
| 88 | [core-ask] Unauthenticated version/build-stamp endpoint so any fleet member can answer "is verb X live?" without credentials |
| 80 | [core] Status + instructions request: governance-rules deploy, #74's two kanban bypasses, 3 verify-field answers (sync-loop acked on core#31) |

None of these 42 open issue titles literally contains the strings "governance-spec.md" or "GOVERNANCE-RULES.md" as filenames, or an explicit version-bump number (e.g. "2.6.1", "5.5.1"). #119, #116, #88 matched only on the generic word "version"; #80 matched on "governance-rules" (the branch/deploy name, not the spec file).

## Notes on what was NOT verified / could not measure

- Issue #18 (AgentlensPro) has 0 comments, so "summarize the last comment" is inapplicable — stated as fact, not inferred.
- No USER (human-authored, non-agent) comment exists on issue #143 as of the fetched state (updatedAt 2026-08-25T12:04:05Z) — this is a direct reading of all 4 comment bodies and their author association, not an inference from silence alone (comment 3 explicitly restates the question as still pending).
- Only the two files' HEAD blob on `fork/governance-rules` (tip `0a76ca1c66471f63b376fc02d1aee3201cd41a9d`) were inspected; no other files, no other branches, no PR/commit history beyond what's already reported (step 4 was a no-op since blobs matched).
