# ZD9R8LEF continuity fixture
Edited tests/unit/continuity-cli-restart-self.test.ts: added _aim_curl stub, curl shadow reads body from stdin on --data-binary @-, comments updated.
vitest 4/4 green; neuter (remove _aim_curl) 2 red/2 green; restored (cmp ok); tsc 0; eslint 0.
