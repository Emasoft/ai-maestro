# Step 1 review fixes — spec (TRDD-7KY62GNB, plan Step 1)

Apply the REVIEW findings to the UNCOMMITTED Step 1 change. Do NOT commit. Do NOT revert, restore
or stash any file you did not write in this task (the tree has ~10 unrelated modified files).

## A. Move findDesignRoot out of kinds.ts (import-graph risk: kinds.ts has 27 importers)
1. New file `lib/pillar/design-root.ts` holding `DesignRootRule`, `findDesignRoot`, and its WHY JSDoc,
   importing `gitRoot` from `./freshness` and `DESIGN_DIRNAME` (or whatever constant kinds.ts uses
   for 'design') from `./kinds`.
2. Remove them from `lib/pillar/kinds.ts`, and remove the `import fs` / `import { gitRoot }` lines
   you added there IF nothing else in kinds.ts uses them. kinds.ts must end up with its pre-change
   imports (check `git diff lib/pillar/kinds.ts` → ideally empty or nothing but what is needed).
3. Re-point `lib/pillar/cli.ts`, `scripts/trddgrep.mjs` and `tests/integration/pillar-design-root.test.ts`
   (case i imports it in-process) at `design-root`.
4. Add a WHY comment in design-root.ts: it is its own module so the 27 importers of kinds.ts
   (some bundled into .next) do not inherit child_process.

## B. Containment check
Replace `rel.startsWith('..')` with `rel === '..' || rel.startsWith('..' + path.sep) || path.isAbsolute(rel)`.
Comment: a directory literally named `..foo` inside the repo is legitimate. Also correct the comment
on the containment check: no test reaches a fail-open case that realpath equality would miss; it is
belt-and-braces (say so, do not imply a test pins it).

## C. Tests (tests/integration/pillar-design-root.test.ts)
- case i: replace the vacuous `not.toContain(\`${path.sep}outer\`)` with
  `expect(miss.designDir).not.toBe(path.join(outer, 'design'))` (use the fixture's real variable names).
- case g2: assert the actual behaviour: exit code 2 AND `fs.existsSync(path.join(<the subdir>, 'design')) === false`.
- case h2: also assert the `corpus=` line, like case h.
- Docstring note: the file needs `~/.local/share/aimaestro/install-root` and spawns PATH shims.

## D. Docs
- `rules/aimaestro/aimaestro-pillar-cli-usage.md`: find the corpus-resolution text (no --design-dir ⇒
  <cwd>/design). Make it true: inside a git repo the CLIs walk up from cwd to the first ancestor that has
  `design/`, never past the git toplevel and skipping `.claude/local`; outside git, `<cwd>/design`;
  `--design-dir` wins; `env` prints `corpus_rule=`; a walk-up prints one stderr line. Edit ONLY that
  passage (additive/corrective, surgical). Do not touch any file under ~/.claude/.
- Check each CLI's help text (`trddgrep help`, `prrdgrep --help`, `specgrep --help` — run them from the
  repo root) for a statement that the corpus is `<cwd>/design`; correct it in source the same way if found.

## E. Card: the existing untracked card has FALSE provenance (minted with --author user)
1. Move (not delete) `design/tasks/TRDD-20261021_225956+0200-TQ3UXYFO-pillar-clis-find-design-root-by-walk-up-within-the-git-tople.md`
   to `docs_dev/superseded-cards/` (mkdir -p). It is untracked; nothing in git references it.
2. Mint a new card: run `trddgrep help` first to learn `new`'s flags. Then from the repo root:
   `trddgrep new --title "Pillar CLIs find design root by walk-up within the git toplevel" --task-type feature --author claude-ai-maestro-orchestrator --parent 7KY62GNB --min-approval none`
   (drop/adjust flags that `help` does not list; NEVER pass `--author user`).
3. Report exactly what the tool wrote for mandate/mandated-by/approval fields. Do NOT hand-edit
   mandate/approved/approval-judge/approval-datetime or the Approval log.
4. Through trddgrep only (`set`, `append`, `edit`): set `derived: true`, `derived-kind: npt`,
   `parent-trdd: 7KY62GNB` if not already; add the new id to 7KY62GNB's `npt:` list (keep existing
   entries). Append body sections: `## Problem` (CLIs only looked at <cwd>/design, so running from a
   subdirectory missed the project corpus), `## Decision` (walk-up inside git, stop at git toplevel,
   skip .claude/local, no walk outside git, --design-dir wins; WRITE verbs follow the walk-up too and
   stderr announces it, per USER ruling 1 that the tools find the project root they are launched in),
   `## Acceptance` (checkboxes: walk-up resolves from deep subdir; nested repo boundary; no walk outside
   git; .claude/local skipped; env corpus_rule; write verbs land in the found corpus; follow-up cards
   filed for pillars-lint/trdd-doctor/watchdog/bash launcher and the two meanings of `corpus=`),
   `## Neuter record` (copy N1-N5 results from docs_dev/20261021_230022+0200-3p-step1-report.md, plus
   any neuter you run in this task). Leave column as is.
5. `trddgrep validate` on the new card's id must report no ERROR for it.

## F. Checks (run all, report raw counts)
- `bash scripts/with-node.sh npx vitest run tests/integration/pillar-design-root.test.ts tests/integration/pillar-cli-e2e.test.ts tests/unit/pillar-grep-cli.test.ts`
  (pillar-grep-cli has 2 known pre-existing failures from corpus content: MANDATE-FORGED on cards others
  modified, STALE-COLUMN on SBJRNYYY — report whether exactly those remain).
- Neuter: change the containment fix back to `rel.startsWith('..')` and create a dir named `..foo`?
  Not required. Required neuter: in design-root.ts make findDesignRoot always return the cwd default →
  record which tests redden; revert.
- `npx tsc --noEmit -p .` filtered to the touched files, and `npx eslint lib/pillar/design-root.ts lib/pillar/kinds.ts lib/pillar/cli.ts scripts/trddgrep.mjs tests/integration/pillar-design-root.test.ts --quiet`.
- `git diff --stat` on exactly the touched paths.
