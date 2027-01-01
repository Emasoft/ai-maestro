## Problem

Half 2 of C4 (TRDD-YBJCY913) box 3: the plugin's `scopeOfDesignDir` still classifies `<project>/.claude/local/design` as LOCAL (src/lib/pillar/kinds.ts:431 at 8cf05ee). Under the 2026-10-23 USER ruling LOCAL cards live only in `~/.claude/projects/<slug>/design`, and the in-tree `.claude/local/` folder now holds the PROJECT index (`.claude/local/pillar-index/`), so the branch must go — but only after D2 (TRDD-7N3XAFKS) has emptied the old in-tree design folders, and after the janitor stops moving the slug folder in-tree (C9 TRDD-B3X4SE8A carries that janitor delta).

## Scope

Plugin code: remove the `.claude/local/design` branch from `scopeOfDesignDir` and the doc-comment sentence that keeps the old layout (kinds.ts:384-389). D1 (TRDD-QMM0UIE9) keeps detecting the retired location by PATH, never by scope.

## Acceptance

- [ ] D1 reports 0 retired-location cards on this machine before the change lands. Enumerate with `find ~ <each external volume's Code root> -path '*/.claude/local/design/TRDD-*.md'`: `find` does not follow the `~/Code` symlink, so name the volume root once, not both spellings, or each project counts twice.
- [ ] `scopeOfDesignDir` returns `project` for `<project>/.claude/local/design` (the `return 'project'` fallback at kinds.ts:434, reached once the branch is removed; read from the code, measure it in the test) and `local` for `~/.claude/projects/<slug>/design`, with a test for each.
- [ ] D1 still flags a fixture card under `<project>/.claude/local/design` after the change.
- [ ] A neuter (the old branch restored) reddens the test from box 2.
