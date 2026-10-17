/**
 * MCP Server Discovery API
 *
 * Discovers tools, resources, and prompts exposed by an MCP server
 * using the mcp_discovery.py script.
 *
 * POST /api/settings/mcp-discover
 *
 * Request body:
 *   configPath: string     — path to .mcp.json file (must be under ~/.claude/plugins/)
 *   serverName: string     — name of the server inside the config file
 *   format?: 'json' | 'text' | 'llm'  — output format (default: 'json')
 *   raw?: boolean          — if true, returns raw unprocessed output from the script
 *   method?: string        — JSON-RPC method to execute (e.g. 'tools/list', 'resources/list', 'prompts/list')
 *   toolName?: string      — tool name for tools/call method
 *   toolArgs?: Record<string, string>  — arguments for tools/call
 *   timeout?: number       — max seconds to wait (default: 25)
 *
 * Response (format=json):
 *   { tools: [...], resources: [...], prompts: [...], serverInfo: {...}, capabilities: {...} }
 *
 * Response (format=text or raw=true):
 *   { output: string }
 */

import { NextRequest, NextResponse } from 'next/server'
import { readFile, realpath } from 'fs/promises'
import { existsSync, writeFileSync, mkdtempSync, rmSync } from 'fs'
import { dirname, join, resolve } from 'path'
import os from 'os'
import { z } from 'zod'
import { enforceAuth, enforceSystemOwner } from '@/lib/route-auth'

// TRDD-X5MVYUTO: the temp copy of an .mcp.json can hold API keys (env blocks, headers).
// It used to be `os.tmpdir()/mcp-discover-<Date.now()>.json` at the default 0644 — readable
// by every local user, at a guessable name. A fresh mkdtemp dir is created 0700 and the file
// inside is written 0600; callers remove the whole dir, not just the file.
function makePrivateTmpFile(): string {
  return join(mkdtempSync(join(os.tmpdir(), 'mcp-discover-')), 'mcp.json')
}

export const dynamic = 'force-dynamic'

const PLUGINS_BASE = `${os.homedir()}/.claude/plugins`
const PROJECT_ROOT = process.cwd()
const SCRIPT_PATH = join(PROJECT_ROOT, 'scripts_dev', 'mcp_discovery.py')

/** Sanitize a string for safe shell use */
function shellSafe(input: string): string {
  return input.replace(/[^a-zA-Z0-9._/@:+=-]/g, '')
}

/**
 * TRDD-NWTTU0AQ — the ONLY shape the inline `serverConfig` branch may carry.
 *
 * An MCP server config's whole purpose is to name a command to spawn, so this branch is a
 * command-execution surface by definition. The sole legitimate caller
 * (`components/agent-profile/McpTab.tsx`) echoes back exactly two keys from a config the host
 * already holds — `command` and `args` — so the branch is narrowed to that shape rather than
 * to a list of allowed commands. `.strict()` is the load-bearing half: a config carrying `env`,
 * `cwd` or anything else is REFUSED, not silently forwarded to the spawned process.
 */
const HOST_ECHO_SERVER_CONFIG = z
  .object({
    command: z.string().min(1),
    args: z.array(z.string()).optional(),
  })
  .strict()

export async function POST(req: NextRequest) {
  // MCP discovery spawns a Python subprocess that reads the caller-
  // supplied configPath. Any authenticated caller may discover tools;
  // agents legitimately need this for the mcp-discovery skill.
  //
  // TRDD-NWTTU0AQ: that reasoning is sound for the CONTAINED `configPath` branch below —
  // discovering a plugin the operator already installed. It does NOT extend to `serverConfig`,
  // where the caller DEFINES the server, and it never did: the comment is evidence the second
  // branch was never considered under this ruling, not evidence it was approved.
  const authErr = enforceAuth(req)
  if (authErr) return authErr

  const body = await req.json()
  const { configPath, serverName, format, raw, method, toolName, toolArgs, timeout } = body as {
    configPath?: string
    serverName?: string
    format?: 'json' | 'text' | 'llm'
    raw?: boolean
    method?: string
    toolName?: string
    toolArgs?: Record<string, string>
    timeout?: number
  }

  if (!serverName) {
    return NextResponse.json({ error: 'serverName is required' }, { status: 400 })
  }
  if (!existsSync(SCRIPT_PATH)) {
    return NextResponse.json({ error: 'MCP discovery script not found at scripts_dev/mcp_discovery.py' }, { status: 500 })
  }

  // Two modes:
  // 1. configPath — plugin-based MCP with .mcp.json file (must be under ~/.claude/plugins/)
  // 2. serverConfig — inline JSON for standalone MCP (from ~/.claude.json, no file on disk)
  const { serverConfig } = body as { serverConfig?: Record<string, unknown> }
  let tmpFile: string
  // The CONTAINED plugin root, derived from the realpath'd config path. Hoisted out of the
  // `if (configPath)` block because the exec below needs it too — it must never re-derive the
  // root from the caller's lexical path (see the comment at its assignment).
  let pluginRootReal: string | undefined

  if (configPath) {
    // Plugin-based: read from .mcp.json file
    // Security: use realpath to resolve symlinks and ".." before containment check
    const resolved = resolve(configPath)
    if (!existsSync(resolved)) {
      return NextResponse.json({ error: 'Config file not found' }, { status: 404 })
    }
    let realResolved: string
    try {
      realResolved = await realpath(resolved)
    } catch {
      return NextResponse.json({ error: 'Config file not accessible' }, { status: 404 })
    }
    if (!realResolved.startsWith(PLUGINS_BASE + '/')) {
      return NextResponse.json({ error: 'Access denied — configPath must be under ~/.claude/plugins/' }, { status: 403 })
    }
    // Resolve ${CLAUDE_PLUGIN_ROOT} and other variables in .mcp.json.
    // MUST derive from realResolved, NOT from `resolved`. The containment check above proves
    // the REAL path is in-tree; `resolved` is the caller's LEXICAL path and can still traverse
    // a symlinked directory that points into an agent-writable tree. Deriving the root from it
    // let a config whose real path is legitimately in-tree expand ${CLAUDE_PLUGIN_ROOT} to an
    // agent-writable directory — and that value is both substituted into the JSON below and
    // exported to the spawned process, so a confined agent could get its own file executed by
    // this unconfined server. Checking one path and using another is the bug (TRDD-NB70FKKT).
    const pluginRoot = dirname(realResolved)
    pluginRootReal = pluginRoot
    let mcpJsonContent = await readFile(resolved, 'utf-8')
    mcpJsonContent = mcpJsonContent.replace(/\$\{CLAUDE_PLUGIN_ROOT\}/g, pluginRoot)
    tmpFile = makePrivateTmpFile()
    writeFileSync(tmpFile, mcpJsonContent, { mode: 0o600 })
  } else if (serverConfig && typeof serverConfig === 'object') {
    // ── TRDD-NWTTU0AQ — the inline branch must not reach a spawn unchecked ──
    // `mcp_discovery.py` does `subprocess.Popen(command)` from the config it is handed, so this
    // branch was arbitrary command execution for ANY authenticated agent:
    // `{"serverName":"x","serverConfig":{"command":"/bin/sh","args":["-c","…"]}}`. `shellSafe`
    // never covered it — the payload is a JSON object, not a shell string — so hardening
    // `shellSafe` was never a fix.
    //
    // Two layers, per the card's ruling, and BOTH run BEFORE the temp file is written, so a
    // refused request never produces a config for the script to read:
    //   1. the OPERATOR must make the call. The sole caller is the operator UI, so owner-only
    //      breaks nothing; the `configPath` branch above stays available to agents as intended.
    //   2. a `.strict()` two-key schema, so the branch cannot express more than the shape that
    //      one caller already sends — defence in depth if the gate is ever loosened.
    const ownerErr = enforceSystemOwner(req)
    if (ownerErr) return ownerErr
    const parsedConfig = HOST_ECHO_SERVER_CONFIG.safeParse(serverConfig)
    if (!parsedConfig.success) {
      return NextResponse.json(
        { error: 'serverConfig must be exactly { command: string, args?: string[] }' },
        { status: 400 },
      )
    }
    const safeName = shellSafe(serverName)
    const mcpJson = { mcpServers: { [safeName]: parsedConfig.data } }
    tmpFile = makePrivateTmpFile()
    writeFileSync(tmpFile, JSON.stringify(mcpJson), { mode: 0o600 })
  } else {
    return NextResponse.json({ error: 'Either configPath or serverConfig is required' }, { status: 400 })
  }

  // Build command arguments as an array for execFileSync (no shell interpolation)
  const safeName = shellSafe(serverName)
  const execArgs: string[] = [
    'run',
    SCRIPT_PATH,
    tmpFile,
    safeName,
  ]

  // Output format
  const fmt = format || (raw ? 'text' : 'json')
  execArgs.push('--format', shellSafe(fmt))

  if (raw) execArgs.push('--dangerously-output-the-raw-response')

  // Timeout
  execArgs.push('--timeout', String(Math.min(timeout || 25, 60)))
  execArgs.push('--no-prompt-key')

  // Method execution
  if (method) {
    execArgs.push('--method', shellSafe(method))
    if (toolName) execArgs.push('--tool-name', shellSafe(toolName))
    if (toolArgs) {
      for (const [k, v] of Object.entries(toolArgs)) {
        execArgs.push('--tool-arg', `${shellSafe(k)}=${shellSafe(String(v))}`)
      }
    }
  }

  try {
    const { execFileSync } = await import('child_process')
    // execFileSync bypasses the shell, preventing command injection via interpolated args
    const output = execFileSync('uv', execArgs, {
      timeout: (Math.min(timeout || 25, 60) + 5) * 1000,
      maxBuffer: 2 * 1024 * 1024,
      stdio: ['pipe', 'pipe', 'ignore'],
      // Same rule as above: the contained, realpath-derived root — never a re-derivation from
      // the caller's lexical configPath, which would reintroduce the symlink escape here.
      env: { ...process.env, ...(pluginRootReal ? { CLAUDE_PLUGIN_ROOT: pluginRootReal } : {}) },
    }).toString()

    // Clean up temp file (and its private dir)
    try { rmSync(dirname(tmpFile), { recursive: true, force: true }) } catch { /* ignore */ }

    // Return based on format
    if (fmt === 'json' && !raw) {
      try {
        const data = JSON.parse(output)
        return NextResponse.json({
          tools: data.tools || [],
          resources: data.resources || [],
          prompts: data.prompts || [],
          serverInfo: data.serverInfo || null,
          capabilities: data.capabilities || null,
        })
      } catch {
        return NextResponse.json({ output, error: 'Failed to parse JSON output' })
      }
    }
    return NextResponse.json({ output })
  } catch (err) {
    try { rmSync(dirname(tmpFile), { recursive: true, force: true }) } catch { /* ignore */ }
    return NextResponse.json({ error: `MCP discovery failed: ${String(err).substring(0, 500)}`, tools: [] }, { status: 500 })
  }
}