# Brief — plan the 3-pillars multi-scope / workgroup / notification revision

Owning card: TRDD-7KY62GNB (ai-maestro `design/tasks/TRDD-20261020_150922+0200-7KY62GNB-*.md`), Step 4.
This brief is a worker spec; the deliverable is the plan file named in §5, nothing else.

## 1. USER directives (verbatim, in order — never paraphrase them in the plan, quote them)

U1 (index independence): "tell the claude handling the 3-pillars plugin to make the folder with the 3-pillars indexes independent from ai-maestro. maybe a subfolder of ~/.claude would work fine, but you must make sure its only for user-scoped trdd, not for project scoped or local scoped trdds. those 2 should still have their indexes inside the specific project folder the trdd belongs to. in ai-maestro those are called workdirs of the agents, but they are always the same project folders of claude code instances, with local scoped data in the slug dirs under ~/.claude/projects"

U2 (portability, all-scope search): "this should have been planned better before in the plan phase, since we need those indexes to survive and being independent of ai-maestro or even of claude, since if the same project is moved on the cloud via claude desktop, for example, it must still bring with it all trdds project scoped. but the trddgrep must still be able to search them all: user scoped, project scoped and local scoped."

U3 (workgroup, multi-copy): "it is essential that if the user/global scoped trdd (that are actually split in workgroups, the groups of agents working on the same projects together) are assigned to a specific agent/main-claude, the agent must be able to find it with trddgrep, so it will know what tasks it must do. The best way to do this is to user the power of the trdd files of being all-encompassing. not only they contain the kanban data, but they should also contain the workgroup name if they are user scoped. in this way it becomes irrelevant where the trdd files are or where the index is deployed. the trddgrep will search them all, and will automatically be able to know what workgroup each trdd belongs to, if it is user scoped or project scoped, etc. each trdd has a unique id, ao even if the trdd are duplicated into the projects folders of many different agents/claude-instances, the trddgrep knows it is the same trdd, and it will always update all copies of it. just checking the frontmatter fields "scope" and "workgroup" and "assigned-to" would be enough to determine what agents must be notified of changes, for example."

U4: "yes, my typo. it is 'assignee' of course"

U5: "the agent that made the changes to the trdd is responsible to notify all the parties involved after every change"

U6: "the trddgrep must only provide a list after each edit of all the assignee and the judges that needs to be notified, but the actual messages must be sent by the agent that made the changes. of course inside the ai-maestro harness, any change to the trdd will also enforce the governance rules that include the notification of assignements or of mandates (to agents) and of approval requests (to judges, like MANAGER agent or CHIEF-OF-STAFF agents)"

U7: "the difference is that while inside the maestro harness it is possible to use the ai-maestro scripts/api to send the messages exactly to the agents that need to receive the notification or approval request, because ai-maestro knows them all and know where they are and how to identify them and message them, in the case of the trddgrep used outside of the ai-maestro harness, as normal trdd files scattered around, there is no secure way to identify the agents or claude projects that are mentioned in the frontmatter as assignee or judges. so finding them is somthing that cannot be automated, but must be done proactively by the same agent that made or update the trdd file. usually using sendmessage or opening an issue on github on the project relative to the trdd and attaching the updated trdd file."

U8: "be sure to plan this well and to consult the advisor on this"

U9: "then once you planned the new specs and rules for the 3 pillars system, and planned the changes to the skills and the help screens of the 4 tools, you can again ask the advisor opinion. and only if everything is ok you will finally send the plan to the new 3-pilllaranplugin claude."

Standing USER rulings that still bind: ruling 3 — no rule or skill file is removed or rewritten until the plugin is published on Emasoft/emasoft-plugins and installed at user scope (so the plan PLANS rule/skill text, it does not apply it). PRRD golden rules are USER-only.

## 2. The four tools
`trddgrep`, `prrdgrep`, `specgrep`, `trddkanban` (the last is planned in the plugin plan, not yet built). Plugin repo: `/Volumes/EmaUITEK4TBSSD/Code/3-pillars-tasks-management` (`src/`, `dist/`, `bin/`). The live ai-maestro copies are `~/.local/bin/{trddgrep,prrdgrep,specgrep}`; their help is `<tool> --help` / `trddgrep --design-dir <root> help`.

## 3. Prior work to read (read, do not trust — verify every claim you reuse)
- Plugin plan: `~/.claude/plans/zesty-percolating-tide.md` (whole file).
- Card TRDD-7KY62GNB (whole file, STATE block first).
- Peer measurements: `/tmp/measure-per-scope-index.md`, `/tmp/measure-multiscope-plan.md`.
- Spec: `~/ai-maestro/design/specs/3-pillars-spec.md` (the normative 3-pillars spec) and `design/specs/README.md`.
- Rules (IND base, janitor-shipped): `~/.claude/rules/{trdd-design-tasks,universal-kanban,prrd-design-rules,governance-trdd-kanban}.md`; overlays `~/ai-maestro/rules/aimaestro/{aimaestro-trdd-approval,aimaestro-kanban-multiagent}.md` (the latter already defines three kanbans keyed by `scope` + `project-id`/`host-id`/`created-by`).
- Code facts to re-verify: `src/lib/pillar/state-dir.ts` `pillarIndexDir()`; `src/lib/pillar/user-design-root.ts` `userDesignRoot()`; the cli's single-corpus resolution and `.claude/local` walk; `trdd-create` id-collision check (defect a: checks `~/.claude/projects/<slug>/design`, not in-tree `.claude/local/design`); `scopeOfDesignDir` (defect b: tags USER only on a `cross-projects-coordination` path).

The peer session's revised Step 4 (before U3–U7) proposed: 4.2 per-scope rebuildable-cache index (USER at `~/.claude/3-pillars/pillar-index/`, PROJECT+LOCAL in a project subfolder with its own `*` .gitignore; drop the `~/.aimaestro` and `~/.cache` rungs and `AIM_PILLAR_INDEX_DIR`; unwritable → loud warning + full card scan); 4.3 opt-in `--all-scopes` union read view (the janitor's `jev_compaction_lane.py` regex-parses the board listing), scope badge, porcelain scope column before title, `env` lists each scope folder found/missing; 4.4 writes single-corpus with `--scope`; 4.5 lints (PROJECT cites LOCAL; same id in two scopes); 4.6 drop `PILLARS_INDEX_DIR`. U3 supersedes 4.4 and 4.5.

## 4. Advisor findings the plan must answer
1. Reconcile "trddgrep updates all copies" (U3) with "no secure way to find agents/projects outside the harness" (U7): bound sync to corpora trddgrep knows on THIS host (a host corpus registry, e.g. under `~/.claude/3-pillars/`, auto-populated on each invocation); the editing agent's notice with the card attached is the sync path for every other copy (other hosts, cloud clones).
2. Divergence: a write applies to every known copy, honours the `--expect` guard per copy, refuses-and-reports any copy that does not match; reads dedupe by id and warn naming both paths when copies differ. Never silently pick a winner.
3. Scope precedence is a RULE REVERSAL: the IND base says the PATH is authoritative for scope; U3 makes frontmatter `scope`/`workgroup` authoritative. Name the reversal; plan the rule text change; relate `workgroup:` to the proposed `host-id:`/`project-id:`/`repo:` discriminators.
4. 4.4 and 4.5 are superseded; 4.5's replacement is a NEW lint: same id across copies with differing content.
5. The notify list carries names/titles exactly as written in frontmatter (every `assignee` + the judge title from `min-approval-requirement:`), never resolved identities.
6. Decompose into derived cards (one unit each, depth-1, siblings of TRDD-7KY62GNB): host corpus registry + multi-copy write; workgroup + scope precedence; notify-list output + docs; lint changes; plus defects (a) and (b).
7. Move the `/tmp/measure-*.md` evidence into `reports/` (plans and evidence never live in /tmp).

## 5. Deliverable
Write ONE file: `~/ai-maestro/design/specs/proposals/20261023-3-pillars-multiscope-workgroup-revision-plan.md` — a DRAFT, not normative. Sections:
1. Requirements — U1–U7 quoted verbatim, each with a one-line derived requirement.
2. Decided defaults (the USER declined to choose; these are defaults with USER veto, marked as such, never as USER decisions): rebuildable cache, gitignored; PROJECT+LOCAL index at `<project>/.claude/local/pillar-index/`, USER index at `~/.claude/3-pillars/pillar-index/`; LOCAL cards stay in-tree at `<project>/.claude/local/design/` (TRDD-WY198OIP) with LOCAL memory in the slug dir; copy sync bounded to this host's known corpora; frontmatter `scope` wins and a path mismatch is a lint finding.
3. Spec changes — the exact clauses to add/amend in `3-pillars-spec.md` (new fields `workgroup:`; scope semantics; the copy/identity model "same id = same card"; the notify-list contract; the in-harness vs out-of-harness delivery split per U6/U7), with proposed clause ids and the version bump.
4. Rule changes — exact proposed text deltas for `trdd-design-tasks.md` (step 1 scope-is-its-path, step 14), `universal-kanban.md`, `aimaestro-kanban-multiagent.md`, `aimaestro-trdd-approval.md` (workgroup discriminator), and who must apply each (janitor-shipped IND rules → coordinate with the janitor; ai-maestro overlays → ai-maestro). State that ruling 3 defers APPLYING them.
5. Tool changes — for EACH of the 4 tools: new/changed verbs and flags, the help-screen text to add (exact lines), output-format changes (scope + workgroup columns, the notify list block and its porcelain form, `env`), exit-code contract (0/1/2 kept), and the backward-compatibility cost (the janitor's regex parser).
6. Skill changes — the plugin's own skills to create (list each: name, trigger description, what it teaches — including "the notify list is YOUR to-do outside the harness: SendMessage or a GitHub issue on the card's project with the card attached; nothing has been sent"), and the impact on the ai-maestro-plugin `ama-trdd-*` / `ama-prrd-*` / `team-kanban` skills (which stay harness-only, which depend on the new fields).
7. Derived cards — the decomposition of §4.6, each with title, one-paragraph scope, NPT/EHT relation, and the check that proves it done.
8. Open USER questions — only those that genuinely remain (e.g. notify-list output shape; whether the host corpus registry is in scope at all), each phrased as a default with veto.
9. Verification plan — how each change is proven (fixture differential per scope, a multi-copy divergence fixture, a neuter run per new guard).

Constraints: plan only — do NOT edit any code, card, rule, skill or spec other than creating the plan file; do NOT commit (the orchestrator commits by name); do NOT message any session. Mark every factual claim about code ✓ VERIFIED (you read it, cite file:line) or ? INFERRED. Read files with `tldr body "<file>" --from 1 --to "$(grep -ac '' "<file>")" -f text`; locate code with `tldr` / `jgrep`; triage bulk with `node ~/.claude/skills/quicksilver/scripts/qs.mjs`; create the plan file with `fastedit create <path>` (content on stdin), then `fastedit read <path>` to confirm.

REPORTING RULES:
- Return ONLY: "[DONE/FAILED] 3-pillars revision plan - <one-line result>. Plan: <path>"
- Max 2 lines back. No file contents.
