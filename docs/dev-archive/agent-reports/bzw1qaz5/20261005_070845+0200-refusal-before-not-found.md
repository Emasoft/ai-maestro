# refusal before not-found (TRDD-BZW1QAZ5)
Changed: app/api/agents/[id]/metadata/route.ts (PATCH, DELETE), services/headless-router.ts (PATCH, DELETE result mapping; DELETE pre-check now always 403), tests/unit/headless-agent-mutations-authorization.test.ts (+1 PATCH, +1 DELETE case).
Mapping order: result.denied ? 403 : not-found ? 404 : 400. Comments updated at each site.
Pre-check test: skipped, the file uses the real authorize (not mocked); not feasible without a new mock.
Checks: tsc 0 lines; vitest 2 files 37+ pass (see below); ledger count of target id 4 before and after.
Neuter: reverted headless-router.ts to HEAD (both sites) -> the two new cases went red (PATCH and DELETE "a refusal whose reason contains not found is still 403"); restored, cmp identical.
Tools: assembled files in /tmp from tldr body ranges, written with fastedit create --force; no python/sed/Edit/Write.
