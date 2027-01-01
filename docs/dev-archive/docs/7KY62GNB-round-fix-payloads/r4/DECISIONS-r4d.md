# r4d decisions (advisor, 2026-10-23, after review of r4c brief + 9d4401996)

1. D2 gate (BLOCKER): `ps -eo pid,lstart,command > snap`; every `claude` process lstart > J install timestamp, else restart. USER action (~29 sessions).
2. Trigger re-anchor: C1 is NOT J-gated (C1 index in <slug>/pillar-index/, untouched by 3.8.13 hook). DROP r4c step 4 (C1 box). J gates (i) D2 and (ii) the first plugin release that WRITES a LOCAL card into <slug>/design. Rewrite J box 5 accordingly. Correct pending plugin-session message and user-report item ("J must precede C1 publish" is WRONG).
3. E split conditional on measurement (a): does default trddgrep (project root, no --design-dir) at 8cf05ee list a slug-only card? Lists -> no E-read card, E refuse-only after D2. Not -> new E-read card, sibling of C1, before D2.
4. D3 NOT split. Remove server endpoint from D2 box 1 (trddgrep + janitor trdd_files() suffice). D3 stays backburner; add one line: until it lands, dashboard shows no LOCAL cards after D2.
5. J dual-root precedence: IN-TREE wins on conflict; on differing bytes log one distinct line naming both paths (not "human must resolve").
6. Janitor rule-text LOCAL-path correction (trdd-design-tasks.md, janitor-footprint.md) goes into J's issue (update, not deletion; ruling 3 not triggered). C9 keeps retirement/handover.
7. Other machines: J's issue proposes reverse move with refuse-on-conflict. E states the limitation until it ships. D2 on this machine stays manual (slug holds BAXXIG0J -> conflict).
Measurement (b): at 8cf05ee where does a LOCAL-scope create write? If <slug>/design, trigger live today -> J urgency + user report.
Process: <=1 new card; review round 2 of 2; residue -> parent STATE via worker; ROUND2-NOTES gets "already true at 8cf05ee, not measured at c74c84b".

## Measurements (scratch project + fake HOME, plugin 8cf05ee via git archive, node 26 -> walk fallback)
(a) default `trddgrep` from project root lists ONLY design/ (PROJAAAA). A slug-only card (SLUGAAAA) and an in-tree
    .claude/local/design card (INTRAAAA) are BOTH absent (rc 1 on search). Positive control: --design-dir <slug>/design
    lists SLUGAAAA. => default listing has no LOCAL discovery at all, in-tree or slug. LOCAL read by scope is C7
    (`--scope local`), already planned. => NO E-read card. D2 box 1 uses `--design-dir <slug>/design`.
(b) write path: kinds.ts:368 corpusRootFor(designDir,kind,'local') -> in-tree .claude/local/design; NO caller passes
    'local' at 8cf05ee (trdd-store.ts:125, cli.ts:231). `new` writes into whatever designDir resolved, so only an
    explicit `--design-dir <slug>/design new` writes a slug LOCAL card today. Trigger NOT live by default.
    First default slug write = C5 `new --scope local` (+ C7 read) once corpusRootFor('local') points at the slug.
    => corpusRootFor 'local' retarget moves from E to C5 (first caller to pass a scope); the "not published before J
    installed" box moves from C1 to C5. E = refuse in-tree + drop kinds.ts:431 + drop C3's in-tree root, after D2.
