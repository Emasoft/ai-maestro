# Wave-4 worker brief (shared by every worker; read in full)

RULE 1: work ONLY on the one card named in your prompt. Do not resume other work.

## Where you work
- You run in your OWN git worktree (isolation: worktree). Write ONLY inside it, and /tmp.
  Never cd to the main checkout, never `git -C` another path, never stash, reset, checkout or clean.
- Do NOT commit, push or merge. The main session commits by file name after reviewing your diff.
- Tests must NEVER write the developer's real home: no real ~/.aimaestro, ~/agents, ~/.claude.
  Redirect HOME to a /tmp dir in vi.hoisted before imports when a code path resolves homedir().
  Never "prove a test catches the bug" by removing such a redirect.

## Tools (the user's rules)
- Read: `tldr body "<file>" --from A --to B -f text`; locate by meaning: `jgrep "<what it does>" <dir>`;
  triage many files: `node ~/.claude/skills/quicksilver/scripts/qs.mjs filter|find ...` (lead, not evidence).
- Write: `fastedit edit <file> --snippet ... --replace <symbol>` then `fastedit diff <file>`.
  If fastedit hangs or refuses after its retries, you MAY use the Edit tool; say so in the report.
- Node 22: prefix commands with `bash scripts/with-node.sh` (e.g. `bash scripts/with-node.sh npx vitest run <file>`).
- zsh does not word-split `$var`; pass file lists with xargs.

## Done means
1. Read the card in full first (`tldr body` on the card file). Write the acceptance you derive from it
   at the top of your report BEFORE coding.
2. Smallest correct fix at the root cause, with a WHY comment at the change site.
3. A focused test that FAILS with the fix removed and PASSES with it. Record that neuter run.
4. `bash scripts/with-node.sh npx tsc --noEmit` clean; `bash scripts/with-node.sh npx eslint <changed files> --quiet` clean;
   the touched test files plus any test file that imports the changed module pass.
5. Do not edit the card itself; list the boxes you believe are met, with evidence, in the report.
6. Anything that needs an owner decision: leave the code unchanged and list it under NEEDS OWNER.

## Reporting
- Write the report to ~/ai-maestro/reports/workers/<YYYYMMDD_HHMMSS+zzzz>-<CARD>.md
  (absolute path; the only write allowed outside your worktree). Include your worktree path and branch.
- Return ONLY: "[DONE/FAILED/DEFERRED] <CARD> - <one-line result>. Report: <path>". Max 2 lines.
