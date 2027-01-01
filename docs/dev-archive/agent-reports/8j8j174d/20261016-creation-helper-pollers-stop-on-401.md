# TRDD-8J8J174D pollers stop on 401/403
Changed: HaephestosEmbeddedView (clearInterval on 401/403), TomlPreviewPanel (pollStoppedRef), AgentCreationHelper (both /response intervals clear pollRef on 401/403; component is not imported anywhere, so untested/dead).
Other callers: AgentList, app/page.tsx, TerminalView = one-shot, no loops. Heartbeat (POST, not gated route) untouched.
Test: tests/unit/creation-helper-pollers-stop-on-401.test.tsx 6 pass; neuter each stop -> its 2 tests red, diff identical after restore. Heartbeat test still passes (11 total).
tsc 0 lines, eslint --quiet 0 lines.
