# TRDD-8J8J174D box 1 - toml-preview owner gate
- route.ts: enforceSystemOwner first statement of GET (before path check and heartbeat); HOME-unset now 500, /tmp fallback removed.
- tests/unit/toml-preview-route-auth.test.ts: 4 cases, 4 pass. Guard NOT mocked (real authenticateFromRequest for refusal cases); only owner identity (positive control, HOME cases) and heartbeat are spied.
- Neuter 1 (remove `if (authErr) return authErr`): red = no-credential 401, invalid-bearer; positive control + HOME stayed green. Neuter 2 (remove HOME 500 return): red = HOME-unset case only. Restored byte-identical (cmp).
- tsc --noEmit exit 0, 0 lines; eslint --quiet exit 0, 0 lines. Raw outputs: run.txt neuter1.txt neuter2.txt tsc.txt eslint.txt in this folder.
- Not committed.
