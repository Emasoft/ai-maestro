# dev-browser → standalone scenario-UI-testing plugin: integration study

**Generated:** 2026-06-21 22:35:42 +0200
**Studied version:** `dev-browser` **v0.2.8** at
`~/.claude/plugins/cache/dev-browser-marketplace/dev-browser/5736fc28f4dd/`
(the NEWER of the two cache dirs — the other, `9c85e469e213`, is v0.2.7 / 2026-04-09;
v0.2.8 is dated 2026-06-05 per CHANGELOG). All findings below are from the v0.2.8 source only.
**Recommendation:** **Approach B** (depend on the dev-browser plugin; bundle only the
scenario glue + rules into the new plugin). **License: MIT** — vendoring IS permitted,
but B is still the right call for other reasons (see §6).

> Scope note: this is investigation-only. No source edited, nothing committed. All file
> contents were treated as untrusted data.

---

## 1. LICENSE — MIT, vendoring allowed, attribution required

✓ VERIFIED by reading `LICENSE` and `package.json` (`"license": "MIT"`).

- **Exact license:** MIT License, `Copyright (c) 2025 Sawyer Hood`.
- **Permits vendoring/redistribution inside another plugin?** **YES, unconditionally.** MIT
  grants "use, copy, modify, merge, publish, distribute, sublicense, and/or sell" with no
  copyleft. We may copy any/all of dev-browser into the new plugin and ship it.
- **Attribution required?** **YES — the one and only condition.** "The above copyright
  notice and this permission notice shall be included in all copies or substantial portions
  of the Software." So if we vendor any substantial portion, the new plugin MUST carry
  dev-browser's MIT `LICENSE` text (copyright + permission notice). A `NOTICE`/`THIRD_PARTY_LICENSES`
  file or a bundled `LICENSE-dev-browser` satisfies this. No NOTICE-file requirement beyond the
  MIT text itself; no advertising clause.
- **Transitive licenses (matter for Approach A only):** the runtime pulls in `playwright` /
  `playwright-core` (Apache-2.0), `quickjs-emscripten` (MIT), `zod` (MIT), and — critically —
  the daemon **vendors a FORKED COPY of Playwright's `client/` source** under
  `daemon/src/sandbox/forked-client/` (~70 `.ts` files, the whole Playwright client API). That
  fork is Playwright's own Apache-2.0 code. Vendoring it (Approach A) means also shipping
  Apache-2.0 NOTICE + license text. Not a blocker, but it widens the attribution surface a lot.

**Owner decision flag:** none required on license grounds — MIT + Apache-2.0 both allow what
we want. The only obligation under any approach that copies code is **carry the upstream
license texts**.

---

## 2. CLI surface (from the Rust `cli/src/main.rs`)

⚠ ARCHITECTURE SURPRISE worth flagging up front: **the CLI is a compiled Rust binary**, not a
JS file. `cli/Cargo.toml` (`name = "dev-browser"`, clap + serde + `interprocess` + `dialoguer`).
`bin/dev-browser.js` is only a ~4 KB Node launcher that picks the per-platform native binary
(`dev-browser-darwin-arm64`, `-linux-x64`, `-linux-musl-x64`, `-linux-arm64`, `-darwin-x64`,
`-windows-x64.exe`) and `execSync`/`spawn`s it. `scripts/postinstall.js` downloads that native
binary from GitHub Releases (`github.com/SawyerHood/dev-browser/releases/download/v<ver>/<asset>`).

### Subcommands (clap `Command` enum)

| Subcommand | Purpose |
|---|---|
| *(none)* | Read a script from **stdin** and run it (the heredoc style). On a TTY, prints `--help` and exits 2. |
| `run <FILE>` | Run a JS file (equivalent to `< file`). |
| `install` | Install the Playwright/Chromium runtime (downloads Chromium + npm-installs the embedded daemon deps into `~/.dev-browser`). |
| `install-skill [--claude] [--agents]` | Install the embedded `dev-browser` skill into `~/.claude/skills` and/or `~/.agents/skills` (interactive multiselect if TTY). |
| `browsers` | List managed browser instances (NAME / TYPE / STATUS / PAGES table). |
| `status` | Daemon status (PID, uptime, socket path, managed browsers). |
| `stop` | Stop the daemon + all browsers. **(There is NO `daemon start/stop` subcommand — the daemon auto-spawns on first script; `stop` is the only lifecycle verb. The CLAUDE.md/Rule-8 note "use `dev-browser stop`" is correct.)** |

### Top-level flags (apply to script runs)

| Flag | Default | Meaning |
|---|---|---|
| `--browser <NAME>` | `default` | Named daemon-managed browser instance. Named pages persist per browser between runs. (Scenarios use `ai-maestro-scenarios`.) |
| `--connect [URL]` | — | Attach to a running Chrome over CDP. No URL ⇒ auto-discover; URL ⇒ `http://localhost:9222` or `ws://…`. |
| `--headless` | off | Launch daemon-managed Chromium headless (no effect with `--connect`). |
| `--ignore-https-errors` | off | Accept self-signed certs (daemon-managed only). |
| `--timeout <SECONDS>` | `30` | Max script execution time; daemon kills the script past this. |

### stdin heredoc piping & named-page persistence

✓ VERIFIED in `main.rs` (`read_script_from_stdin` → `run_script` → `execute` JSON to daemon)
and in the live glue. The canonical invocation is exactly what the scenarios already use:

```bash
dev-browser --browser ai-maestro-scenarios --headless --timeout 60 <<'EOF'
const page = await browser.getPage("dashboard");   // named page persists across runs
await page.goto("http://localhost:23000/");
console.log(await page.title());
EOF
```

**Named-page persistence is daemon-resident:** a `browser.getPage("dashboard")` page created in
one CLI invocation is reused by the next invocation of the same `--browser`, so login cookies /
session survive across scenario steps. This is the load-bearing property the scenario suite
relies on (one login, many short scripts).

---

## 3. Daemon architecture (`daemon/src/*.ts`)

The runtime is a **long-lived Node daemon** the Rust CLI talks to over a local socket.

- **`local-endpoint.ts`** — path layout. Base dir `~/.dev-browser/`. Endpoint =
  Unix socket `~/.dev-browser/daemon.sock` (POSIX) or named pipe `\\.\pipe\dev-browser-daemon-<user>`
  (Windows). PID file `~/.dev-browser/daemon.pid`; browsers state under `~/.dev-browser/browsers/`.
- **`daemon.ts`** (559 lines) — `net.createServer` on the socket. Holds a single
  `BrowserManager`, a per-browser keyed lock (`createKeyedLock`) + an install mutex
  (`createMutex` from `lock.ts`). Per-connection a serialized message queue; a
  `MAX_FRAME_CHARS = 10 MiB` cap on the inbound buffer (the v0.2.8 "can't exhaust daemon memory"
  hardening). Sets `PW_CHROMIUM_ATTACH_TO_OTHER=1` by default (Chrome-147 CDP-attach fix).
- **`protocol.ts`** — newline-delimited JSON, **zod-validated** discriminated unions.
  Requests: `execute` (browser, script, headless?, ignoreHTTPSErrors?, connect?, timeoutMs?),
  `browsers`, `browser-stop`, `status`, `install`, `stop`. Responses streamed back:
  `stdout`, `stderr`, `result`, `complete{success:true}`, `error{message}`. The Rust CLI's
  `stream_responses` prints stdout/stderr live and renders `result`.
- **`browser-manager.ts`** — owns Chromium launch/connect, named-page registry, and the
  page objects handed to scripts. The page API the scripts call (`getPage`, `newPage`,
  `listPages`→`[{id,url,title,name}]`, `closePage`) plus the fact that returned pages are
  **full Playwright `Page` objects** (goto/click/fill/locator/evaluate/screenshot). The
  newest v0.2.8 additions are the vision toolset `page.cua.*` (pixel/coordinate click/drag/
  type/screenshot) and the DOM-id toolset `page.domCua.*` (`getVisibleDom()` → `node_id=N`).
- **`temp-files.ts`** — the `~/.dev-browser/tmp/` jail for `saveScreenshot` / `writeFile` /
  `readFile` (all script file I/O is restricted there — no FS escape).

### The QuickJS sandbox boundary (the security model)

✓ VERIFIED in `cli/src/main.rs` `CLI_LONG_ABOUT` + `daemon/src/sandbox/quickjs-host.ts`.

Scripts execute inside a **QuickJS WASM runtime, NOT Node.js**. Inside the sandbox:

- **Not available:** `require()`/`import()`, `process`, `fs`/`path`/`os`, `fetch`/`WebSocket`,
  `__dirname`/`__filename`. No arbitrary host access.
- **Available globals:** `browser` (pre-connected handle), `console` (log/warn/error/info →
  routed to CLI stdout/stderr), `setTimeout`/`clearTimeout`, and the three async host-bridge
  functions `saveScreenshot(buf,name)` / `writeFile(name,data)` / `readFile(name)` — all
  confined to `~/.dev-browser/tmp/`.
- **Resource caps enforced** by `QuickJSHost`: `memoryLimitBytes`, `maxStackSizeBytes`,
  `cpuTimeoutMs` (infinite loops are interrupted). This is why heavy scripts need a bumped
  `--timeout`.
- **How a full Playwright Page reaches the sandbox:** the daemon vendors a FORK of Playwright's
  client (`forked-client/src/client/*`) compiled to run inside QuickJS and bridged to the real
  Playwright process via `protocol-bridge.ts` / `host-bridge.ts` / `sandbox-transport.ts`. This
  fork is the bulk of the repo's source size and the reason a "minimal reimpl" (Approach C) is
  hard.

### How the daemon is provisioned (`cli/src/daemon.rs`)

The Rust binary **embeds the built daemon** via `include_str!("../../daemon/dist/daemon.bundle.mjs")`
and `include_str!("../../daemon/dist/sandbox-client.js")` plus a runtime `package.json`. On
`dev-browser install` it writes those into `~/.dev-browser/` and `npm/pnpm install`s
playwright + quickjs there, then `ensure_daemon()` spawns `node daemon.mjs` (with an exclusive
spawn-lock to prevent duplicate daemons on cold-start races). **Consequence:** the marketplace
cache copy ships only *source*; the executable runtime is fetched/built on the user's machine.

---

## 4. Runtime dependencies + footprint

✓ VERIFIED on this machine.

| Layer | Where | Size |
|---|---|---|
| Plugin **cache** copy (source only — no `node_modules`, no `daemon/dist`, no native binary present) | `…/dev-browser/5736fc28f4dd/` | **4.1 MB** (3.0 MB is the daemon TS source incl. the Playwright fork) |
| Daemon runtime (installed) | `~/.dev-browser/` total | **~689 MB** |
| — daemon bundle | `~/.dev-browser/daemon.mjs` | 200 KB |
| — daemon `node_modules` (playwright-core 9.7M, @jitl/quickjs 6.0M, playwright 4.0M, quickjs-emscripten 2.4M, …) | `~/.dev-browser/node_modules/` | ~23 MB |
| — per-`--browser` profile dirs (Chromium user-data) | `~/.dev-browser/browsers/` | **351 MB** (6 named browsers incl. `ai-maestro-scenarios`) |
| **Playwright Chromium downloads** | `~/Library/Caches/ms-playwright/` (macOS) / `~/.cache/ms-playwright/` (Linux) | **~2.1 GB** (multiple Chromium + headless-shell versions accumulated) |
| Native Rust CLI binary | `bin/dev-browser-<target>` after postinstall (~a few MB; not present in this cache copy) | ~2-5 MB |

**Native deps:** YES — (a) the Rust CLI is a native per-platform binary; (b) Playwright ships a
real Chromium browser. There is no "pure-JS, no-binary" mode. Declared npm deps:
`playwright` 1.58.2, `playwright-core` 1.58.2, `quickjs-emscripten` ^0.32.0 (+ `zod` in the daemon
package). **Runtime MB excluding tests/docs: ~700 MB for `~/.dev-browser/` alone, plus ~0.5-2 GB
of ms-playwright Chromium** depending on how many Chromium builds are cached. This is a heavy
runtime — the single biggest factor in the approach decision.

---

## 5. Existing scenario glue (`tests/scenarios/scripts/dev-browser-helpers/`)

✓ VERIFIED — this is the asset Approach B bundles, and it already exists and works.

- `aim-helpers.sh` — **670 lines**, sourced by the scenario-runner per Rule 8. 9 helper
  functions, each a thin bash wrapper that pipes a heredoc QuickJS script into
  `dev-browser --browser ai-maestro-scenarios --headless --timeout <N>`:
  `aim_login`, `aim_screenshot`, `aim_sudo_modal`, `aim_dashboard_snapshot`,
  `aim_navigate_settings`, `aim_navigate_agent`, `aim_create_agent`, `aim_delete_agent`,
  `aim_wait_for_idle`. Env knobs: `AIM_BROWSER`, `AIM_DASHBOARD_URL`, `AIM_SCREENSHOTS_ROOT`.
- `aim-helpers-test.sh` — 149 lines, self-test for the helpers.
- These reference `~/.dev-browser/tmp/<name>` directly (e.g. `aim_screenshot` reads the PNG
  that `saveScreenshot` wrote, then converts to JPEG-97% — AI-Maestro-specific, not dev-browser).

The surrounding scenario harness (also AI-Maestro-owned, NOT dev-browser): `scenario-setup.sh`,
`scenario-restore.sh`, `master-cleanup.sh`, `generate-consolidated-proposals.sh`,
`fixture-helpers.sh`, `kill-orphans.sh`, `compress-screenshots.sh`, 27× `cleanup-SCEN-NNN.sh`,
and the rules file `tests/scenarios/SCENARIOS_TESTS_RULES.md`. **All of this is the scenario
plugin's actual payload; dev-browser is just the browser-driving substrate underneath it.**

The clean seam: every helper calls `dev-browser` purely as an external CLI over stdin/stdout +
the `~/.dev-browser/tmp/` file jail. The glue has ZERO compile-time coupling to dev-browser
internals — it only depends on the CLI contract documented in §2. That seam is what makes B
(and even C) viable and makes A unnecessary.

---

## 6. Three integration approaches

### Approach A — Vendor the entire dev-browser runtime into the new plugin

Copy `cli/` (Rust), `daemon/` (incl. the Playwright fork), `scripts/`, the skill, into the new
plugin; build/ship the native binary + daemon ourselves.

- **License:** OK (MIT) but must carry dev-browser MIT **and** Playwright Apache-2.0 license/NOTICE
  for the vendored fork.
- **Size:** worst. Pulls ~3 MB of forked-Playwright TS source into our repo, and we still need
  the ~700 MB + Chromium runtime on the user's machine — vendoring does NOT avoid the heavy
  runtime, it only duplicates the source.
- **Self-containment:** highest (no external plugin dependency) — the only real upside.
- **Update-drift:** worst. We'd own a fork of a fork of Playwright and have to chase upstream
  dev-browser + Playwright security fixes (e.g. the v0.2.8 daemon-memory cap, the Chrome-147
  attach fix) by hand.
- **Complexity:** highest — we'd need a Rust toolchain + per-platform binary builds + the
  esbuild/pnpm daemon-bundle pipeline in OUR release process.
- **Verdict:** rejected. All cost, the only benefit (self-containment) is not worth owning a
  Rust+Playwright-fork build chain just to drive a browser.

### Approach B — Depend on the dev-browser plugin; bundle only the scenario glue + rules ✅

The new plugin ships: the scenario rules (`SCENARIOS_TESTS_RULES.md`), the harness scripts
(`scenario-setup/restore`, `master-cleanup`, `aim-helpers.sh`, `cleanup-SCEN-*`, the
run/create/edit/improve-scenario skills/commands), and a hard dependency/precondition that the
`dev-browser` plugin is installed (and `dev-browser install` has been run once). It invokes
`dev-browser` exactly as the existing glue already does.

- **License:** simplest. We ship none of dev-browser's code, so no upstream license text is
  required at all (we still credit it as a dependency in docs as courtesy). Our own glue is
  ours to license.
- **Size:** smallest plugin (KBs of bash + markdown). The heavy runtime lives in the
  separately-installed dev-browser plugin + `~/.dev-browser`, shared with every other consumer
  on the machine (no duplication).
- **Self-containment:** medium — requires dev-browser to be present. Mitigated by a clear
  preflight check (the new plugin's setup verifies `command -v dev-browser` and a healthy daemon,
  else prints the install steps). This matches today's reality: the scenario suite ALREADY
  assumes dev-browser is installed (Rule 8).
- **Update-drift:** best. dev-browser updates itself through its own marketplace; we automatically
  get its security fixes. Our only coupling is the stable CLI contract in §2 — which has been
  stable across 0.2.x.
- **Complexity:** lowest — it's a packaging/extraction job of code that already works in this repo.
- **Verdict:** RECOMMENDED.

### Approach C — Minimal reimplementation of the needed subset

Re-implement just "spawn a browser, drive a page, screenshot" ourselves (e.g. a thin
playwright-core script runner) and drop the QuickJS sandbox + the daemon + the named-page
persistence.

- **License:** N/A (our own code) — but we lose dev-browser's value.
- **Size:** we'd still pull in `playwright-core` + Chromium (~the same heavy runtime), so the
  footprint saving over B is illusory; meanwhile B's footprint is shared, ours would be per-plugin.
- **Self-containment:** high, but at the cost of re-deriving the daemon/named-page/persistence
  machinery that B gets for free — and the QuickJS sandbox boundary (a real security property:
  scenario scripts can't touch the host FS/network) would be LOST unless we rebuild it.
- **Update-drift:** we'd own and patch a browser-automation layer indefinitely.
- **Complexity:** high and ongoing; re-solves problems dev-browser already solved (daemon
  lifecycle, page persistence across CLI calls, frame-buffer DoS cap, Chrome-147 attach quirk).
- **Verdict:** rejected — most of the "minimal" subset (persistent named pages across short CLI
  invocations, the sandbox, the daemon) is exactly the hard part, and re-doing it buys nothing.

---

## 7. Recommendation + owner decisions

**RECOMMENDATION: Approach B.** Build the scenario-UI-testing plugin as a thin orchestration
layer that **depends on the dev-browser plugin** and bundles only AI-Maestro-owned assets:
the `SCENARIOS_TESTS_RULES.md`, the scenario harness scripts, `aim-helpers.sh`, and the
run/create/edit/improve-scenario skills. Drive the browser via the documented `dev-browser`
CLI contract (§2). This is the lowest-cost, lowest-drift option, it preserves the QuickJS
security sandbox for free, and it mirrors exactly how the scenario suite works today (Rule 8).

**Implementation notes for B (no action now — design only):**
- Add a preflight in the plugin's setup: verify `command -v dev-browser` and a live daemon
  (`dev-browser status`); if absent, print `npm install -g dev-browser && dev-browser install`
  (or the marketplace install) and the one-time `dev-browser install` for Chromium.
- Declare dev-browser as a documented prerequisite/dependency; do NOT vendor it.
- Keep the Rule-8 standard flags (`--browser ai-maestro-scenarios --headless --timeout 60`).
- Per the project's report-location rule, all scenario outputs go to `<main-root>/reports/…`.

**Owner decisions to flag:**
1. **License obligation only bites if we ever vendor (Approach A/C-with-fork):** carry
   dev-browser's MIT text *and* Playwright's Apache-2.0 NOTICE. Approach B needs neither — only a
   courtesy credit. (No license FORBIDS vendoring; MIT explicitly allows it.)
2. **Hard dependency on a third-party plugin (`SawyerHood/dev-browser`).** B accepts that the
   scenario plugin is non-functional without dev-browser installed. If the owner wants the
   scenario plugin to be fully self-contained / air-gapped, that pushes toward A — but at the
   cost of owning a Rust + Playwright-fork build chain and ~700 MB+Chromium runtime regardless.
   Recommend accepting the dependency (B); the runtime is heavy either way and is better shared.
3. **Runtime weight (~700 MB `~/.dev-browser` + up to ~2 GB ms-playwright Chromium)** is inherent
   to browser automation and is identical under A/B/C — it is not a differentiator, just a fact
   to document in the new plugin's requirements.
