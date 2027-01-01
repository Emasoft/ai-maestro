# CLAUDE.md → project wikimem — the shared worker spec (TRDD-K8VC7J71)

You are ONE worker in a parallel migration. Read this whole file, then do only YOUR batch
(named in your prompt). Everything you need is here — do not ask questions, do not improvise
scope.

## What this is

A USER mandate: `CLAUDE.md` (2186 lines / 138 KB) rides the cached prefix of **every turn of
every session**, so its size costs `bytes × turns × sessions`, and every EDIT to it invalidates
that prefix and re-bills the whole prompt at 1.25×. The knowledge must move into the project
wikimem, where it is loaded **on demand by symptom** instead of always.

## THE ONE RULE THAT MATTERS: this is a MOVE, not a précis

The 138 KB exists because the content is **dense and load-bearing**. Every fact, every table
row, every code snippet, every "why this must be written this way" comment, every corrected
claim, every measured number, every file path, every rule id (`R20.29`, `TRDD-XXXX`) — all of it
travels. **You are re-homing prose, not summarising it.** A page that is shorter than its source
section has lost something; the only text you may drop is a sentence that exists purely to
navigate CLAUDE.md itself ("see the section below").

Corollary: preserve the *voice*. These sections carry hard-won corrections written in the first
person about specific incidents and dates. Keep them verbatim where you can.

## Your inputs

- **Source:** `~/ai-maestro/CLAUDE.md` — read ONLY the line ranges your
  prompt names (`Read` with `offset`/`limit`).
- **Destination dir:** `~/ai-maestro/.claude/project/memory/`
- **Tool:** `~/.cargo/bin/memgrep`

## How to author a page (exactly this, every time)

1. **Scaffold the frontmatter with the verb** — never hand-write frontmatter:

   ```bash
   ~/.cargo/bin/memgrep new-page \
     --path .claude/project/memory/<name>.md \
     --tier <hub|aspect|component> \
     --name <name> \
     --description "<THE RECALL SURFACE — see below>" \
     --type reference \
     [--globs 'a/**,b/**']        # hub only; the files that page owns
   ```

   `new-page` REFUSES to overwrite. If a page already exists, `Edit` it instead of re-creating.

2. **Write the body with `Edit`**, replacing the scaffold's `# <name>` heading block. Body shape,
   in this order:
   - a one-paragraph statement of what the subject IS,
   - then the migrated content, keeping the source's own sub-headings (`###`), tables, and fenced
     code blocks intact,
   - then `## See also` (see the LINK LAW section — usually you write NOTHING here; the
     orchestrator wires links),
   - then the scaffold's `## Notes and lessons learned` (MANDATORY — leave it, even empty).

3. **Validate after every page:**

   ```bash
   ~/.cargo/bin/memgrep validate .claude/project/memory/<name>.md
   ~/.cargo/bin/memgrep lint     .claude/project/memory/<name>.md
   ```

   `lint` exits non-zero only at ERROR. Fix ERRORs in your own page. Do NOT fix findings in
   pages you did not author.

## `description:` is the RECALL SURFACE — index by the QUESTION, not the answer

This field (plus `name`) is the ONLY thing `memgrep recall` ranks on. Write the words a future
session will have when it hits the problem: **the symptom, the error text, the user's phrasing** —
NOT the jargon of the solution. Slash-separated alternatives are the house style:

> `"a pipeline failed halfway and left two stores disagreeing / should I wrap this whole pipeline
> in the gate runner / my rollback test passes with the undo deleted"`

For a REFERENCE page migrated from CLAUDE.md, that means questions like *"where does ai-maestro
store X"*, *"why is my terminal duplicating characters"*, *"which marketplace does a role-plugin
install from"*. Aim for 3-5 alternatives. A description that only restates the title is useless.

## THE SCOPE GATE — run it on EVERY page, not once

`.claude/project/memory/` is **git-tracked and PUSHED**. Ask of every page:

> *"Would this be TRUE and USEFUL for a stranger who clones this repo on a DIFFERENT machine?"*

Each of these forces the content OUT of the page (report it to the orchestrator instead of
writing it):

- an absolute home path — `/Users/<name>/…`, `/home/…`, `C:\Users\…`
- a username, hostname, email, account id, or anything secret-adjacent
- "on THIS machine", "the owner decided", one box's install state

**Genericize, do not delete:** `~/.aimaestro/`, `~/agents/<name>/`, `~/.claude/` are machine-
AGNOSTIC and stay verbatim — they are the product's own layout. Only a *concrete user's* path is
a leak. If you are UNSURE, keep the fact and flag the line in your report.

## THE LINK LAW — and why you mostly do not touch it

Every wikilink is bidirectional: if A links to B, B links to A, **wired in the same edit**. You
are running in parallel with other workers, so you cannot satisfy that for a page you do not own.

**Therefore: do NOT add `[[wikilinks]]` to pages outside your own batch.** Instead, end your
report with a `LINKS WANTED:` list — `<your-page> → <other-page> — <why>`. The orchestrator wires
the whole graph in one final pass. Links BETWEEN two pages in your OWN batch you may wire
yourself, both ends, same edit.

## Hard DO-NOTs

- **Do NOT touch `CLAUDE.md`.** It is rewritten LAST, by the orchestrator, once every destination
  exists. Deleting a section before its page lands creates a state where the fact is in NEITHER
  place, and that failure is SILENT.
- **Do NOT** `git add` or `git commit`. The orchestrator commits.
- **Do NOT** create pages outside your named batch, or rename/edit the 30 pre-existing pages.
- **Do NOT** invent content, "modernise" a claim, or fix something you think is wrong in the
  source — migrate it as written and FLAG it in your report.
- **Do NOT** write into `~/.claude/projects/…` (that is LOCAL scope; the orchestrator owns it).

## What to return (≤6 lines, plus the lists)

```
[DONE] <batch-name> — N pages, validate/lint clean
PAGES: <name1>, <name2>, …
LINKS WANTED: <from> → <to> — <why>          (one per line)
SCOPE FLAGS: <page>:<line> — <what looked machine-private>   (one per line, or "none")
DROPPED: <what you did not migrate and why>  (or "nothing")
```

Return NO page content, NO code blocks, NO file dumps.
