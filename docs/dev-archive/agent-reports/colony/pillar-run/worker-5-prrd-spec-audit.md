# worker-5 — prrdgrep + specgrep self-audit (READ-ONLY)

Scope: `scripts/prrdgrep.mjs`, `scripts/specgrep.mjs`, shared core `lib/pillar/{cli,kinds,environment,store,edit,edit-guard}.ts`.
Both are 4-line wrappers over `runPillarCli()` in `lib/pillar/cli.ts` — **NOT** the same
implementation as `trddgrep` (that is a separate, standalone `scripts/trddgrep.mjs`). This
matters for axis 4 below.

No file outside this report was written. Two temp fixtures were built under `mktemp -d`
(`/tmp/...`, `--design-dir` pointed at them) to exercise edit/lint against real content, since
this repo carries **no `design/requirements/PRRD.md` at all** (confirmed absent —
`find . -iname "PRRD*.md"` returns nothing repo-wide; `kinds.ts:181-182` even says so in its own
comment: *"this repo has none yet"*). All temp dirs were `rm -rf`'d after use;
`git status --short design/` was empty throughout.

## Axis 1 — MISSING FEATURES: 1 confirmed, 0 refuted

1. **CONFIRMED — `environment.ts`'s documented "agent mode" verbs do not exist anywhere in the
   codebase.** `lib/pillar/environment.ts:14-17` states as fact: *"agent — an ai-maestro agent's
   registered workdir. Adds the verbs that are IMPOSSIBLE without a live server and an AID: the
   governance writes (approve/refuse/promote/archive through the script layer) and the
   cross-scope / cross-project boards."* Grepped the whole CLI surface
   (`grep -n "approve\|refuse\|promote\|archive" lib/pillar/cli.ts scripts/trddgrep.mjs`): zero
   verbs named `approve`, `refuse`, `promote`, or `archive` exist in either. `resolvePillarEnvironment()`
   is called in exactly one place per CLI (the `env` verb) and its result (`env.mode`) gates
   **nothing else** — `grep -n "env.mode\|mode === 'agent'"` across `cli.ts` and `trddgrep.mjs`
   shows the only branch is inside `env`'s own print block (`cli.ts:174`). So "agent mode" today
   only changes what `env` PRINTS; it unlocks no verb. Moderate confidence this is aspirational
   design prose rather than a currently-broken promise (it is a module docstring, not `--help`
   output, and `--help` makes no such claim) — but as written it describes present-tense
   behaviour that isn't there. Not user-facing (no `--help` regression), so low urgency; flagging
   because a future reader of `environment.ts` will believe the gating exists.

- REFUTED (checked, not a gap): no `--min-severity`/`--rule` flags are documented or implied by
  `--help` for either tool — unlike trddgrep, whose help text advertised `--min-severity`. Zero
  promise, zero gap.

## Axis 2 — GOVERNANCE COMPLIANCE: 1 confirmed, 1 refuted

1. **CONFIRMED — `prrdgrep edit` allows a text-only change without bumping the rule's version,
   violating the PRRD rule format's own invariant.** `~/.claude/rules/prrd-design-rules.md` (IND
   base, loaded every session) states: *"**version** | edit counter, bumped on every text
   change | forward only"* and *"Editing the text bumps only the version (`S70.3` → `S70.4`)."*
   Verified live against a temp fixture:
   ```
   $ prrdgrep --design-dir $TMP/design edit G7.4 --expect "rule text." --replace "changed text."
   edited PRRD.md
   @@ line 3 @@
   -- **G7.4** — rule text.
   +- **G7.4** — changed text.
   exit=0
   ```
   The id stayed `G7.4` (version `4` unchanged) and the edit was accepted — no refusal, no
   warning. Read `lib/pillar/edit-guard.ts:191-227` (the PRRD gate) to confirm this is by design
   and not a code path I missed: it enforces *number immutability* and *forward-only version
   movement when the id line itself changes*, but has no rule requiring the version to move when
   the **id is unchanged and the text is not**. The guard's own docstring (`edit-guard.ts:1-9`)
   lists exactly what it enforces — malformed id, cross-tier duplicate number, version
   regression — and version-bump-on-text-change is not among them. Since `prrdgrep edit` is the
   sanctioned writer for PRRD.md (per `lib/pillar/cli.ts:18-22`, "the USER specified the primitive
   verbatim"), every edit through it can silently violate the rule's version-bump invariant.

2. **REFUTED — number uniqueness across G/S tiers, which the same rule doc requires
   ("`G7` and `S7` cannot coexist"), IS enforced**, both at edit time and at rest. Verified with a
   fixture carrying `- **G7.1**` and `- **S7.1**`:
   ```
   $ prrdgrep --design-dir $TMP/design lint
   ERROR PRRD.md:4   rule number 7 already declared at line 3 — numbers are globally unique across G and S
   exit=1
   ```
   Also verified the immutable-number-on-id-change refusal exists (`edit-guard.ts:212-217`, code
   read only — did not additionally spawn a live repro, to avoid burning a second write cycle on
   an already-clear code path).

## Axis 3 — SCRIPTS ALIGNMENT: 3 confirmed clean, 0 defects

1. **CONFIRMED clean — installed binaries match the repo launcher exactly.** Per the correction
   noted in the delegation ledger, compared the installed copies against `scripts/pillar-cli`
   (the shared launcher), **not** against `scripts/<name>.mjs`:
   ```
   cmp scripts/pillar-cli ~/.local/bin/prrdgrep   → identical
   cmp scripts/pillar-cli ~/.local/bin/specgrep   → identical
   cmp scripts/pillar-cli ~/.local/bin/trddgrep   → identical
   ```
   All three installed entry points are byte-identical to each other and to the repo's launcher
   (they are literally the same dispatch-on-`basename` script). No drift.

2. **CONFIRMED — every documented flag does something, verified live, not by reading:**
   `--design-dir` (redirects corpus root; tested with a real temp PRRD/spec corpus and got real
   results), `--limit N` (caps output; `--limit 3` on a 263-record spec corpus printed exactly 3
   plus a "+260 more not shown (specgrep --limit 0)" trailer; `--limit 0` printed all 263; `--limit
   -1` and `--limit abc` both correctly `UsageError` exit 2, not silently `0`-defaulted or
   NaN-swallowed — this is the exact class of bug `cli.ts:110-116`'s own comment records as
   previously present and fixed: a missing `--limit` value used to silently uncap output via
   `Number('') === 0`).

3. **CONFIRMED — exit codes follow the documented trichotomy in every case tested:**
   `list`/`show`/search-miss on a real-but-empty corpus → **1** (a real "nothing here" answer);
   `lint`/`validate` on a real-but-empty corpus → **2**, exactly matching the help text's stated
   exception ("an EMPTY corpus is a 2, not a clean"); missing/absent corpus root → **2**
   (`no PRRD corpus at … — wrong working directory, or pass --design-dir`); unknown flag → **2**
   (`prrdgrep --xyzzy` and `prrdgrep --min-severity error` both correctly refuse rather than
   folding the flag into a search pattern — see axis 4). Missing `--expect`/`--replace` on `edit`
   → **2** (`UsageError`), never a partial write. `edit` on a non-existent id → **1**. A batch edit
   was not driven end-to-end against the live repo (would require a mutation), but the
   `parseEditFlags` left-to-right batching logic was read against its own documented left-leading
   ordering rule (`cli.ts:78-88`) and matches its stated behaviour.

## Axis 4 — BUGS / ERRORS / CONFLICTS: 0 confirmed, 1 refuted (the interesting one)

1. **REFUTED — the trddgrep-class defect (a documented flag silently accepted and ignored,
   falling through to a search pattern with a misleading exit code) does NOT exist in
   prrdgrep/specgrep, and the code explicitly guards against exactly that failure mode.**
   `lib/pillar/cli.ts:183-193` has a dedicated unknown-option check whose own comment names the
   trddgrep-shaped bug by example: *"measured, `prrdgrep G1.1 --limt 5` answered 'no PRRD record
   matches "G1.1 --limt 5"' with exit 1, telling a gate that rule G1.1 does not exist because the
   gate's own flag had a typo in it"* — describing the failure mode this guard was added to
   prevent. Verified live: `prrdgrep --xyzzy` and `prrdgrep --min-severity error` both correctly
   exit **2** with `unknown option --xyzzy — see \`prrdgrep help\``, never falling through to
   search. So this is a real **axis-4 divergence between siblings** (trddgrep parses unknown
   flags permissively; prrdgrep/specgrep refuse them), but the divergence is in the SAFE
   direction — prrdgrep/specgrep are already correct, trddgrep is the outlier (owned by worker-1,
   in progress per the ledger; confirmed independently here: `trddgrep validate --min-severity
   error` on this run now returns exactly 1 finding, matching the fix worker-1 already landed).

- No other bugs, no other cross-sibling conflicts found. Everything else tested (search ranking
  by id-exact > id-prefix > text, `show` output format, `env`'s standalone/agent detection logic
  in `environment.ts` — read in full, no bugs found: it deliberately never calls `ensureAgentsDir()`,
  guards against a `workingDirectory: "/"` stale-registry row via `isPathologicalWorkdir`, and
  canonicalizes both sides of the workdir comparison via `realpathSync.native` to survive macOS
  `/var` vs `/private/var` symlinking — all correct on inspection) behaved as documented.

## Summary

| axis | confirmed | refuted |
|---|---|---|
| 1 missing features | 1 | 1 |
| 2 governance compliance | 1 | 1 |
| 3 scripts alignment | 3 clean | 0 |
| 4 bugs/conflicts | 0 | 1 |

The one actionable finding worth fixing: **PRRD's version-bump-on-text-change invariant is
unenforced by `prrdgrep edit`** (axis 2, #1) — a real gap between the shipped tool and the rule
it exists to serve, though currently untested against real content since this repo has no live
PRRD.md.
