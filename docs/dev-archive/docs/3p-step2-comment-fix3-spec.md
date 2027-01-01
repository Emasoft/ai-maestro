# Step 2.2/2.3 fix 3 — comment corrections only (TRDD-7KY62GNB)

Rationale (one sentence): two comments claim more than the code does, and one quote is a paraphrase in quote marks.
COMMENT/DOCSTRING EDITS ONLY. No code logic, no test changes.

Files you own: ~/ai-maestro/lib/pillar/index-db.ts and ~/ai-maestro/lib/pillar/state-dir.ts. Nothing else.

## index-db.ts, the comment block inside attempt() just above `const stamp = db.pragma('application_id'...` (around lines 746-753)
Replace the whole comment block (from "THE STAMP IS READ BEFORE ANYTHING WRITES" through "...pre-existing and NOT changed here.") with exactly:

      // THE STAMP IS READ BEFORE ANYTHING WRITES. applyPragmas sets journal_mode = WAL, which is
      // persistent, so a foreign index at OUR schema version is declined before this binary touches its file.
      // That refusal covers a foreign stamp at EXACTLY our schema version only: equal version and a different
      // stamp = a different builder. A NEWER version belongs to a newer tool: it falls through to migrate(),
      // which refuses it with `downgrade` (never healed, see NEVER_HEALED). Its rows and schema are untouched,
      // but applyPragmas has already switched its journal to WAL; that write is pre-existing and NOT changed here.
      // An OLDER version is this lineage's past: MIGRATIONS is append-only, so every schema bump changes
      // SCHEMA_DIGEST, and refusing an older stamp would strand every index at the first schema change.
      // It is migrated below and re-stamped.

Keep the same indentation as the surrounding code (6 spaces). Change nothing else.

## state-dir.ts
1. Docstring line (around line 22) `d. otherwise -> <XDG_CACHE_HOME or <home>/.cache>/3-pillars/pillar-index`:
   change `<XDG_CACHE_HOME or <home>/.cache>` to `<absolute XDG_CACHE_HOME, else <home>/.cache>`. Keep the column alignment.
2. Replace the two comment lines just above `const cacheRoot = ...` (the "XDG Base Directory spec: ..." line and the
   "A relative value would resolve..." line) with exactly:

  // XDG Base Directory spec: "All paths set in these environment variables must be absolute. If an implementation
  // encounters a relative path in any of these variables it should consider the path invalid and ignore it."
  // So a relative XDG_CACHE_HOME falls back, while a relative index-dir override THROWS: XDG_CACHE_HOME is
  // desktop-wide and set by something other than this tool, the overrides are set on purpose for this tool only.

Keep the existing indentation (2 spaces).

## Tools (mandatory)
- Read: `tldr body "<file>" --from A --to B -f text`. Locate: `jgrep` or plain grep for exact strings.
- Write: `fastedit` only, then `fastedit diff <file>`. Never Edit/Write/sed -i/heredoc on these files. If fastedit refuses after retries, stop and report the refusal verbatim.
- quicksilver (`node ~/.claude/skills/quicksilver/scripts/qs.mjs`) is not needed here (files are small).

## Checks
- `bash ~/ai-maestro/scripts/with-node.sh npx tsc --noEmit > /tmp/fix3-tsc.txt 2>&1; echo exit=$?` — read the whole file.
- `bash ~/ai-maestro/scripts/with-node.sh npx vitest run ~/ai-maestro/tests/unit/pillar-state-dir.test.ts ~/ai-maestro/tests/unit/pillar-index-builder-stamp.test.ts > /tmp/fix3-vt.txt 2>&1; echo exit=$?` — read the FILE count (2) and test count.
- `git -C ~/ai-maestro diff -- lib/pillar/index-db.ts` and paste the hunk for the comment into your report; `cat` the changed region of state-dir.ts (untracked) into your report.
