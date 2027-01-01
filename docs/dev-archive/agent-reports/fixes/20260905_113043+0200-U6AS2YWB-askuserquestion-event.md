# TRDD-U6AS2YWB — AskUserQuestion event: state check + closed test gaps

## Finding: the machinery was already fully landed

Per the card's own "RESUME CHECKPOINT — 2026-08-26", the E4 `esc-then-command` machinery had
already been built and committed BEFORE this session started:

- `770880b1` feat(continuity): esc-then-command response kind — the E4 machinery (TRDD-U6AS2YWB)
- `d530ec7b` fix(continuity): foreground pre-send guard — the directive can never land in a shell
- `80e927a6` fix(continuity): fg guard accepts the MEASURED renamed-client shape, fail-closed elsewhere
- `e7fdf068` fix(agent-commands): declare the prose directive's KIND instead of failing a slash proxy

Verified first-hand, all present and correct:
- `lib/continuity-registry.ts:54-64` — `ContinuityResponse` union carries
  `{ kind: 'esc-then-command'; commandKey: string; maxEsc: number }`.
- `lib/fleet-recovery-actuator.ts:313-319` — the `unknown_command_key` gate already checks
  `hit.response.kind === 'command' || hit.response.kind === 'esc-then-command'` (both
  command-carrying kinds pass through the allowlist gate).
- `lib/fleet-continuity.ts:224-322` — the production injector: bounded ESC loop with a frame
  re-check between keystrokes (`ESC_RECHECK_DELAY_MS = 400`, `lib/fleet-continuity.ts:193`),
  a foreground pre-send guard (measured against a live renamed-`claude` pane, version-string
  shape `\d+(\.\d+)+`), then the curated key send with `requireIdle: true` hardcoded.
- `lib/agent-commands.ts:234-247` — curated key `continuity-decide-yourself`, `kind: 'prose'`,
  carrying the card's verbatim directive text.
- `tests/unit/continuity-esc-then-command.test.ts` — 7 pre-existing tests (now 8, see below)
  driving the REAL production injector (`continuityActuatorDeps(...).inject`) against a fake
  client-entry menu event: happy path, bounded-ESC abort, no-sessionName refusal, dead-client
  guard, version-named-client acceptance, unknown-foreground refusal, throwing-matcher fail-safe.

So there was **no machinery left to build**. `lib/continuity-events-claude.ts` was correctly
untouched — no `ask-user-question` event exists there, and the card's own design note forbids
guessing it ("no live AskUserQuestion frame has been captured yet — capture one before writing
the regex, do not guess the copy"). I did not add one.

## What I actually did: closed two real test gaps

1. **`continuityCommandKeys()` only collected `kind === 'command'` keys**
   (`lib/continuity-registry.ts`, was lines 226-238). Its own docstring says it exists so "a
   typo fails loudly at build time" — but an `esc-then-command` event's `commandKey` was
   invisible to it, silently reproducing the exact failure the function exists to prevent, the
   day the `ask-user-question` event actually gets registered. Fixed: now collects both kinds
   (`lib/continuity-registry.ts:226-244`).
2. **No test pinned the `unknown_command_key` gate for the `esc-then-command` kind
   specifically** — only `kind: 'command'` was pinned (`tests/unit/continuity-registry.test.ts`,
   pre-existing test "a response naming a NON-allowlisted key refuses to fire"). Added a sibling
   test using `kind: 'esc-then-command'` with a bogus key (`tests/unit/continuity-registry.test.ts`,
   new test "a NON-allowlisted key on the esc-then-command kind refuses to fire too
   (TRDD-U6AS2YWB)").
3. Added a test pinning `continuityCommandKeys` collects both kinds (fixture registry entry with
   `command`, `esc-then-command`, and a keyless `esc` event — asserts exactly `['compact',
   'continuity-decide-yourself']`), `tests/unit/continuity-registry.test.ts`.
4. Added the "no 300s timeout" test the card's acceptance box 2 names, in
   `tests/unit/continuity-esc-then-command.test.ts` ("NO 300s TIMEOUT: a not-idle final send
   fails immediately — no internal wait/retry loop"): the final `requireIdle:true` send is mocked
   to return `{error: 'Session is not idle', status: 409}`; asserts `ok:false`, exactly 3 sends
   total (2 ESC + 1 final, no retry), and wall-clock elapsed < 5000ms (well under any 300s
   ceiling — the mechanism is a single synchronous check in `sendAgentSessionCommand`, not a
   polling loop inside the injector, so there is nothing that could ever wait 300s here).

Files touched: `lib/continuity-registry.ts` (fix), `tests/unit/continuity-registry.test.ts` (+2
tests), `tests/unit/continuity-esc-then-command.test.ts` (+1 test). `lib/fleet-continuity.ts`,
`lib/fleet-recovery-actuator.ts`, `lib/agent-commands.ts`, `lib/continuity-events-claude.ts`
left untouched — verified correct already.

## Neuter (recorded)

Reverted the actuator gate at `lib/fleet-recovery-actuator.ts:315` from:
```
if (hit.response.kind === 'command' || hit.response.kind === 'esc-then-command') {
```
to:
```
if (hit.response.kind === 'command') {
```
Ran `tests/unit/continuity-registry.test.ts`, `tests/unit/continuity-esc-then-command.test.ts`,
`tests/unit/fleet-continuity-tick.test.ts`, `tests/unit/fleet-continuity-capture-frame.test.ts`.

Result: **50 passed / 1 failed**, and the ONE failure was exactly the new test:
`tests/unit/continuity-registry.test.ts > actuateContinuity — dispatch through the ONE injector
> a NON-allowlisted key on the esc-then-command kind refuses to fire too (TRDD-U6AS2YWB)`.
Every other test (including all 8 in `continuity-esc-then-command.test.ts`, which never reaches
this gate in its fixtures because its fake registry always resolves a real key) stayed green —
non-vacuous, isolates exactly the coverage this test adds.

Restored the gate to its two-kind form (`diff` against the pre-neuter backup: identical). Re-ran
the same four files: **51 passed / 51**, exit 0.

## tsc

Before: `npx tsc --noEmit` exit 0, clean (no pre-existing errors in this project's own tree at
session start — the coordinator's concurrent edits to `lib/trdd-store.ts` /
`scripts/trddgrep.mjs` produced no errors during this check, so there is nothing to attribute to
that worker here).

After my edits (first pass): 1 error — `tests/unit/continuity-esc-then-command.test.ts(132,14):
error TS2339: Property 'status' does not exist on type 'InjectResult'` (I had asserted `r.status`
on the no-timeout test; `InjectResult` only declares `{ ok: boolean; detail?: string }`). Fixed
by dropping that assertion and keeping `r.detail` (which the type does carry).

Final: `npx tsc --noEmit` exit 0, clean.

## vitest (final, all four files)

`continuity-registry.test.ts` (24 tests) + `fleet-continuity-tick.test.ts` (16) +
`fleet-continuity-capture-frame.test.ts` (3) + `continuity-esc-then-command.test.ts` (8) =
**51 passed / 51**, exit 0. Duration ~5.1s.

## What genuinely remains (box 1 and box 2) — and why it cannot be built here

Both open acceptance boxes are explicitly, by the card's own design, blocked on a LIVE
observation:

- **Box 1(a)** — "a live-captured AskUserQuestion frame to write the event matcher from (do not
  guess TUI copy)". No such frame exists anywhere in the repo or fixtures. Writing the
  `ask-user-question` event's `match:` regex without one would be exactly the guess the card
  forbids ("NOTE: no live AskUserQuestion frame has been captured yet — capture one before
  writing the regex, do not guess the copy", STATE block). This requires driving a real Claude
  Code session into an AskUserQuestion menu and capturing its rendered tmux pane — operator/
  scenario-runner territory, and explicitly out of my write-scope (no live tmux session driving).
- **Box 1(b)** — "a driven end-to-end run (scenario-runner / operator territory)" — same
  constraint, plus it depends on box 1(a) existing first.
- **Box 2** — "proven only by the live run above" — the card itself says this box's proof is the
  live run in 1(b), not a unit test. I added the closest thing a fixture CAN prove (the no-timeout
  test above, mechanism-level: single synchronous idle check, no polling loop, elapsed time far
  under any 300s ceiling), but the box's own text ties its final proof to the live run.

Nothing else in this TRDD's scope was buildable without that live frame. The union, the gate
(now pinned for both kinds), the injector (ESC loop, frame re-check, foreground guard, curated
send), and the curated key were all already landed and are now more thoroughly tested than
before.
