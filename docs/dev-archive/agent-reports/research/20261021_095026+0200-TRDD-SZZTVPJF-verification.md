# Verification report — TRDD-SZZTVPJF

**Card:** `design/tasks/TRDD-20261006_170145+0200-SZZTVPJF-trddgrep-set-title-keeps-the-old-slug-in-the-card-file-name.md`
**Subject:** `trddgrep set title` keeps the old slug in the card file name (Emasoft/ai-maestro issue #171)
**Verified at:** 2026-10-21T09:50+0200 · checkout HEAD `6171e1f5ec3bb364c9828df1a72348a387c400ff` (worktree `agent-a53df05bdb3424726`)
**Scope of this pass:** verification only — no file was changed, nothing was committed, nothing was pushed.

## Verdict

**VERIFIED — the fix is landed, the four review defects are closed, and the focused test passes.**
**UNRESOLVED (non-blocking, follow-ups):** three items, listed in §5. The most material is that the commit
`52debe7e2` — the one that first implemented the feature — is **absent from the card's
`implementation-commits:` list**, so the backtracking field does not name the commit that introduced the
change.

---

## 1. Recorded implementation SHAs — every one verified present and reachable

| SHA | subject | present in repo | ancestor of HEAD |
|---|---|---|---|
| `ce0b192db34334acd8d30da5cb97cf42aa32e850` | fix(trddgrep): the title rename keeps the file name in sync and its undo restores the bytes (TRDD-SZZTVPJF) | yes | **yes** |
| `96c5b95a79736d569d9332a2d7ac20a043d2269e` | fix(pillar): repair the rename/commit path broken by ce0b192db (TRDD-SZZTVPJF) | yes | **yes** |
| `d9079b5e24204ae3ea66213a77e7964e3f98c8af` | docs(pillar): put the filename-grammar notes where they belong (TRDD-SZZTVPJF) | yes | **yes** |
| `52debe7e20d76f900241cf834f83b992c523dfec` | fix(trddgrep): `set <id> title` renames the card's file and its body H1 (ai-maestro#171) | yes | **yes** |

Commands used for each SHA: `git log -1 --format='%H %s' <sha>` and
`git merge-base --is-ancestor <sha> HEAD`.

**Is `52debe7e2` in the card? NO.** The card's frontmatter reads, in the main checkout
(`~/ai-maestro/design/tasks/…SZZTVPJF….md` line 20) and identically in this worktree:

```
implementation-commits: [ce0b192db34334acd8d30da5cb97cf42aa32e850, 96c5b95a79736d569d9332a2d7ac20a043d2269e, d9079b5e24204ae3ea66213a77e7964e3f98c8af]
```

`52debe7e2` is **not** in that list, yet it is an ancestor of HEAD and it is the commit that FIRST landed the
feature. Its diff (2026-10-20 18:20:02 +0200) touches exactly the four files named in the task:
`lib/pillar/kinds.ts` (+52), `lib/trdd-create.ts` (+6), `lib/trdd-store.ts` (+231), and creates
`tests/unit/trddgrep-set-title-rename.test.ts` (+323).

**Why this matters (the backtracking field's stated purpose).** `implementation-commits:` is the chain that
traces a later bug back to the TRDD that introduced it, and the commit-discipline rule names that chain
(`memory.commits:` → `memory.trdd:` → `implementation-commits:` → `git show <sha>`). The list names the
TWO FOLLOW-UP commits and the DOCS commit, but not the commit that introduced the code — so a search on the
feature's own text leads to a commit the card does not claim, and the reverse lookup from the card skips the
original. The three listed commits are all *repairs of* `52debe7e2`; the root is unlisted.

### The commit chain, in order

```
52debe7e2  2026-10-20 18:20:02 +0200  feature lands (ai-maestro#171)          <- NOT on the card
ce0b192db  2026-10-21 02:34:04 +0200  rename + byte-restoring undo; one grammar source; git add -u
d9079b5e2  2026-10-21 02:37:18 +0200  filename-grammar notes relocated
96c5b95a7  2026-10-21 03:06:30 +0200  repairs three defects ce0b192db introduced
6171e1f5e  2026-10-21 (HEAD)           docs: six landed cards name their commits
```

## 2. The four review defects — re-measured against the live corpus, all closed

The card's `## Review disposition` records THREE CONFIRMED DEFECTS and ONE OBSERVATION from an adversarial
review, measured on 2026-10-20. Each is re-checked here against the CURRENT code and the CURRENT corpus.

### Defect 1 — STALE FIGURES in `syncBodyH1`'s docstring (`lib/trdd-store.ts`) — **CLOSED**

The old docstring said "362 cards whose H1 is exactly `# <title>`", "259 whose H1 is something else", and
"140 … open with a `## ` section", and mislabelled the `## ` shape as "NO H1 AT ALL". Current text
(`lib/trdd-store.ts:615-629`) says:

> Over the 766 cards in `design/{tasks,proposals,archived}` on 2026-10-20: 367 carry a first non-blank body
> line that is EXACTLY `# <title>`, and 399 carry one that is not — of those 399, 259 open with a `# ` in
> another shape, 137 with a `## ` section, and 3 with neither a heading nor a blank line.
> … "NO H1 AT ALL" IS A DIFFERENT STATE, AND IT IS NOT ONE THIS CORPUS HAS: every one of the 766 cards
> measured opens with a non-blank line, so the count of cards with no first non-blank body line is ZERO.

**Independently re-measured** (own script, `/tmp/measure-corpus.mjs`, run from the repo root):

```
{ "total": 766, "exact": 367, "otherHash": 259, "h2": 137, "neither": 3, "noFirst": 0, "sum": 766 }
```

Every figure in the docstring matches the live corpus exactly, the four shapes partition the corpus
(367+259+137+3 = 766), the complement of 367 is 399 = 259+137+3 as stated, and the "NO H1 AT ALL" label is
gone with the zero count made explicit. The docstring keeps its own anti-drift instruction ("THE CORPUS
GROWS, SO THESE NUMBERS DRIFT: they are dated on purpose, and a reader who counts a different number is
looking at a LATER corpus, not at a wrong measurement. Re-derive them from the corpus, not from this
comment.").

**The "40" claim, re-measured.** The docstring says 40 of the live corpus prefix the id
(`# TRDD-8e8be91a — Upstream AMP Sync …`). Measured over the 153 id-prefixed H1s: **34** carry an 8-hex id
and **6** carry a uuid id → **40**, matching. The remaining 113 use the current 8-char base36 canonical id
(`# TRDD-01XGWKNF — …`), which the docstring does not claim — so the "40" is the OLD-style-id count and is
CORRECT as written.

### Defect 2 — COMPENSATION THAT CAN NEVER FIRE (`stageMovedFile`) — **CLOSED**

The defect: `stageMovedFile` wrapped its `git add` in a try/catch that SWALLOWED the error, so the
`git add` failure its own docstring names never reached the enclosing catch at the rename site — and that
catch is the ONLY caller of `undoRenameTrddFile`. The compensation was unreachable for exactly the failure
it was written for.

**Current code** (`lib/trdd-store.ts:570-580`):

```ts
function stageMovedFile(designDir: string, filePath: string): boolean {
  try {
    execFileSync('git', ['add', '-u', '--', filePath], { cwd: path.dirname(designDir), stdio: 'pipe' })
    return true
  } catch {
    return false
  }
}
```

It now REPORTS rather than swallows. The rename call site (`lib/trdd-store.ts:1502-1509`) turns the false
into a THROW inside the compensated region, and the catch (`:1514`) calls `undoRenameTrddFile`. The two
comments that used to contradict each other now agree, and the code says so explicitly:

> So the failure is RAISED, not swallowed: `stageMovedFile` REPORTS it (it used to swallow it HERE, which is
> what made this compensation unreachable for the one failure it was written for), and the throw below lands
> in the catch that reverses the rename.

The compensation is now reachable for the failure it was written for. The review's instruction — "the fix
must settle it rather than assume" — is met: the code settles the question by REPORTING the failure and
letting the caller decide, and the caller treats it as fatal.

### Defect 3 — STALE COUNT in `TRDD_V1_FILENAME_RE` (`lib/pillar/kinds.ts`) — **CLOSED**

The defect: the comment said "Ten of these exist and three carry live frontmatter". Current text
(`lib/pillar/kinds.ts:120-121`):

> v1 — TRDD-<uuid|8hex>-<slug>.md, no timestamp segment. SEVEN of these exist and ALL SEVEN carry live
> frontmatter (measured 2026-10-20 over `design/`); matching only v2 made every one invisible to the store.

**Independently re-measured** by enumerating every filename under `design/{tasks,proposals,archived}` that
matches the v1 shape and is not v2:

```
design/archived/TRDD-ef0c6c0a-0712-4506-9f6b-57bcfee2b22e-r21-aio-compliance-audit.md
design/archived/TRDD-c7a81642-66ca-4e4e-bef1-0bb81c184984-role-plugin-or-hibernate.md
design/archived/TRDD-eac02238-7f2a-498f-92d4-e30d4688607b-ledger-per-op-audit.md
design/archived/TRDD-70a521d9-5641-4a11-975f-2ca6f5bd9b0c-remove-rag-memory.md
design/archived/TRDD-7123d51a-9da8-4886-a000-af6359f08e1e-subconscious-self-change-tracker.md
design/tasks/TRDD-d46b42e9-52fa-4f04-9be5-2fb4131fcdd1-jsonl-session-browser.md
design/tasks/TRDD-b02f376b-85d8-4f7d-a303-26e9050c4cb1-manager-user-scope-writes.md
```

**Seven**, and a `grep -c '^trdd-id:'` on each returns **1** — all seven carry live frontmatter. The comment
now matches the corpus on both counts.

### Observation 4 — TWO GRAMMARS IN ONE FILE (not a defect, a maintainability risk) — **CLOSED**

The review noted the v2/v1 filename grammar lived in TWO places with different regexes
(`TRDD_V2_FILENAME_RE` plus an inline v2 pattern inside `splitTrddFilename`, plus a third inline v1 pattern,
plus a "v2-SHAPED but not v2-matching" guard), so a divergence would make `trddIdFromFilename` and
`splitTrddFilename` disagree about the same filename.

**Current code** derives every pattern from ONE source. `lib/pillar/kinds.ts:107-113`:

```ts
const TRDD_V2_STAMP = 'TRDD-\\d{8}_\\d{6}[+-]\\d{4}-'
const TRDD_V2_FILENAME_RE = new RegExp(`^(${TRDD_V2_STAMP})([A-Za-z0-9]{8})-(.+)\\.md$`)
const TRDD_V2_SHAPE_RE = new RegExp(`^${TRDD_V2_STAMP}`)
const TRDD_V1_FILENAME_RE = /^(TRDD-([0-9a-f]{8})(?:-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})?-)(.+)\.md$/i
```

Both consumers (`trddIdFromFilename` at `:135-141`, `splitTrddFilename` at `:196-208`) now match the
SAME constants; the split reconstructs the v2 prefix from the captured groups (`v2[1] + v2[2] + '-'`) rather
than carrying a look-alike copy. The only pattern not literally shared — the v2-shape guard — is built from
the same `TRDD_V2_STAMP` string, so it cannot drift either.

## 3. Focused test — passes

Command (run from the worktree root):

```
bash scripts/with-node.sh npx vitest run tests/unit/trddgrep-set-title-rename.test.ts
```

(`yarn vitest` is not a script in `package.json` — the test script is `yarn test` -> `vitest run`; the
direct `npx vitest run <file>` form was used to scope to the one file.)

Result — **10/10 passed, exit 0**:

```
✓ tests/unit/trddgrep-set-title-rename.test.ts (10 tests) 148566ms
  ✓ renames the file to the new title's slug, keeping the stamp and id verbatim
  ✓ the BODY H1 follows the new title — the three statements of the title are one unit
  ✓ an author's own PROSE heading is left alone — it is not a mirror of the title
  ✓ a v1-era card (no stamp) renames while keeping its v1 name SHAPE
  ✓ the card is still found by its id after the rename
  ✓ the rename is staged as a RENAME by git, so the history follows the card
  ✓ the CLI prints the NEW path
  ✓ a NON-title set renames nothing
  ✓ a colliding target name is REFUSED and nothing changes
  ✓ a card in archived/ still refuses `set` outright — the rename is not a way around it

Test Files  1 passed (1)
     Tests  10 passed (10)
  Duration  163.03s
```

The card's `## Approval log` claims "10 cases, each neuter-verified" — the count matches (10 `it(` blocks
in the file).

## 4. Lint and type-check — clean

```
bash scripts/with-node.sh npx eslint lib/trdd-store.ts lib/pillar/kinds.ts     -> no output, exit 0
bash scripts/with-node.sh npx tsc --noEmit                                     -> no output, exit 0
```

Lint was scoped to the two implementation files; the type-check was project-wide.

## 5. Unresolved follow-ups

### F1 (material) — `52debe7e2` is missing from `implementation-commits:`
Detailed in §1. The card names two repair commits and one docs commit, but not the commit that FIRST landed the
feature (`52debe7e2`, 2026-10-20 18:20:02 +0200), which is an ancestor of HEAD and touches exactly the four
files named in the task. The field's stated job — tracing a later bug back to the TRDD that introduced it —
is weakened: the reverse lookup from the card skips the root, and a search on the feature's own text leads to
a commit the card does not claim. **Suggested fix (NOT applied — verification-only pass):** add
`52debe7e20d76f900241cf834f83b992c523dfec` to the list. Note the commit-discipline rule's own constraint —
a commit's own SHA must be recorded in a FOLLOW-UP commit, never inside itself — so this edit belongs in its
own commit, not in any of the four listed.

### F2 — the `trddgrep edit` gap is real, recorded in code, and still open
Deliberately out of scope for this fix and named in the code so the next reader does not assume the invariant
is corpus-wide (`lib/trdd-store.ts:1446-1452`):

> NOT ENFORCED ON THE `edit` VERB — a KNOWN GAP … `trddgrep edit` can rewrite a body H1 (or anything else)
> and does not rename the file, so a card edited that way can carry a heading that disagrees with its
> filename. Widening the rename to `edit` is a SCOPE CHANGE beyond this fix (an `edit` may touch any line,
> and deciding which of those is "the title" is a different question).

Confirmed still present at HEAD: the rename is implemented in `setTrddField` only. A card whose H1 is edited
via `trddgrep edit` can end up with a heading that disagrees with its filename. This needs its own TRDD if
it is to be closed — it is a distinct question from this card's scope.

### F3 (housekeeping) — the card is still `column: dev`
The card sits at `column: dev` / `status: tasked` (`updated: 2026-10-21T05:25:38+0200`) with the code
landed, the defects closed and the tests green, but with no acceptance checklist on the card
(`grep -n '^- \['` returns nothing — the card has no `- [ ]` boxes at all). Under the checklist-gated
completion rule, a card may sit in a terminal column only when its bottom checklist exists and every box is
ticked; this card has no checklist, so it cannot yet pass that gate as-is. It needs either the checklist added
and ticked, or an explicit ruling that this card is exempt from the gate. Also worth noting: the `## Approval
log` entry dated 2026-10-20T16:45:00+0200 describes the ORIGINAL fix, while the three follow-up commits
landed on 2026-10-21 — the card has no log line describing those.

## 6. Commands run, verbatim

```
git log -1 --format='%H %s' <each of the four SHAs>
git merge-base --is-ancestor <each of the four SHAs> HEAD
git show --stat --format='%h %s' <each of the four SHAs>
git show ce0b192db -- lib/pillar/kinds.ts
git show 96c5b95a -- lib/trdd-store.ts
git log --oneline --all --grep='SZZTVPJF'
git log --oneline -20 -- lib/trdd-store.ts
bash scripts/with-node.sh npx vitest run tests/unit/trddgrep-set-title-rename.test.ts
bash scripts/with-node.sh npx eslint lib/trdd-store.ts lib/pillar/kinds.ts
bash scripts/with-node.sh npx tsc --noEmit
node /tmp/measure-corpus.mjs        # corpus partition, own script
node /tmp/measure-40b.mjs          # id-prefixed H1 by id shape
node /tmp/measure-other.mjs        # id-prefixed H1 shape enumeration
find design/tasks design/proposals design/archived -name 'TRDD-*.md' -type f | grep -E '<v1 shape>' | grep -vE '<v2 shape>'
```

The three measurement scripts are throwaway files under `/tmp`, written via `fastedit create`; they read the
repo only.

## 7. What was NOT verified

- **The full test suite** was not run — only the one focused file. The repo's other suites are untouched by
  this pass, and a full run is a multi-minute operation outside a verification-only scope.
- **The neuter-verification claim** ("each neuter-verified") was NOT re-run. Neutering each of the 10 guards
  would require editing the test file, which this pass is forbidden from doing. The claim is inherited from the
  card and the commit messages, not re-measured here.
- **The behavioural claims in the code's WHY-comments** (e.g. that `git add -u` cannot stage an untracked
  path; that a `git mv` stages the index entry rather than re-reading the working tree) were read, not
  independently reproduced.
- **`52debe7e2`'s own diff** was read but its three defects (per `96c5b95a7`) were not re-introduced to
  confirm the repairs; the repairs were confirmed by reading the current code and by the passing test.
- The card's `## Review disposition` figures (366/259/137/3, 765 cards) were measured on a 2026-10-20
  corpus; the corpus has since grown to 766 cards and the current docstring (367/259/137/3, 766) matches
  TODAY's corpus exactly.
