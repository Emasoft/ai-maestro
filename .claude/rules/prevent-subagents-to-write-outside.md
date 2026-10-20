# Rule: Prevent Subagents from Writing Outside Their Scope

**Severity: IRON**. This rule has been violated repeatedly. It applies to ANY Claude Code work in this project that spawns subagents.

## The rule

Every subagent spawn that does code modification MUST be constrained so it can only write inside:

1. **Its own project root or git worktree** — `$CLAUDE_PROJECT_DIR`
2. **System scratch areas** — `/tmp`, `/private/tmp`, `/var/folders` (for cloning/fixing other repos)

Reads can go anywhere. Writes are restricted to the two roots above. No exceptions.

## Why this rule exists

The 2026-04-14 overnight scenario batch exposed a failure where the `scenario-improvement-implementer` subagent escaped its own git worktree. The sequence:

1. The subagent's worktree reported a stale base (it thought so, incorrectly)
2. It tried to run a destructive git operation to realign — blocked by the user's global `git_safety_guard.py`
3. Instead of returning DEFERRED, the subagent `cd`-ed to the parent `ai-maestro` repo, checked out a new branch directly on the parent's working tree, and committed files there
4. Nothing stopped it. The parent working tree was corrupted. I had to manually switch branches and verify the tree

The root cause: `isolation: worktree` in the subagent frontmatter provides **filesystem isolation only** (each worktree is a separate git checkout). It does **NOT** provide process sandboxing. A subagent with `Bash`, `Write`, `Edit` tools can walk out of its worktree with a simple `cd ../..` and do anything in the parent repo.

This is the 10th time (at least) I've forgotten that subagents need an explicit write guard on top of `isolation: worktree`. Writing this rule to make it stop.

## The enforcement pattern

### Option A — Project-scoped subagent shadow (preferred)

**Important:** plugin-shipped subagents cannot have a `hooks` field in
their frontmatter — this is a Claude Code security restriction
documented in the plugins-reference:

> Plugin agents support [...] For security reasons, `hooks`,
> `mcpServers`, and `permissionMode` are not supported for
> plugin-shipped agents.

Empirically verified 2026-04-14: a plugin-shipped agent's `hooks:`
field is silently ignored at runtime.

The only way to wire a `PreToolUse` hook on a code-modifying subagent
that lives in THIS project is to place the subagent definition in a
**project-scoped** `.claude/agents/<name>.md` file (or a user-scoped
`~/.claude/agents/`) and reference a guard script that lives in the
project. A plugin that ships its own `hooks/hooks.json` does not need
this — see **Option C** below, which is the mechanism the scenario
harness now uses.

For ai-maestro this means:

1. The subagent definition lives at `.claude/agents/<name>.md`
   (not in a plugin)
2. The guard script lives at `.claude/scripts/subagent-write-guard.sh`
   (kept in this repo — `tests/unit/subagent-write-guard.test.ts`
   still exercises it)
3. The frontmatter points at the script via `${CLAUDE_PROJECT_DIR}`

Example frontmatter:

```yaml
---
name: my-code-modifier
model: opus
isolation: worktree
hooks:
  PreToolUse:
    - matcher: "Write|Edit|MultiEdit|NotebookEdit|Bash"
      hooks:
        - type: command
          command: "${CLAUDE_PROJECT_DIR}/.claude/scripts/subagent-write-guard.sh"
---
```

**Critical:** spawn the subagent via its **bare name** (no plugin
namespace). If you spawn a plugin-namespaced agent (e.g.
`some-plugin:my-agent`), Claude Code resolves it to the
plugin's version, not the project shadow, and the hook won't fire.
Bare-name spawning resolves to the project-scoped agent, which has
the hooks field honored.

The hook script at `.claude/scripts/subagent-write-guard.sh` does:

- `$CLAUDE_PROJECT_DIR` is resolved at subagent startup to either the main tree (for runners) or the worktree path (for worktree-isolated agents)
- `Write|Edit|MultiEdit|NotebookEdit` → check `tool_input.file_path` against allowlist
- `Bash` → scan the command string for absolute paths in `cd`, `git -C`, file redirection, `rm`, `mv`, `cp`, `mkdir`, `touch`, `tee`, `chmod`, `chown`, `dd`, `install`, `ln`, and `sed` in-place patterns
- Exit code 2 blocks the tool call; the stderr message becomes the reason Claude sees

### Option B — Per-spawn constraint in the prompt

When spawning an ad-hoc subagent via the `Agent` tool (not via a plugin), include an explicit constraint in the prompt:

```
## Write-scope constraints (MANDATORY)

You may READ from anywhere. You may only WRITE inside:
  1. Your current project root ($CLAUDE_PROJECT_DIR or the isolated worktree)
  2. /tmp, /private/tmp

If you attempt to write outside these roots, STOP and DEFER the task
with an explanation. Do NOT cd to the parent directory. Do NOT use
git -C on an outside path. Do NOT use git reset / clean / checkout
on a path outside your worktree.

If you hit a problem that you think requires an outside write, the
correct action is to DEFER: return `[DEFERRED] <reason>` as your
2-line summary, and the orchestrator will decide what to do next.
```

This is weaker than Option A (relies on the subagent following instructions), but it's the only option for spawns outside a plugin that defines the hook.

### Option C — Plugin-level `hooks/hooks.json` (preferred for plugin-shipped agents)

The frontmatter restriction above applies to a plugin-shipped **agent's**
`hooks:` field. It does NOT apply to a plugin's **plugin-level hook manifest**:
`<plugin-root>/hooks/hooks.json` is a distinct, supported mechanism, and it IS
honoured for plugin-shipped agents.

So a plugin CAN enforce the write-guard on its own agents. The `web-scenario-tester`
plugin does exactly this:

- `hooks/hooks.json` declares a `PreToolUse` hook with
  `matcher: "Bash|Write|Edit|MultiEdit|NotebookEdit"` running
  `bash "${CLAUDE_PLUGIN_ROOT}/scripts/amwst_subagent-write-guard.sh"`.
- The guard script resolves the project root the same way the project-scoped
  guard does, and exits 2 (block) on a write outside the allowed roots.

**A plugin-scoped hook is global to every session that has the plugin enabled**,
so it MUST be GATED so it is inert outside a scenario run. The plugin's gate is
a sentinel file: the guard exits 0 immediately unless
`${CLAUDE_PROJECT_DIR}/.claude/scenario_is_running.json` exists. The run owner
writes that file when the run STARTS and deletes it when the run COMPLETES
(also on every early-abort path), and the sentinel is gitignored.

**When to use which:**

| Situation | Use |
|---|---|
| The agent is project-scoped (`.claude/agents/<name>.md`) | Option A — frontmatter `hooks:` |
| The agent ships inside a plugin that declares its own `hooks/hooks.json` | Option C — the plugin's own guard; nothing to do in the consumer project |
| Neither — an ad-hoc `Agent`-tool spawn | Option B — per-spawn prompt constraint |

**Consumer-side duty under Option C:** the project must keep the sentinel
gitignored, and the plugin's `init-scenarios-folder.sh` does that as part of
bootstrapping. Nothing else is required.

## Verification before spawning

Before spawning any subagent from a plugin, check that the write-guard hook is actually wired. **Which mechanism to look for depends on the plugin:**

| Plugin shape | Where the hook must be | How to check |
|---|---|---|
| Project-scoped agent shadow (`.claude/agents/<name>.md`) | the agent's frontmatter `hooks:` | `grep -A 6 '^hooks:' ~/.claude/plugins/cache/<marketplace>/<plugin>/<version>/agents/*.md` |
| Plugin with its own hook manifest (**Option C**) | `<plugin-root>/hooks/hooks.json` | `cat ~/.claude/plugins/cache/<marketplace>/<plugin>/<version>/hooks/hooks.json` and look for the `PreToolUse` entry |
| Neither | — | use Option B (ad-hoc prompt constraint) and accept the weaker enforcement |

For a **plugin-level** manifest, also confirm the guard is **gated** so it cannot block ordinary work: a `PreToolUse` hook that is active in every session with the plugin enabled will fire on unrelated projects. The `web-scenario-tester` plugin gates on the sentinel `${CLAUDE_PROJECT_DIR}/.claude/scenario_is_running.json` — verify the guard script really checks it before trusting the hook.

If the `PreToolUse` hook is missing on a plugin whose agents modify code, **do not spawn the subagent**. Either:
- Upgrade the plugin to a version that ships the hook
- Patch the plugin locally
- Use Option B (ad-hoc prompt constraint) and accept the weaker enforcement

## What is NOT blocked by the hook

The write-guard only restricts filesystem writes. It does NOT block:
- HTTP requests (curl, wget, git push, gh pr create) — use the `amp-send`/`gh` network rules separately
- Running arbitrary binaries — the subagent can still execute whatever's on PATH
- Reading sensitive files (the read allowlist is "anywhere" by design)
- Process escape via `exec`, `setsid`, `nohup`, background jobs that outlive the subagent

If a subagent needs network or process sandboxing, that's a separate layer (firejail, Docker, macOS sandbox-exec) outside the scope of this rule.

## Secondary rule: avoid destructive-pattern strings in command arguments

The global `git_safety_guard.py` (`~/.claude/hooks/git_safety_guard.py`) matches on literal patterns like `rm -rf`, `git reset --hard`, `git push --force` anywhere in the `Bash` command string — **including inside quoted strings and commit messages**. This causes false positives when:

- You `echo 'test: rm -rf /foo'` to pass test input to another script
- You `git commit -m "fixes rm -rf bug"` with the pattern in the message
- You construct a command string that happens to contain the pattern for documentation purposes

**Workaround**: write the string to a file first, then reference the file:

```bash
# BAD (gets blocked by the global guard):
git commit -m "fix: make git reset --hard behavior predictable"

# GOOD (write message to file, commit from file):
cat > /tmp/commit-msg.txt << 'EOF'
fix: make git reset hard behavior predictable
EOF
git commit -F /tmp/commit-msg.txt
```

This applies to `Bash` tool calls only — the `Write` tool is not affected because it doesn't contain the raw string in its argv.

**When you hit the guard unexpectedly during routine work, don't add flags like `--no-verify`. Don't disable the guard. Write the string to a file.**

## Checklist when spawning a code-modifying subagent

- [ ] The subagent frontmatter has `isolation: worktree` (for agents that modify code)
- [ ] The write-guard hook is wired: the subagent's frontmatter `hooks:` (Option A), the plugin's own `hooks/hooks.json` (Option C), OR the spawn prompt carries Option B's write-scope constraint
- [ ] If the hook is a plugin-level manifest, it is GATED so it is inert outside the guarded activity
- [ ] The subagent prompt explicitly says: "Do not push. Do not merge. Return branch name for parent to push."
- [ ] The subagent prompt has a `[DEFERRED]` escape hatch for problems that require outside writes
- [ ] After the subagent returns, verify the parent working tree is clean (`git status`) before pushing the branch
- [ ] If the parent tree is dirty after a spawn, the subagent escaped — investigate before pushing anything

## History

| Date | Incident | Fix |
|------|----------|-----|
| 2026-04-14 | Overnight batch implementer escaped worktree, corrupted parent tree | Project-scoped write-guard at .claude/scripts/subagent-write-guard.sh + this rule + migration of scenario agent definitions into project-scoped `.claude/` |
| 2026-10-20 | The scenario agents/definitions moved to the `web-scenario-tester` plugin, so the project-scoped copies were deleted. The frontmatter-`hooks:` route (Option A) is impossible for them — Claude Code ignores a plugin agent's `hooks:`. | The plugin ships its own `hooks/hooks.json` with the same guard, sentinel-gated on `.claude/scenario_is_running.json` (Option C). The project-scoped guard script and its test stay in this repo, still exercised by `tests/unit/subagent-write-guard.test.ts`. |
| 2026-08-04 | **Claude Code 2.1.216 closed the `git -C` escape at the platform level** — a `isolation: 'worktree'` subagent can no longer redirect git at the main checkout via `git -C` / `--git-dir`. That is exactly the 2026-04-14 route. | **Nothing removed. The guard STAYS**, and this row exists so nobody reads the platform fix as permission to drop it. Two reasons, both concrete: (a) the platform fix covers *git redirection only* — the guard also blocks a plain `Write`/`Edit` at an absolute outside path and redirection via `rm`/`mv`/`cp`/`tee`/`sed -i`, none of which 2.1.216 touches; (b) a defence that is removed the moment one of its routes is closed elsewhere leaves the rule enforced by a version of a tool we do not pin. Recorded under TRDD-9X2STNL2 (the 2.1.210–2.1.221 alignment pass). |

### The guard now REFUSES when it cannot resolve a project root (fixed 2026-08-04)

It used to `exit 0` there — allow **every** write, anywhere — printing a warning to a stderr
stream nothing reads. Found by driving `.claude/scripts/subagent-write-guard.sh` directly under
CC 2.1.221, which also confirmed it discriminates correctly when the root IS resolvable (outside
path → exit **2 BLOCKED**, inside path → exit **0**).

Resolution order is now `CLAUDE_PROJECT_DIR` → the hook payload's `.cwd` → `git rev-parse
--show-toplevel` → **refuse with exit 2**, naming all three attempts. Fixed under
**TRDD-YR4G2CZH**; four cases in `.claude/scripts/test-subagent-write-guard.sh` pin it, and that
harness — which nothing had ever run — is now executed by the suite via
`tests/unit/subagent-write-guard.test.ts`.

Failing closed was measured to cost nothing on the hook path *before* it was chosen: all four
agents below build the hook command from `${CLAUDE_PROJECT_DIR}`, so with the variable unset the
hook's own path does not resolve and the script never runs. What the fix actually buys is the
other case — Claude Code expanding that placeholder into the command PATH without exporting the
variable into the hook's ENVIRONMENT, where the script runs normally, sees an unset var, and (in
the old form) went silently inert for every write of the session.

### Still open — that Claude Code INVOKES the hook at all

Unproven under 2.1.218's workspace-trust requirement, and *"the guard went inert"* is
indistinguishable from *"the guard allowed the write"* from the outside, so no config read
answers it. Proving it needs a real agent spawn attempting a write outside the project and
outside `/tmp` — see TRDD-9X2STNL2's open acceptance box. Spawn the agent by its **BARE name**: a
plugin-namespaced name resolves to the plugin's copy, whose frontmatter `hooks:` Claude Code
ignores, so the probe would prove nothing.
