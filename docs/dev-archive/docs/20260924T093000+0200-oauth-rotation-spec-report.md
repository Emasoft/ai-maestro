# OAuth rotation and chore handover spec — worker report

Created: `~/ai-maestro/design/specs/oauth-rotation-and-chore-handover-spec.md`

## Source

Read `docs_dev/20260924-oauth-handover-spec-brief.md` in full. Every clause (ownership,
M1-M9, D1-D8), the two verbatim owner-ruling quotes, the setup-token constraint, and the
two OPEN pending-decision items (M1 lock replacement, SWITCH==SAFE hysteresis) are
represented in the spec. No clause value or decision was invented; every server-side file
path the brief did not name is marked `path OPEN` in the cross-repo map rather than
guessed.

## Format

Mirrored `design/specs/baseline-github-rulesets-spec.md`: same frontmatter key set
(`spec`, `spec-version: 1.0.0`, `status: normative`, `created`/`updated` in
`%Y-%m-%dT%H:%M:%S%z`, `maintainer: ai-maestro`, `project-id: ai-maestro`,
`implementations`), same per-clause shape (id, text, rationale, implementer side(s),
status AGREED/OPEN). Family prefix `ORH-` (18 clauses, ORH-1..ORH-18), each cross-
referenced to its original letter+number (M1, D4, etc.) from the brief. Added the
"Cross-repo implementation map" table the brief requested. `<DATA>` used in place of the
janitor plugin data home path per the task's no-home-path constraint.

## Verification

- `specgrep --design-dir design lint` — exit 0, no findings against the new file.
- `specgrep --design-dir design validate` — exit 0, no findings against the new file.
- `bash scripts/with-node.sh npx vitest run tests/governance` — exit 1 overall: **1 test
  file failed, 60 passed (61 files); 1 test failed, 645 passed (646 tests)**.
  - The failing test is `tests/governance/enforcement-coverage.test.ts`, which shells
    out to `python3 scripts/aio-gate-coverage.py` and asserts its exit code is 0; it
    returned 1, unrelated to specs content (no mention of the specs directory or spec
    census in its assertion or output).
  - `tests/governance/specs-in-sync.test.ts` — the test that does census the specs
    directory — **passed** (1 test, 144ms).
  - No test failure is attributable to the new spec file.

## Addendum (mid-task coordinator messages)

Two follow-up messages arrived from the coordinator after the initial write:

1. A third verbatim owner quote (vault-migration ruling) plus five new clauses
   (V1-V5, `ORH-19`..`ORH-23`) about replacing keychain slot storage with a shared
   `<DATA>/oauth-rotator/vault/slots-vault.json` vault file. Added as a new "## Vault
   migration clauses" section after ORH-10, with the quote appended to "Owner rulings".
   An in-flight Edit briefly left a stray placeholder line in the owner-rulings block;
   caught and removed before the adversarial review ran.
2. An update resolving V3's OPEN item: the `-livebak` mirror also moves into the vault
   as a `live_snapshot` entry, migrated from the keychain "Claude Code-credentials-livebak"
   item like any slot, making "Claude Code-credentials" the only keychain item touched.
   Folded into ORH-21 (status flipped to fully AGREED) and into the "F1" known-defect
   bullet, which now cites `live_snapshot` instead of "the janitor reads the primary
   credential directly".

The cross-repo implementation map gained rows for ORH-19..ORH-23 (ai-maestro-side cells
again marked `path OPEN` where the brief named only the janitor-side file or none). The
`updated:` frontmatter field was bumped. An adversarial review fork (spawned after the
first write, before the addenda arrived) found ORH-9's rationale asserted an unstated
decision ("...becomes stale policy and is removed") not present in the brief; corrected
to state only the brief's own observation.

Re-ran `specgrep lint`/`validate` (both exit 0, clean) and the two specs-census
governance tests (`specs-in-sync.test.ts`, `baseline-spec-ratchet.test.ts` — both green)
after the addenda; did not re-run the full `tests/governance` suite a second time since
its one failure (`enforcement-coverage.test.ts`, `python3 scripts/aio-gate-coverage.py`
exit 1) is unrelated to any spec file and was already confirmed as such in the first
full run.

## Second addendum — major coordinator amendment batch

A large coordinator amendment arrived (from an adversarial review), followed by two
further coordinator status-update messages that progressively resolved most PROPOSED
items to AGREED. Rather than patch piecemeal (the earlier vault-clause edit had already
produced one caught-and-fixed corruption), the file was fully rewritten once all three
messages had arrived, incorporating:

- `status: draft` in frontmatter (was `normative`); a "## Status vocabulary" section
  defining AGREED/PROPOSED/OPEN.
- Three new first-hand owner quotes (this session, verbatim) and a fourth relayed quote
  ("i leave the decisions to you..."), all copied character for character; the setup-
  token bullet relabeled explicitly as a paraphrase, not a quote.
- ORH-2 (M1) rewritten: scoped to the actually-measured primitive (flock(2) interop on
  one file), with three new OPEN follow-through clauses ORH-24/25/26 (lock ordering,
  holder-child liveness signal, Linux untested) — then, per the final coordinator
  message, ORH-2 itself flipped to AGREED (the owner's delegation quote authorized
  superseding the 2026-07-17 internal-lock ruling).
- ORH-3 (M2) rewritten with the final lease-length formula
  (`max(150s, 2.5 × cadence)`) and a single dedicated lease lock (replacing the
  original per-chore-lock wording); new ORH-27 (M2-bis, lease-decides/liveness-
  advisory, CAS fallback dropped as moot).
- ORH-6 split into ORH-6 (threshold values, unchanged) and new ORH-28 (read cadence,
  filename, fallback logging).
- ORH-9 (M9) updated with the denial-trips-immediately / 3-consecutive-timeout / 600s
  cooldown split, and the primary-read fact narrowed to OPEN with the two-part gating
  condition (post-refresh watcher AND a LaunchAgent-context read, not just the one
  interactive-session read measured so far).
- ORH-10 (M8) gained three edge-case sentences (failed live read at switch, null
  expiresAt handling, mirror-only-into-existing-entries).
- ORH-21/ORH-22 (V3/V4): fixed a cross-reference gap an adversarial review caught —
  ORH-21 pointed at ORH-22 for the livebak-to-`live_snapshot` migration, but ORH-22's
  text never actually named the livebak item; ORH-22 now explicitly includes it.
- ORH-13 (D3) gained the `/model`-vs-rotator parameter distinction plus a parity-report
  citation; ORH-16 (D6) now states it is a server-side addition, not a parity
  alignment; ORH-17 (D7) gained the schedule-only-never-feeds-decision fact plus a
  second file citation (`scripts/daemon.py:2066`); new ORH-29 (D7-bis, triggered-tick
  constraints).
- Four new clauses ORH-30..33 (R1 daemon residency, R2 capability-stamp versioning
  with the concrete `<side>-capabilities.json` mechanism, R3 hand-back paths, R4 env
  overrides), and two new clauses ORH-34/35 (VER-1 verification standard with its
  daemon-first/server-blocked-on-boot note, and the janitor's work order) — all
  AGREED per the final coordinator message.
- Cross-repo map extended with rows for every new clause; home paths replaced with
  `<CONTROL>`/`<DATA>` placeholders throughout (including in ORH-2's lock paths).

Two adversarial review rounds ran against this file during the session (both via
`subagent_type: fork`, zero tool calls, per the gate). The first caught an invented
decision in ORH-9's rationale ("...and is removed") not present in the source — fixed.
The second caught the ORH-21/ORH-22 cross-reference gap described above — fixed in this
rewrite. A third review was spawned after this rewrite; see the final report line for
its outcome once available, or note if the task closed before it returned.

Re-ran `specgrep lint`/`validate` (exit 0, clean) and the full `tests/governance` suite
after the rewrite: same result as the first full run — 645/646 tests pass, 60/61 files
pass, the one failure is the pre-existing, unrelated `enforcement-coverage.test.ts`
(`python3 scripts/aio-gate-coverage.py` exits 1); `specs-in-sync.test.ts` is among the
60 passing files.

## Third review round and final fix

The review fork spawned after the full rewrite found one substantive issue: ORH-9's
Status line mixed an AGREED verdict (the latch class split, denial/timeout/cooldown
rule) with a separate OPEN fact (whether both sides can read the primary item
directly) in one clause, which the spec's own "Status vocabulary" section says to
avoid by splitting into separate clauses (the exact pattern ORH-6/ORH-28 already
demonstrate). Fixed by extracting that OPEN fact into a new clause, ORH-36, added the
cross-repo map row for it, and left ORH-9 with a single AGREED status plus a
cross-reference. The review's other three findings (stale "mirror"/"stale policy"/
"compare-and-swap" leftover text, and drifted `ORH-N` cross-references) were checked
directly with grep against the file and found NOT present — the one "compare-and-swap"
mention remaining is the intentional sentence explaining it was dropped, and
`ORH-1`..`ORH-35` (now `ORH-36`) all resolve with no gaps or dangling numbers.

Re-ran `specgrep lint`/`validate` (exit 0, clean) and the two specs-census governance
tests (`specs-in-sync.test.ts`, `baseline-spec-ratchet.test.ts` — both green) after this
final fix.

## Fourth review round and final fix

A follow-up review on the ORH-9/ORH-36 split found ORH-36's `Implementer side(s)` line
named only the daemon while its own Text framed the fact as a joint "whether both sides
may read..." claim, and the cross-repo map row already carried a real (non-`n/a`)
ai-maestro column entry — inconsistent with a daemon-only implementer. Fixed by naming
both maintainers as implementer and adding a sentence noting the two currently-blocking
measurements are janitor-specific while a server-side equivalent is not yet named. Final
`specgrep lint`/`validate` (exit 0) and the two specs-census governance tests (both
green) re-run after this fix.

## Scope discipline

Only the one file above (plus this report) was written/edited across the whole task. No
other file was touched, no TRDD was created, no git operations were performed.
