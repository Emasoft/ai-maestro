# Impact of the 4 MANDATE-FORGED archived cards (2026-10-06)
Scratch: /private/tmp/claude-501/-Users-USER-ai-maestro/dc08e870-28cc-46f5-a017-231467a9c059/scratchpad (pl.txt, doc.txt, t2.txt, c.txt)

1. yarn pillars:lint -> exit 0 (706 documents, DAG holds); 0 findings naming the four ids.
2. yarn trdd:doctor -> exit 1: 4 error (MANDATE-FORGED x4: 2KSHY3TO Z96M8H7D W029KGVC JATF9GE4), 6 warn. Extra warn GRAPH-UNCLAIMED names W029KGVC (derived, no parent lists it) - warn only, no exit effect.
3. vitest, 30 files (the 9 named + every file grepping lintCorpus/validateCorpus/'design' in tests/unit, tests/governance + pillar-* files): 729 passed, 2 failed.
   - tests/unit/trdd-doctor.test.ts "design/ has zero ERROR-level findings": received exactly the 4 MANDATE-FORGED rows, nothing else.
   - tests/unit/pillar-grep-cli.test.ts "--min-severity error prints nothing ... EXACTLY five WARN rows": stdout was exactly the 4 MANDATE-FORGED rows instead of ''.
4. Proof: the doctor test hardcodes path.join(process.cwd(),'design') -> not re-runnable against a copy ("not provable" by re-run for the test itself); the CLI test shells the live corpus too. Both failure payloads list only the four ids, so causation is by content. Direct proof on a design copy (git archive HEAD design, four files removed): `trddgrep --design-dir <copy>/design validate --min-severity error` exit 0, empty output; live corpus exit 1.
5. Baseline: git log -5 has no "known failed" list (only 1b33c56db fix(registry)); no baseline failure set was recorded, so not comparable. The two failures are fully explained by the four cards, so no other failures observed.
