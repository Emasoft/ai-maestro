# Verification audit — `gov-scope-writes`

**Repo:** `~/ai-maestro` · **Branch:** `governance-rules`
**Dimension:** Agents write ONLY inside their workdir (governance #32 / workdir-confinement guards).
**Mode:** READ-ONLY. Every claim grounded at `file:line`, each cited file opened and traced (not bare grep).

---

## Scope of the audit

The prompt's "#32" references the workdir-write-confinement family. The concrete guards inspected:

1. `lib/agent-shell-guard.ts` — the `cd`/`pushd` shell-pane allowlist.
2. Every copy of the `confineToProjectsStore` path-traversal guard (a TRDD claims triplication).
3. The `DeleteAgent` folder-delete guard (CLAUDE.md belt-and-braces claim).
4. The sessions-browser routes (a TRDD flags a missing `aim_session` cookie check).
5. By extension: every mutating API route doing filesystem writes (prompt: "flag any unguarded mutating route").

---

## Findings overview

| # | Area | Verdict | Sev | Owner |
|---|------|---------|-----|-------|
| 1 | `ChangeFolder` sets `workingDirectory` with NO `~/agents/` confinement | **gap** | MEDIUM | ai-maestro |
| 2 | `confineToProjectsStore` triplicated (3 byte-identical copies) | **partial** | LOW | ai-maestro |
| 3 | `GET /api/agents/folders` is unauthenticated (sibling `browse-dir` is auth-gated) | **gap** | LOW | ai-maestro |
| 4 | Bare-prefix allowlists (`startsWith(prefix)` w/o trailing sep) in `browse-dir` + `global-elements` | **partial** | LOW | ai-maestro |
| 5 | shell-guard wiring | compliant | INFO | ai-maestro |
| 6 | `DeleteAgent` folder-delete guard | compliant | INFO | ai-maestro |
| 7 | `CreateAgent` G03 (ENFORCE/SAFETY/OVERLAP) | compliant | INFO | ai-maestro |
| 8 | sessions-browser cookie + path confinement (all 9 routes) | compliant | INFO | ai-maestro |
| 9 | creation-helper file-picker / cleanup, settings writes, user-input | compliant | INFO | ai-maestro |

`5 findings, 0 hot` (no gap/partial at CRITICAL|HIGH).

---

## Finding 1 — `ChangeFolder` does not confine the new workdir to `~/agents/` (MEDIUM, gap)

**`services/element-management-service.ts:4713-4795` (esp. 4731-4736, 4738-4748, 4769-4775).**

`ChangeFolder` mutates an agent's `workingDirectory`. Its only path check is:

```ts
// G01: Validate path
if (/\.\./.test(newFolder)) {                       // 4731 — literal ".." only
  result.error = `Path traversal ("..") not allowed in working directory`
  return result
}
const resolved = newFolder.startsWith('~') ? newFolder.replace('~', HOME) : newFolder  // 4735
// G02: existsSync(resolved) + stat(resolved).isDirectory()   // 4738-4748 (BOTH follow symlinks)
// G05: updateAgent(agentId, { workingDirectory: resolved })  // 4770 — writes whatever resolved is
```

There is **no `~/agents/` confinement, no BLOCKED_TREE check, and no `realpath`** anywhere in the function. Compare `CreateAgent`, which DOES all three:

- `G03-ENFORCE` (`6666-6678`) forces the dir back under `~/agents/` unless `allowExternalFolder`.
- `G03-SAFETY` (`6680-6725`) `path.resolve`s and rejects `BLOCKED_TREE = [process.cwd(), '/tmp]` (AI Maestro **source tree** + children) and `BLOCKED_EXACT = ['/', HOME, ~/Desktop, ~/Documents, ~/Downloads]`.
- `G03-OVERLAP` (`6727-6756`) rejects dirs that overlap another agent's tree.

`ChangeFolder` re-applies NONE of these at mutation time. Two bypasses:

- **Absolute non-`agents` path:** `/Users/<u>/.claude`, the AI Maestro source tree, `/Users/<u>/Documents` — none contain `..`, all exist, all `isDirectory()` → accepted (4731 passes, 4744 passes, 4770 writes).
- **Symlink escape:** `~/agents/<a>/link` → `/etc` passes the `..` check; `stat()` follows the symlink and reports a directory → accepted (no `realpath` collapse, unlike `browse-dir:147-160`).

**Impact.** Once `workingDirectory` is retargeted: (a) `wakeAgent` launches the agent's tmux pane there and sets `AGENT_WORK_DIR` to the new dir (`services/agents-core-service.ts:1989`, `services/sessions-service.ts:767`), so the cd-shell-guard allowlist now *points at the sensitive dir* — the agent can write there freely; (b) it breaks the symmetry that makes `~/agents/` the single write home. The `DeleteAgent` folder guard (`6243`,`6298`) still refuses to `rm` a non-`agents` dir (good), so this is a write-escape, not a delete-escape.

**Authorization scoping (verified — limits, not eliminates, the risk).** `ChangeFolder` calls `gate0Auth('modify-agent', …)` (`4727`). `lib/authorization.ts:168-173` is a **universal "no agent can modify itself via API"** rule, so an agent **cannot** call this on itself. It IS reachable by: **MANAGER** (`authorization.ts:179`, any agent), **CHIEF-OF-STAFF** (`184-194`, own-team agents), and the **system-owner / web UI** (`97-98`). Since all share the host `gh`/UID identity and MANAGER is an automated agent, an over-broad or compromised MANAGER persona can retarget any agent's workdir into a sensitive tree — exactly the escape `CreateAgent` G03 is built to prevent. The PATCH router comment self-documents the risk: *"workingDirectory could be retargeted outside ~/agents/ if a future Change\* regression weakens ChangeFolder Gate 3"* (`app/api/agents/[id]/route.ts:83-84`) — but **no `~/agents/` gate exists in ChangeFolder to weaken**; the protection was never added.

**Fix sketch (owner: ai-maestro).** In `ChangeFolder`, after G02, port `CreateAgent`'s `G03-SAFETY` block: `realpath`/`resolve` the target, reject `BLOCKED_TREE` (incl. `process.cwd()`) + `BLOCKED_EXACT`, and unless an explicit `allowExternalFolder`-equivalent flag is set, require `resolved.startsWith(join(HOME,'agents') + sep)`. Replace the literal-`..` test with `realpath` resolution so symlink escapes collapse. Add `G03-OVERLAP` for parity.

---

## Finding 2 — `confineToProjectsStore` triplicated (LOW, partial / SSOT)

Three byte-identical copies of the same `?path=` confinement helper:

- `app/api/sessions-browser/sessions/[sid]/context-breakdown/route.ts:36-45`
- `app/api/sessions-browser/sessions/[sid]/search/route.ts:33-39`
- `app/api/sessions-browser/sessions/[sid]/range/route.ts:33-39`

All three: `path.resolve(rawPath)` → require `.jsonl` suffix → require `startsWith(~/.claude/projects + sep)`. **Functionally correct and currently in agreement** (I diffed all three — identical logic and root). The risk is **SSOT drift**: a future fix to one copy (e.g. adding `realpath` for symlink safety) silently leaves the other two weaker. The TRDD that flagged "triplicated" is accurate; the "they might disagree" concern is, today, not realized — hence `partial`, not `gap`.

**Fix sketch (owner: ai-maestro).** Hoist a single `confineToProjectsStore` into `services/sessions-browser-service.ts` (alongside `hasSessionCookie`/`resolveSessionPath`) and import it in all three routes. One source, one place to harden.

---

## Finding 3 — `GET /api/agents/folders` is unauthenticated (LOW, gap)

**`app/api/agents/folders/route.ts:17-25`.** No `requireAuth` / `enforceAuth` / `hasSessionCookie` / `authenticateFromRequest` import or call exists in the file (verified: grep returns nothing). It lists subdirectories, confined to `$HOME` with a `realpathSync` symlink re-check (`33-40`) — so it is **read-only and home-confined**, limiting impact to home-tree directory enumeration. But its sibling `app/api/agents/browse-dir/route.ts:110` calls `requireAuth(req)` AND even per-agent-confines an authenticated agent caller to its own workdir (`135-167`). The inconsistency means a forged-shape request (no identity) can enumerate the home directory tree via `folders` while the analogous `browse-dir` rejects it.

**Fix sketch (owner: ai-maestro).** Add `requireAuth(req)` at the top of the GET (the route already imports nothing — add `import { requireAuth } from '@/lib/route-auth'`). Optionally mirror `browse-dir`'s per-agent confinement for agent callers.

---

## Finding 4 — Bare-prefix allowlists allow sibling-prefix paths (LOW, partial)

**`app/api/agents/browse-dir/route.ts:79`** — `ALLOWED_PREFIXES.some(prefix => normalizedPath.startsWith(prefix))` where `prefix = join(HOME,'agents')` (no trailing `sep`). A sibling like `~/agentsEvil/` passes the allowlist (string-prefix). For an **authenticated agent** caller the later `isWithinDir(...)` check (`94-98`, uses `path.relative`) still confines to its own workdir, so the bug is inert there. For the **system-owner** caller there is no per-agent check, so `~/agentsEvil/` would be browsable (read-only, within HOME, human-owner-driven only). Same bare-prefix pattern in **`app/api/settings/global-elements/route.ts:441`** (`resolved.startsWith(resolvedVersionDir)` without trailing sep) — read-only element listing.

**Fix sketch (owner: ai-maestro).** Append `sep` to every prefix before `startsWith`, or use `path.relative`-based containment (as `browse-dir:isWithinDir` already does for the per-agent check). Apply uniformly.

---

## Compliant areas (verified, no action)

- **shell-guard** (`lib/agent-shell-guard.ts:55-115`): `cd`/`pushd` overrides; allowlist = resolved `$AGENT_WORK_DIR` + `/tmp` + `/private/tmp` + `/var/folders`; fail-OPEN only when `AGENT_WORK_DIR` is unset (correctly documented as defense-in-depth, not a sandbox). Installer (`lib/agent-shell-guard-install.ts:45-67`) is idempotent, tmp+rename, mode `0o600`. Wired into the wake path via `agent-runtime` / `sessions-service` / `agents-core-service` with `AGENT_WORK_DIR` set through tmux `-e` (`agents-core-service.ts:1989`, `sessions-service.ts:767`,`880`). VERIFIED.
- **DeleteAgent folder-delete guard** (`services/element-management-service.ts:6237-6307`): hard-delete+`deleteFolder` only fires when `resolve(workingDirectory).startsWith(resolve(HOME,'agents') + '/')` AND `!== agentsRoot` (`6243`); else `EXE: REFUSED — folder outside ~/agents/` (`6298`). The Claude-history purge has its own independent root check (`6280-6293`). The CLAUDE.md belt-and-braces claim is real. VERIFIED.
- **CreateAgent G03** (`6614-6759`): ENFORCE forces `~/agents/` unless `allowExternalFolder` (`6671-6678`); SAFETY's BLOCKED_TREE includes `process.cwd()` (AI Maestro source) + `/tmp` and BLOCKED_EXACT includes `/`,`HOME`,Desktop/Documents/Downloads (`6689-6725`) — these apply EVEN for `allowExternalFolder`; OVERLAP prevents shared/nested dirs (`6727-6756`). VERIFIED.
- **sessions-browser cookie + path guards**: all 9 routes call `hasSessionCookie` (verified count=2 each = import+call). The 3 `sessions/[sid]/*` routes that accept caller-controlled `?path=` all run it through `confineToProjectsStore` and reject non-store paths with 400 (`context-breakdown:144-147`, `search:82-86`, `range:90-94`). The `timelines/[tid]/*` routes resolve the path **server-side** from the timeline registry (`timelines/[tid]/range/route.ts:53` → `readTimelineRange(tid,…)`), so they have no caller-controlled path surface. `hasSessionCookie` requires a non-empty `aim_session` cookie value (`services/sessions-browser-service.ts:150-163`). VERIFIED.
- **creation-helper/file-picker** (`app/api/agents/creation-helper/file-picker/route.ts`): auth-gated (`29`), writes ONLY to hardcoded `~/agents/haephestos/uploads/` (`12`), filename sanitized (strips `/`,`\`) (`70`), ext allowlist (`54`), size cap (`43`), defense-in-depth `resolve().startsWith(UPLOAD_DIR + '/')` (`81-84`). VERIFIED.
- **creation-helper/cleanup** (`.../cleanup/route.ts`): `enforceAuth` (`24`); deletes only hardcoded `~/agents/haephestos/` + its derived Claude cache (`32-35`) — no user path input. VERIFIED.
- **global-plugins POST** (`app/api/settings/global-plugins/route.ts:204-250`): `enforceSystemOwner` (`208`), plugin key validated by `SAFE_PATH_COMPONENT` regex to block traversal into settings.json (`220-222`), routes through `ChangePlugin`. VERIFIED.
- **element-content GET** (`app/api/settings/element-content/route.ts`): `requireAuth` (`30`), read confined to `~/.claude/plugins/` via `realpath` (`46-54`), `mcp-tools` writes only to `os.tmpdir()` (`79`). VERIFIED.
- **sessions/me/user-input** (`app/api/sessions/me/user-input/route.ts:30`): auth-gated, writes only a timestamp via `recordUserInput` (no path input). VERIFIED.
- **sessions/[id]/rename** (`app/api/sessions/[id]/rename/route.ts:26`): `enforceAuth`; deprecated, delegates to `renameSession`. VERIFIED.
- **agents/[id] PATCH router** (`app/api/agents/[id]/route.ts:54`,`168`): `authenticateFromRequest` + `buildAuthContext`, dispatches to Change\* pipelines (no raw write). VERIFIED.

---

## Methodology note

Every "compliant" verdict was reached by opening the cited file and tracing the control flow, not by trusting a grep hit (per the claim-verification rule). Finding 1's exploitability was refined downward (HIGH→MEDIUM) after reading `lib/authorization.ts:168-173`, which DENIES self-modify for `modify-agent` — contradicting the stale comment at `element-management-service.ts:96`. The gap is real but reachable only via MANAGER / COS / owner authority, not by an arbitrary agent on itself.
