# TRDD-X5MVYUTO crash-guard follow-up
- Added renderRedacted to lib/redact-secrets.mjs; server.mjs uses it for both console sinks and both logEntry strings (redactSecrets import replaced; Edit tool used for server.mjs/test, fastedit create --force for the lib).
- Added inspect-form AID_AUTH pattern (after AID_AUTH=); header lists shapes + NOT covered.
- OAuth prefixes: none found in code. lib/oauth-rotator/network.ts:201,280,416 treat accessToken/refreshToken as opaque. sk-ant-oat01 appears only as a fake in tests/unit/oauth-rotator-safe-storage.test.ts:272; sk-ant- generic only in scripts/tailscale-skill/.../mac-security-audit.sh:72. No pattern added, no test (n).
- Tests j,k,l,m added (13 total in file).
- Neuter (i): catch rethrows, lines changed: 4 -> red: "renderRedacted returns the fixed fallback when render throws" only. The Proxy test (l) stayed green: util.inspect does not throw on that Proxy in this Node (inspect does not trigger traps with showProxy default), so l does not pin the guard.
- Neuter (ii): delete inspect-form pattern, lines changed: 1 -> red: "redacts the util.inspect form AID_AUTH" only.
- Both restored (cmp vs backup identical).
- Checks: vitest 2 files 20 tests exit 0; node --check exit 0; tsc exit 0 (0 lines); eslint --quiet exit 0.
- git status: M CLAUDE.md (pre-existing), M lib/redact-secrets.mjs, M server.mjs, M tests/unit/redact-secrets.test.ts.
