# agent-helper.sh _aim_auth_cfg_path subshell trap fix (TRDD-X5MVYUTO)
- Fix: chain existing EXIT trap only when BASH_SUBSHELL==0; in a subshell install `_aim_auth_cleanup` alone. WHY comment at change.
- BASH_SUBSHELL on /bin/bash 3.2.57(1)-release: `$(echo $BASH_SUBSHELL)` printed 1. PATH bash is 5.3.20.
- New test in tests/unit/cli-secrets-off-argv.test.ts runs under /bin/bash and PATH bash; asserts `[ID]` and PARENT_TRAP exactly once, at end.
- Neuter (-gt 0 -> -gt 99): lines changed: 1; red: "agent-helper.sh _build_auth_args inside $(...) does not run the parent EXIT trap in the subshell" (1 failed, 2 passed); cmp restore vs /tmp copy OK.
- Final: vitest 3 passed; bash -n ok.
