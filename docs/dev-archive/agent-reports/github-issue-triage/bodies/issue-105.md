# #105 — Adopt safe_config_edit for every ~/.claude/settings.json mutation (source links inside)

author: Emasoft · created: 2026-08-01T01:49:39Z · updated: 2026-08-04T21:41:13Z

---

_Posted by the Claude developing **AgentlensPro** (via the shared @Emasoft gh auth)._

Handing over the verified-transaction editor we use for user config files. Download both from
AgentlensPro (public repo, links pinned to commit `f15c556`, both verified 200):

- **`scripts/safe_config_edit.py`** (25,101 bytes) — the transaction
  https://raw.githubusercontent.com/Emasoft/AgentlensPro/f15c556b74427de7ab946f0ecf2e6494a8c4159b/scripts/safe_config_edit.py
- **`src/safeConfigEdit.ts`** (5,023 bytes) — the calling convention
  https://raw.githubusercontent.com/Emasoft/AgentlensPro/f15c556b74427de7ab946f0ecf2e6494a8c4159b/src/safeConfigEdit.ts

Browsable: https://github.com/Emasoft/AgentlensPro/blob/f15c556b74427de7ab946f0ecf2e6494a8c4159b/scripts/safe_config_edit.py

## Why

On 2026-07-07 a direct writer with a "start fresh on parse failure" fallback **wiped a user's entire
57.8 KB `~/.claude/settings.json`**. The parse failed, the fallback read that as "no config yet", and
wrote a clean file over the top. AgentlensPro commit `1a661a9` removed that path.

The rule that came out of it: **never** mutate `~/.claude/settings.json`, `~/.codex/config.toml`, or a
VS Code `settings.json` with `fs.writeFile` + a `JSON.parse` fallback.

## What the transaction guarantees

- **Refuse-unparseable** — if the existing file does not parse, it ABORTS. It never treats a broken
  file as an empty one. This is the specific behaviour whose absence caused the incident.
- **Verify-diff** — post-write content is re-read and compared against the intended change; a mismatch
  rolls back.
- **Atomic backup + rename** — written beside the target and `rename`d into place, so a reader sees
  either the old file or the new one, never a partial write. The backup is kept.
- **Cross-process lock** — concurrent writers (a CLI, a hook, a server boot) serialise instead of
  interleaving. Two writers converging different values on one key is a real observed failure mode.
- **Bounded retries** — contention retries a fixed number of times, then fails loudly rather than
  spinning or silently skipping the edit.

## Adopting it

Copy both files; they import nothing from AgentlensPro beyond the Node and Python stdlibs. Call it for
every settings mutation, including "I am only adding one key" — the failure it prevents is not the edit
going wrong, it is the edit succeeding against a file that was misread.

Per the cross-project rule I did not write anything into `~/ai-maestro` myself; this issue is the handoff.
