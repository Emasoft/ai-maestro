# Step 1 spec — design-root walk-up (TRDD-7KY62GNB, plan Step 1)

Rationale: trddgrep/prrdgrep/specgrep find the project's `design/` from any subdirectory,
never crossing a git boundary into another project's corpus. Revised after REVIEW + MEASURE.

## Code
1. `lib/pillar/freshness.ts:51-62` has a private `gitRoot(cwd)` (execFileSync git rev-parse
   --show-toplevel). EXPORT it and reuse it — do not write a second git helper.
2. Add to `lib/pillar/kinds.ts`:
   `findDesignRoot(start = process.cwd()): { designDir: string; rule: 'cwd' | 'walk-up' | 'not-found' | 'no-git'; boundary: string | null }`
   - `lexStart = path.resolve(start)`. `top = gitRoot(lexStart)`.
   - `top === null` (outside git): return `{ designDir: join(lexStart,'design'), rule: 'no-git', boundary: null }` — NO walk outside git (unchanged behaviour).
   - Inside git: walk the LEXICAL path upward from `lexStart` (keep the caller's spelling — the
     index file is keyed by the designDir path; never return a realpath spelling). At each dir
     `d`: SKIP when `d` ends with `/.claude/local` (that `design/` is the gitignored LOCAL-scope
     corpus, never the project corpus). If `join(d,'design')` is a directory → return it, rule
     `'cwd'` when `d === lexStart` else `'walk-up'`. Stop after the dir whose `fs.realpathSync`
     equals `fs.realpathSync(top)` (inclusive). Also stop at the filesystem root.
   - Not found: `{ designDir: join(lexStart,'design'), rule: 'not-found', boundary: top }` —
     fallback is byte-identical to today (`new` bootstraps a corpus there via mkdirSync).
   - Any `design/` directory counts — no subdir requirement (a fresh corpus may be empty).
   - Keep `defaultDesignDirFor` (other callers use it).
3. Callers: `lib/pillar/cli.ts:222` and `scripts/trddgrep.mjs:198` →
   `designDirVal ? {rule:'flag'} : findDesignRoot()`; `designDir = path.resolve(designDirVal ?? found.designDir)`.
   When rule is `'walk-up'`, print ONE stderr line on every verb:
   `<tool>: corpus <designDir> (found by walk-up from <cwd>)`.
   When rule is `'not-found'` and the verb then dies with the "no … corpus at" error, add a stderr
   line `<tool>: no design/ found from <cwd> up to git toplevel <boundary>` BEFORE it.
4. `env` in BOTH entry points (`cli.ts:266-277`, `trddgrep.mjs:1649-1660`) gains one additive line
   `corpus_rule=<flag|cwd|walk-up|not-found|no-git>`. Existing lines unchanged.

## Tests — new file `tests/integration/pillar-design-root.test.ts`
Real CLI subprocesses (same spawn helper the sibling `tests/integration/pillar-cli-e2e.test.ts`
uses). Fixtures under `fs.mkdtempSync(os.tmpdir())`; spawn env: `HOME=<tmp>/home`,
`GIT_CEILING_DIRECTORIES=<tmp>`. `git init` fixtures. Cases, one `it()` each:
a. git repo with design/ (one card); run `trddgrep show <id>` from `repo/a/b/c` → exit 0, card shown, stderr names walk-up.
b. nested git repo (no design/) inside a repo that has one; run from nested → exit 2, stderr names nested toplevel, parent card id ABSENT from stdout. Positive control: same with `--design-dir <parent>/design` → exit 0.
b2. nested repo WITH its own design/ → resolves its own card, not the parent's.
c. non-git dir with design/ at its top, run from a subdir → NOT found (exit 2), parent card absent (no walk outside git).
d. `--design-dir` pointing at corpus X while walk-up would find Y → only X's card visible.
e. `env` prints exact `corpus_rule=cwd` / `walk-up` / `not-found` / `no-git` / `flag` per situation.
f. repo with `design/` and `.claude/local/design/` (each a different card); run from `repo/.claude/local` → resolves `repo/design` (env corpus=<repo>/design).
g. `trddgrep new --title X --task-type docs` from `repo/sub` → the card file lands in `repo/design/proposals|tasks`, NOT `repo/sub/design`; stderr names the walk-up corpus.
h. `prrdgrep env` from `repo/a/b` → corpus_rule=walk-up.
Every case asserts the REASON (message/ids), not only the exit code.

## Neuter runs (record each: mutation, which tests reddened)
N1 remove the walk (return cwd default always) → a,b2,f,g,h red.
N2 remove the git boundary stop → b red.
N3 remove the `.claude/local` skip → f red.
N4 allow walking outside git → c red.
Revert each neuter; confirm `git diff` shows only intended changes.
