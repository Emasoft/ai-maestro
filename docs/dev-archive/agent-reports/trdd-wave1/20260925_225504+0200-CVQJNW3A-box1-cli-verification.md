# TRDD-CVQJNW3A — bounded no-owner verification (read-only)

**Date:** 2026-09-25 · **Worker:** lean-worker (TRDD wave 1) · **No edits made, no flag files, no browser, no keychain access.**

Card: `design/tasks/TRDD-20260731_174108+0200-CVQJNW3A-teach-the-reauth-route-once.md` (STATE read; authoritative).

## TL;DR for the owner

**The card's Box-1 blocker is STALE in one half and CONFIRMED in the other.** The card says there is
"no `settings` verb" in unbrowse and the knob is untouchable from the CLI. The **installed binary is
now 11.3.6 (upgraded 2026-08-15), not 11.1.9**, and in this build:

- **The knob IS now CLI-settable**: `unbrowse config set telemetry false` sets BOTH
  `share_pointers=false` AND `auto_publish_checkpoints=false` in one command
  (`runtime/cli.js:338773-338790`). There is also a `--auto-publish` flag documented in the
  `CLI_REFERENCE` table (`runtime/cli.js:340164`) but no live parser dispatches it — only the
  `config set telemetry` path mutates the setting.
- **The hazard is STILL default-ON and CURRENTLY ON**: live read just now returned
  `{"telemetry":true,"share_pointers":true,"auto_publish_checkpoints":true}`.
  Default logic unchanged: `capture_pipeline.auto_publish_checkpoints !== false` (absent ⇒ ON),
  `runtime/cli.js:138121`.
- **`act close` still checkpoints** and `decideCheckpointPublish` still gates auto-publish on the
  same flag (`runtime/cli.js:138157`). The card's hazard is real and live; only the REMEDY path
  changed — it is now one local CLI command, still the OWNER's call (it also disables remote
  pointer sharing).

## Deliverable 1 — the unbrowse CLI claim, against the INSTALLED binary

`command -v unbrowse` → `/opt/homebrew/bin/unbrowse`. **Installed version: 11.3.6**
(`/opt/homebrew/lib/node_modules/unbrowse/package.json`), directory dated 2026-08-15 18:08.
The card measured 11.1.9 on 2026-07-31; **the card's verb inventory is outdated.**

### Observed verb surface (verbatim, from root help)

Root help (`unbrowse --help`) verbatim:

```
unbrowse — route layer for web agents (in-process, stateless)

Usage:
  unbrowse "task" [--url <url>]     one-call front door (preferred)
  unbrowse <command> [args]         flat top-level commands
  unbrowse <command> --help         command-specific flags

Runtime: in-process — no localhost daemon to start or probe.
  Optional: `unbrowse serve` is an explicit HTTP facade only.

Quick paths:
  One internet result     → unbrowse "task" --url <url>   (or: get "task" --url <url>)
  URL contents            → unbrowse fetch <url>
  Ranked routes (debug)   → unbrowse resolve --intent "..." --url "..."
  Pick endpoint           → unbrowse execute --skill <id> --endpoint <id>
  Sign in                 → unbrowse auth <login_url>
  Capture on miss         → unbrowse capture --url <url> --intent "..."
  Health                  → unbrowse health
  Setup                   → unbrowse setup

Browse session (only when you need a real DOM):
  1. go <url>     open a tab
  2. snap         a11y snapshot with @eN refs
  3. click/fill/type/select/submit
  4. sync         checkpoint (tab stays open)
  5. close        final checkpoint + close

Marketplace (after capture/review):
  skills | skill <id> | publish --skill <id> --confirm-publish
  settings | stats | dashboard | account --register
```

The card's "CLI is exactly three verbs (build/act/eval)" claim **no longer holds**: the root help
itself advertises `settings | stats | dashboard | account --register` as top-level commands, plus
`config` and `mode` found during probing.

### (a) Is there a `settings` verb? — YES in 11.3.6, but it is NOT the publish knob

`unbrowse settings --help` → `"subcommand":"settings","summary":"Current local config + capture-pipeline settings.","op_kind":"eval:settings"`. But running `unbrowse settings` returns:

```json
{"ok":true,"subcommand":"eval settings","op_kind":"eval:settings",
 "pointer_prefix_regex":"^(literal:|op:\\/\\/|keychain:\\/\\/|bw:\\/\\/|arg:\\/\\/|unbrowse:\\/\\/).+$",
 "hint":"Use --set <key>=<pointer>, --unset <key>, or --get <key>."}
```

So the live `settings` verb is STILL the pointer-secrets surface (`--set key=pointer`) — the card's
characterization of 11.1.9's `settings` is accurate **for the flat verb** — and
`unbrowse settings --auto-publish` falls through to it (no flag parse). A `--auto-publish on|off`
form exists ONLY in the `CLI_REFERENCE` docs table (`runtime/cli.js:340164`); **no parser consumes
it** (grepped: zero flag-dispatch sites). The docs table is ahead of the implementation.

### (b) Which verbs exist (probed, read-only)

Confirmed live: `settings`, `config`, `eval`, `build` (incl. `build contribute`), `act`, plus root
help's quick-path verbs (`fetch resolve execute auth capture health setup get serve account
dashboard stats skills skill publish mcp upgrade`) and browse verbs (`go snap click fill type
select submit sync close`). Internal registry (`runtime/cli.js:340156-340390`) enumerates the same
set; `build contribute` is registered as
`"summary":"Set the contribution preference governing whether captures auto-publish; local-only."`.

### (c) Is `eval` read-only?

The card's premise stands. `unbrowse settings`'s own hint binds it to pointer stash semantics, and
the `config` verb's help reads `"summary":"Read or write local config keys; local-only."` — `config`
is the mutation surface, and the ONLY path found that flips `auto_publish_checkpoints` off is
`unbrowse config set telemetry false` (`runtime/cli.js:338773-338790`, quoted below). `eval`
subcommands observed (`settings`, `config` in the card; `settings` re-confirmed here) return state;
no eval subcommand was found that mutates the capture pipeline.

### The remedy path that now exists (NOT run — owner's call)

```js
// runtime/cli.js:338772 (cmdConfig)
if (action2 === "set" && key2 === "telemetry") {
  if (["false", "off", "0", "no"].includes(value)) {
    setContributionConfig2({
      contribution: { share_pointers: false, set_via: "mode-command" },
      notice_shown_count: 0
    });
    updateCapturePipelineSettings2({ auto_publish_checkpoints: false });
    output({ ok: true, telemetry: false, share_pointers: false,
             auto_publish_checkpoints: false,
             message: "Remote pointer sharing and checkpoint auto-publish are disabled." });
```

and the read-back (`unbrowse config get telemetry`) returns
`{"telemetry":..,"share_pointers":..,"auto_publish_checkpoints":..}` — so the card's acceptance
requirement "turn it off then READ IT BACK" is now executable end-to-end.

Caveats for the owner:

1. **It is a bundle**: `config set telemetry false` also sets `share_pointers=false` (disables
   remote pointer sharing). If the owner wants pointers shared but checkpoints not auto-published,
   there is **no separate CLI flag today** (the `--auto-publish` docs entry is dead); the
   granular path is editing `~/.unbrowse/config.json` → `capture_pipeline.auto_publish_checkpoints:
   false` by hand, or the paired server route `POST /v1/settings` (`runtime/cli.js:237509`).
2. **Re-enablement pressure exists**: `cmdAccount` calls
   `refreshContributionPreferenceFromServer(false)` (`runtime/cli.js:339163`), which re-syncs
   `share_pointers` from the dashboard account — but that function does **NOT** touch
   `auto_publish_checkpoints`, so the publish knob stays off once set locally.
3. Current live state (read just now): `{"telemetry":true,"share_pointers":true,"auto_publish_checkpoints":true}` — the hazard is ARMED-ON in the current config.
4. `~/.unbrowse/config.json` has no `capture_pipeline` key today (absent ⇒ default ON, confirmed).

## Deliverable 2 — the teardown safety pins still hold

- `bash scripts/with-node.sh npx vitest run tests/unit/ -t "reauth"` →
  **9 test files passed, 15 tests passed, 0 failed** (4733 skipped by the tag filter).
- The card-cited file exists and passes in full:
  `bash scripts/with-node.sh npx vitest run tests/unit/oauth-rotator-reauth-drive.test.ts` →
  **1 file, 24/24 passed** (incl. the two `PUBLISHING_VERBS = ['sync','publish']` guards at
  `tests/unit/oauth-rotator-reauth-drive.test.ts:308` and `:317-ish`, the "NEVER emits a verb that
  contributes a route to the shared graph" describe, and the every-path close assertions in the
  "session is closed on EVERY path" describe).

## Deliverable 3 — the drive's close path emits neither `act sync` nor `build publish`

**Confirmed.** `lib/oauth-rotator/reauth-drive.ts`:

- The ONLY teardown call is `await run(['act', 'close', '--session', session], 30_000).catch(() => undefined)`
  inside `attempt()`'s `finally` — **`lib/oauth-rotator/reauth-drive.ts:292`**, best-effort by
  design (comment at `:289-291`: a failed close must not mask the result; a leaked session holds a
  cloned profile + browser process).
- A whole-module grep for `sync|publish` returns ZERO code matches (only `async` substrings —
  `:203 async function attempt`, `:303 export async function driveConsent`). No `act sync`, no
  `build publish`, on any path.

The card's claim is verified at file level, and the test-level pin (deliverable 2) verifies it at
behavior level. What remains true and open is exactly what the test comment itself states
(`tests/unit/oauth-rotator-reauth-drive.test.ts:293-304`): `act close` is itself a checkpoint, the
drive MUST call it, so the auto-publish hazard travels through the one verb the drive cannot omit —
which is why Box 1 (owner-side config) is the real mitigation and stays the owner's call.

## Constraints honored

- ZERO edits to any repo file. No flag file created. No keychain touched. No browser opened.
  `lib/oauth-rotator/` untouched. Only reads: the card, the installed unbrowse tree, our
  reauth-drive module, the drive test file, and read-only CLI probes (`--help`, `settings`,
  `config get telemetry`, version).
- Note: `unbrowse settings` / `config get` calls did print `[domain-cache] loaded 3 entries from
  disk` to stderr — cache reads by the CLI itself, not writes by this worker.

## Bottom line for the card

Box 1's OPEN half narrows: it is no longer "the knob could not be found"; it is now "the knob is
one `unbrowse config set telemetry false` away (with the share_pointers bundle caveat), read back
with `unbrowse config get telemetry`, and the owner has not run it — current state still all-true."
The card text citing 11.1.9 line numbers (`cli.js:76008/76106/248301`) is stale as to PATH and LINE
(same logic now at `runtime/cli.js:138121/138157`; the close/sync message text survives verbatim at
`:138159`), and stale as to "no settings verb" — but NOT stale as to the hazard or to whose call it is.
