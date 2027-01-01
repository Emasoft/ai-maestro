# Step 4 — migration DRY RUN (nothing moved)

Generated 2026-09-13T18:31:47+0200 at f82acae9e. Source: 9 local corpora under the Claude projects dir.
22 cards: 9 in tasks/, 13 in archived/, 0 in proposals/ or refused/.

## Slug resolution — coverage 100%, NOT a sample

Every jsonl in every slug carries a "cwd" (658/658, 775/775, 668/668, ...). The
recorded "7/9 resolved" was an instrument defect (a head -200 sample), now refuted.
Each slug collapses to exactly ONE main checkout via `git worktree list --porcelain`.
ai-maestro recorded 4 cwds: the root plus 3 worktrees that NO LONGER EXIST on disk;
they drop out rather than orphaning a card. The janitor recorded 3: the root plus two
subdirectories, which collapse to the root.

## Destination roots

| cards | destination root | .claude/local gitignored? |
|---|---|---|
| 8 | ~/Code/AI-MAESTRO-JANITOR/ai-maestro-janitor | no-.gitignore-entry |
| 4 | ~/Code/AgentlensPro | gitignored |
| 2 | ~/Code/AI-MAESTRO-PLUGIN/ai-maestro-plugin | no-.gitignore-entry |
| 2 | ~/Code/AI-MAESTRO-MAINTAINER-AGENT/ai-maestro-maintainer-agent | no-.gitignore-entry |
| 2 | ~/Code/AI-MAESTRO-AUTONOMOUS-AGENT/ai-maestro-autonomous-agent | no-.gitignore-entry |
| 1 | NOT-A-GIT-REPO:~/Code/EMASOFT-ASSISTANT-MANAGER | NO-GIT |
| 1 | ~/Code/GHBOOK/ghbook | gitignored |
| 1 | ~/Code/AI-MAESTRO-WEBDESIGN-AGENT | no-.gitignore-entry |
| 1 | ~/ai-maestro | gitignored |

## Rows

| zone | card | destination |
|---|---|---|
| tasks | TRDD-20260904_220907+0200-BAXXIG0J-statusline-git-status-orphans-a-zero-byte-index-lock.md | ~/ai-maestro/.claude/local/design/tasks/ |
| tasks | TRDD-20260908_113744+0200-TN7FDRGW-janitor-heartbeat-cannot-report-its-own-dispatchers-death.md | ~/Code/AgentlensPro/.claude/local/design/tasks/ |
| tasks | TRDD-20260908_114048+0200-T2N1GOZ2-two-standing-rules-give-opposite-orders-on-the-review-fork.md | ~/Code/AgentlensPro/.claude/local/design/tasks/ |
| archived | TRDD-20260728_185607+0200-SS5EVA3P-memgrep-stale-schema-after-upgrade.md | ~/Code/AgentlensPro/.claude/local/design/archived/ |
| archived | TRDD-20260822_143741+0200-51K63G1I-tldr-code-fork-skill-and-fastedit-bundle.md | ~/Code/AgentlensPro/.claude/local/design/archived/ |
| archived | TRDD-20260726_103144+0200-MEMNOOP4-skip-provably-no-op-memory-chore-dispatches.md | ~/Code/AI-MAESTRO-AUTONOMOUS-AGENT/ai-maestro-autonomous-agent/.claude/local/design/archived/ |
| archived | TRDD-20260728_184217+0200-Y0XZLMQ1-memgrep-validate-reports-pending-migration-as-failed-migration.md | ~/Code/AI-MAESTRO-AUTONOMOUS-AGENT/ai-maestro-autonomous-agent/.claude/local/design/archived/ |
| tasks | TRDD-20260713_233939+0200-FJ1TAI3Y-account-roster-pages-blocked-merge.md | ~/Code/AI-MAESTRO-JANITOR/ai-maestro-janitor/.claude/local/design/tasks/ |
| tasks | TRDD-20260722_134823+0200-SYAPZXQK-memory-corpus-followups-from-consolidate-passes.md | ~/Code/AI-MAESTRO-JANITOR/ai-maestro-janitor/.claude/local/design/tasks/ |
| tasks | TRDD-20260728_183654+0200-F0XBRMDS-memgrep-pending-migration-misreported-as-failure.md | ~/Code/AI-MAESTRO-JANITOR/ai-maestro-janitor/.claude/local/design/tasks/ |
| tasks | TRDD-20260805_065556+0200-ZF9EH5W0-wikimem-lint-fix-plan.md | ~/Code/AI-MAESTRO-JANITOR/ai-maestro-janitor/.claude/local/design/tasks/ |
| archived | TRDD-20260716_031354+0200-Q3JVXN8D-server-down-pages-type-reconciliation.md | ~/Code/AI-MAESTRO-JANITOR/ai-maestro-janitor/.claude/local/design/archived/ |
| archived | TRDD-20260726_145828+0200-FN4DQ89S-retype-then-merge-amp-down-duplicate.md | ~/Code/AI-MAESTRO-JANITOR/ai-maestro-janitor/.claude/local/design/archived/ |
| archived | TRDD-20260827_020500+0200-QW7K3M2V-owner-personal-email-addresses-are-in-a-public-repo.md | ~/Code/AI-MAESTRO-JANITOR/ai-maestro-janitor/.claude/local/design/archived/ |
| archived | TRDD-20260829_223106+0200-LLICFFKW-git-guard-denies-commit-messages-containing-an-apostrophe-and-a-git-verb.md | ~/Code/AI-MAESTRO-JANITOR/ai-maestro-janitor/.claude/local/design/archived/ |
| tasks | TRDD-20260806_064821+0200-9IN0W2LC-consolidate-abstains-every-time-on-this-corpus.md | ~/Code/AI-MAESTRO-MAINTAINER-AGENT/ai-maestro-maintainer-agent/.claude/local/design/tasks/ |
| archived | TRDD-20260728_184201+0200-XKCG40L6-memgrep-validate-reports-pending-migration-as-failed.md | ~/Code/AI-MAESTRO-MAINTAINER-AGENT/ai-maestro-maintainer-agent/.claude/local/design/archived/ |
| archived | TRDD-20260805_200545+0200-K0AJWDHW-janitor-daemon-respawn-loop-on-server-owned-host.md | ~/Code/AI-MAESTRO-PLUGIN/ai-maestro-plugin/.claude/local/design/archived/ |
| archived | TRDD-20260808_120824+0200-8XDYW6NA-local-consolidate-abstains-repeatedly.md | ~/Code/AI-MAESTRO-PLUGIN/ai-maestro-plugin/.claude/local/design/archived/ |
| archived | TRDD-20260808_112145+0200-IVN9JXJ2-memory-consolidate-abstain-record.md | ~/Code/AI-MAESTRO-WEBDESIGN-AGENT/.claude/local/design/archived/ |
| archived | TRDD-20260805_193429+0200-CQXYKJP2-restart-decision-quarantine-gate.md | NOT-A-GIT-REPO:~/Code/EMASOFT-ASSISTANT-MANAGER/.claude/local/design/archived/ |
| tasks | TRDD-20260912_170828+0200-2SYT283G-migrate-ios-plugin-skills-to-user-scope.md | ~/Code/GHBOOK/ghbook/.claude/local/design/tasks/ |
