# Inventory tests updated (TRDD-BZW1QAZ5)

- headless-handler-auth-ledger.test.ts: UNGUARDED_LEDGER = handlers with no auth call of their own; ledger may only shrink. Removed 5 entries (GET/POST/DELETE creation-helper/session, GET creation-helper/response, GET creation-helper/raw-materials). Failure was exactly those 5. No counts pinned.
- agent-route-authorization-coverage.test.ts: COLLECTION_UNREVIEWED = collection routes that mutate without an authorization step (debt ledger). Removed 'creation-helper/session/route.ts' (3 -> 2 entries: kill, health). Failure was exactly that entry. Its prose comment still says "two creation-helper entries (kill, session) undecided" - now stale, left untouched per "change nothing else".
- Results after edit: ledger 5/5, coverage 12/12, headless-weaker-handlers-authorization 115/115, creation-helper-routes-owner-only 12/12.
- Neuter: re-adding GET creation-helper/response to ledger -> 1 red naming that entry; re-adding session/route.ts to coverage -> 1 red, diff names it. Both undone.
- Incident: fastedit undo on the ledger after the neuter restored an OLDER backup (stale pre-HEAD content). Repaired by rebuilding from `git show HEAD:` minus the 5 lines via fastedit create --force; final git diff shows exactly the 5 deletions, cmp-verified.
