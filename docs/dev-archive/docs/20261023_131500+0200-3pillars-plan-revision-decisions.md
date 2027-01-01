# Proposed revision of the 3-pillars multi-scope plan draft (6901244e1) — for advisor review

(a) §8 open USER questions become DECISIONS (USER delegated: "do not ask for my opinion. ask the advisor."):
- Q1: tool reads/writes USER cards anywhere on disk; #164 membership refusal is harness-only (U3/U7, 2026-10-23, are later than #164, 2026-09-12; U7: no secure identity outside the harness, so a membership check there cannot be enforced).
- Q2: DD9 (copy of a USER card in a project goes in that project's LOCAL root).
- Q3: MEASURED: no code consumer captures write-verb output (120 files mentioning trddgrep in plugin src/scripts, janitor 3.8.3, ai-maestro scripts/lib/services; every write-verb hit is the tool's own help/error text). Decision: NOTIFY block on stdout AFTER the result; `new` keeps its existing first stdout line unchanged; `--porcelain` emits `NOTIFY<TAB>role<TAB>name` lines.
- Q4: C1-C8 land before the first publish (the published skill/help must describe shipped behaviour); C9 (spec 5.0.0 + rule deltas) is applied after publish+install (ruling 3).
- Q5: DD10 all-or-nothing.  Q6: DD6.  Q7: drop both index-dir overrides; tests redirect HOME.
- Q8: v1 = env scope lines only for prrdgrep/specgrep.
- Q9: workgroup = `[a-z0-9][a-z0-9-]{0,63}`; write verbs refuse to SET a non-conforming value; an existing non-conforming value is a lint finding (WORKGROUP-NAME-INVALID).
- Q10: no import verb.
- Q11: LOCAL cards in-tree (WY198OIP); U1's operative clause puts LOCAL INDEXES in the project folder; its slug-dir clause is descriptive. Slug-dir corpora read until empty.
(b) Ruling 3 scope: it governs removing/rewriting EXISTING rule and skill files running instances load (janitor-shipped ~/.claude/rules, ai-maestro overlays, ai-maestro-plugin ama-* skills, governance-trdd-kanban.md). It does NOT block plugin code, plugin help text, the plugin's own NEW skill, or this spec proposal. Known window: between publish and the rule deltas, the tool applies declared-scope precedence while the installed IND rule says "path is authoritative" — stated, accepted.
(c) Grandfathering: absent `scope:` derived from path (no finding). USER card without `workgroup:`: WARN when `created:` predates the 5.0.0 effective date, ERROR after; never autofixed (the tool cannot know the group). Mirrors 3P-KAN-21.
(d) Side effects: registry written only when a corpus is NEW to it (steady state read-only), tmp+rename under a lockfile. A multi-copy write into another project's folder can hit a sandbox/permission refusal: the all-or-nothing write refuses (exit 2) naming the unwritable copy; the caller may pass `--copy <path>` to update its own copy only, knowingly, and NOTIFY then lists the other copies' paths as stale.

## Owning card / target
TRDD-7KY62GNB plan Step 4; target file design/specs/proposals/20261023-3-pillars-multiscope-workgroup-revision-plan.md (commit 6901244e1).

## Advisor round 1 (2026-10-23 ~13:20)
1. Q3 "MEASURED" invalid: the grep ended in `head -40` and printed exactly 40 lines (truncated). Re-run on capture SHAPES (`$(trddgrep`, `trddgrep ... |`, subprocess/execFile/spawn of trddgrep) across janitor cache (trdd-drift.py), ai-maestro scripts, web-scenario-tester cache, role-plugin caches; no head; report N files / M captures. `ID=$(trddgrep new)` captures ALL stdout, so "first line unchanged" does not protect it; if any capture exists, NOTIFY goes to stderr (or only under --porcelain/--notify).
2. Settle: registry "missing-marking" vs "steady state read-only" — mark missing lazily (write verbs / index-verify only) or accept locked read-path writes.
3. Name where the grandfather effective-date constant lives (a tool constant).
4. Plan-file edit goes to a lean-worker with fastedit, briefed from this file; one adversarial review fork after.

## Resolutions after advisor round 1
- Q3 re-measured: 11391 code files scanned (ai-maestro-plugins cache all versions incl. janitor 3.6.3-3.8.13, web-scenario-tester 0.1.11, role plugins; plugin src+scripts; ai-maestro scripts/lib/services/app); 122 mention trddgrep; capture-shape regex hit 9 lines, ALL false positives (a `|` inside the tool's own help/error strings, plus build.mjs's tool-name array). 0 captures of write-verb stdout. DECISION stands: NOTIFY on stdout after the result; scripts that need a stable machine shape use `--porcelain` (NOTIFY<TAB>role<TAB>name lines, after the result line).
- Registry: a corpus is APPENDED (tmp+rename under a lockfile) the first time any invocation sees it; that is the only read-path write. "missing" is marked lazily, only by write verbs and `index-verify`; reads report a vanished corpus on stderr and write nothing.
- Grandfather constant: `WORKGROUP_REQUIRED_SINCE` (ISO date) in the new shared scope module `$P/src/lib/pillar/scope.ts`, set by C9 to the 5.0.0 release date; USER-WORKGROUP-MISSING is WARN for `created:` before it, ERROR on/after.

## Advisor round 2 (final) — committed revision 3683ae1f7
Verdict: OK to send after one worker pass. Blocking: (1) §8 intro "rounds recorded on TRDD-7KY62GNB" is false — point to §8, §9 M14, the delivery message; (2) genericize absolute machine paths (header $P volume path; §9.2/§9.3 reports paths -> `<ai-maestro>/reports/3-pillars/...`, gitignored, host-local); (3) plugin-repo copy goes to a spec-proposals dir mirroring design/specs/proposals/, never a TRDD zone; drop the file only, no git add/commit there. Checks: WORKGROUP-NAME-INVALID >=3 hits, M14 >=2; DD6 "after ruling 3" stays (correct); C9/§4.1 must name the janitor mechanism (issue on Emasoft/ai-maestro-janitor, never direct edit); Q1 overrides #164 — tell user, do not comment on #164. Send: ai-maestro commit is canonical, plugin copy is a convenience brief. Then REVIEW fork (sync, last call of the turn the fix lands).

## Fix pass committed — 190e0e67d (spec-version 0.2.1)
E1-E6 applied by lean-worker; orchestrator verified: no /Users/ or /Volumes/, false claims 0, WNI=3 M14=4 janitor-issue=3, specgrep lint clean rc 0, pre-commit PII gate clean. Next: REVIEW fork (sync), then send to local_19202c75 + copy to $P/design/specs/proposals/ (file only, no git there). Canonical = ai-maestro commits 3683ae1f7 + 190e0e67d.

## REVIEW fork on 190e0e67d — findings and disposition (fix pass 2, brief docs_dev/20261023-plan-fix-pass2-brief.md)
BLOCKING (a) lines 96/539 pointed at M14 + an unsent message as the reasoning record -> R1/R2 point at the `why` column / per-decision reasoning + gitignored working file. BLOCKING (b) janitor issue is outward-facing with no recorded USER authorization -> DECIDED under delegation: the plan records it as authorized by the user's "allowed to implement the plan and the changes" (the issue is part of implementing the plan, Emasoft-owned repo, the default cross-project route), with G1.1 line and no @ (R3). SHOULD-FIX all applied: retired->removed or rewritten; ~/.claude/rules scope narrowed to janitor-installed copies; DD6 added to the issue; §9.2 heading; bare #164 defined (R7); commit-message error ("what exists ... delivery message") corrected in the follow-up commit message, not by amend. NITs applied: host-local plans path, <ai-maestro> defined, Mechanism moved to §4 intro, "to be shipped", marketplace named, C9 external dependency via unblock-when. Pre-existing corpus question -> R8: C1-C9 filed in the parent's ai-maestro corpus. No further review round owed (fixes of defects the review itself found).
