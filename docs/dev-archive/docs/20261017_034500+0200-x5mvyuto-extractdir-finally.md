# TRDD-X5MVYUTO F5 - importAgent extraction dir (services/agents-transfer-service.ts)
Exit paths before fix (line numbers pre-edit): dir removed ONLY at foreign-approval 202 (~753), success (~1132), catch (~1161).
NOT removed: 400 missing manifest (~659), 400 missing registry (~674), 400 no name, 400 bad uuid, 409 name conflict, 400 workdir rejected, 500 stage-failure return in foreign path (staging catch). Fix covers all.
tempDir not used after return (only read inside function; result has no path). Fix: mkdtemp 'aimaestro-extract-' + chmod 0700, one finally rmSync.
Tests: 4 pass in tempfile test (added missing-manifest test; others updated for 2 mkdtemp calls); 7 files/161 tests pass across all importAgent drivers; tsc 0 lines; eslint --quiet 0 lines.
Neuter (delete finally rm): lines changed 1 (-1), 4 red (all 4 tests), restored cmp OK.
Edit tool used for test file (fastedit cannot target `it` bodies); fastedit for service.
