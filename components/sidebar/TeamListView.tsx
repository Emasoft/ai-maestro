'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
// (useRouter removed — team meetings are no longer launched from the sidebar)
import { Plus, UsersRound, X, AlertTriangle } from 'lucide-react'
import type { Team } from '@/types/team'
import type { Agent } from '@/types/agent'
import TeamCard from './TeamCard'
import { useGovernance } from '@/hooks/useGovernance'
import { sudoFetch } from '@/lib/sudo-fetch'
import { useSudo } from '@/contexts/SudoContext'
import PasswordDialog from '@/components/governance/PasswordDialog'

interface TeamListViewProps {
  agents: Agent[]
  searchQuery: string
  /**
   * TRDD-1CMK59SB: notify the parent (AgentList) after a team is created,
   * edited, or deleted so it can re-fetch ITS OWN `teams` state — the
   * Agents-tab sidebar's team-based grouping is derived from that
   * component-local state, which otherwise only ever fetches once on
   * mount and goes stale the instant a team mutates while the sidebar is
   * already mounted (the overwhelmingly common case).
   */
  onTeamsChanged?: () => void
}

export default function TeamListView({ agents, searchQuery, onTeamsChanged }: TeamListViewProps) {
  const [teams, setTeams] = useState<Team[]>([])
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState<string | null>(null)
  const [showCreate, setShowCreate] = useState(false)
  const [editingTeam, setEditingTeam] = useState<Team | null>(null)

  // Proposal 33 (2026-04-20): pre-flight the MANAGER requirement for
  // team creation. When no MANAGER is assigned on this host the R9.8
  // blocking cascade will immediately freeze any new team, so we
  // disable the Create Team button and surface an amber banner
  // explaining the blocker before the user wastes time in the wizard.
  const governance = useGovernance(null)

  // API-MAJ-01 (2026-05-04): PUT /api/teams/[id] is now sudo-gated
  // when the body carries `agentIds` (membership changes trigger
  // governance pipelines). sudoFetch handles the 403→retry-with-token
  // loop transparently; pure-rename PUTs return 200 directly with no
  // sudo prompt because the route handler skips the guard.
  const { requestSudoToken } = useSudo()

  const mountedRef = useRef(true)

  useEffect(() => {
    return () => { mountedRef.current = false }
  }, [])

  const fetchTeams = useCallback(async () => {
    try {
      setFetchError(null)
      const res = await fetch('/api/teams')
      if (!mountedRef.current) return
      if (!res.ok) {
        const data = await res.json().catch(() => ({ error: `HTTP ${res.status}` }))
        if (!mountedRef.current) return
        setFetchError(data.error || `Failed to load teams (${res.status})`)
        return
      }
      const data = await res.json()
      if (!mountedRef.current) return
      setTeams(data.teams || [])
    } catch {
      if (!mountedRef.current) return
      setFetchError('Network error loading teams')
    } finally {
      if (mountedRef.current) setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchTeams()
  }, [fetchTeams])

  const filtered = searchQuery.trim()
    ? teams.filter(t =>
        t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.description?.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : teams

  // Team meetings are removed (R20): agents coordinate via AMP 1:1 + kanban.
  // Kept as a no-op for forward compatibility while TeamCard ignores the prop.
  const handleStartMeeting = (_team: Team) => { /* disabled */ }

  const [deleteTarget, setDeleteTarget] = useState<Team | null>(null)
  // Proposal 7 (2026-04-20): cascade-delete team agents via the
  // DeleteAgent pipeline. Default false — preserves long-standing
  // "agents revert to AUTONOMOUS" behaviour. The cascade runs through
  // the full pipeline (never raw registry writes), hard=true,
  // deleteFolder=true, and emits a ledger entry per agent.
  // TRDD-P7XKV3N9 Phase D: the former deletePassword/deleteError/deleting
  // state now lives INSIDE the unified PasswordDialog (it owns the input,
  // submit-in-flight, and error rendering). TeamListView keeps only the two
  // facts PasswordDialog cannot own: WHICH team is being deleted
  // (deleteTarget) and the cascade flag (read inside onSubmit).
  const [cascadeDeleteAgents, setCascadeDeleteAgents] = useState(false)

  const resetDeleteModal = () => {
    setDeleteTarget(null)
    setCascadeDeleteAgents(false)
  }

  // UI-MAJ-06 (2026-05-05): close the delete-team modal on Escape.
  // Only attach the global keydown listener while the modal is open,
  // and detach it in cleanup. TRDD-P7XKV3N9 Phase D: the modal is now the
  // unified PasswordDialog, which ships no Escape handler, so this stays the
  // Escape-to-close path (alongside PasswordDialog's own X button → onCancel).
  // The old `!deleting` guard is gone because submit-in-flight state now lives
  // inside PasswordDialog and is not exposed here; pressing Escape closes the
  // dialog and the already-issued DELETE still completes and updates the list.
  useEffect(() => {
    if (!deleteTarget) return
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        resetDeleteModal()
      }
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [deleteTarget])

  // TRDD-P7XKV3N9 Phase D: PasswordDialog's onSubmit for the team-delete flow.
  // The WHOLE mint+DELETE lives here (not split mint→onSubmit / DELETE→onSuccess)
  // because DELETE /api/teams/[id] needs BOTH the sudo token (header) AND the
  // governance password IN THE BODY (the team governance layer verifies it —
  // app/api/teams/[id]/route.ts). The plaintext password is only available inside
  // onSubmit(pw); onSuccess receives just the token. So we mint the token from pw
  // and immediately issue the DELETE with token+pw+cascade, exactly as the old
  // inline modal did in one handler. Returning `{ ok:false, error }` on any mint
  // or delete failure keeps the dialog open and shows the error — preserving the
  // old "error keeps the modal open" behaviour. On success PasswordDialog fires
  // onSuccess, which closes the dialog.
  const handleDeleteSubmit = async (password: string): Promise<{ ok: boolean; error?: string }> => {
    if (!deleteTarget) return { ok: false, error: 'No team selected' }
    try {
      // DELETE /api/teams/[id] is classified "strict" (sudo-mode required)
      // AND requires the governance password in the body for the team
      // governance layer. The user types the password once inline; we
      // exchange it for a sudo token and pass BOTH to the DELETE call.
      const sudoRes = await fetch('/api/auth/sudo-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      })
      if (sudoRes.status === 403) {
        return { ok: false, error: 'Password does not match' }
      }
      if (!sudoRes.ok) {
        const err = await sudoRes.json().catch(() => ({ error: `HTTP ${sudoRes.status}` }))
        return { ok: false, error: err.error || 'Sudo token request failed' }
      }
      const { token: sudoToken } = await sudoRes.json() as { token: string }

      const res = await fetch(`/api/teams/${deleteTarget.id}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'X-Sudo-Token': sudoToken,
        },
        body: JSON.stringify({
          password,
          deleteAgents: cascadeDeleteAgents,
        }),
      })
      const data = await res.json().catch(() => ({ error: `HTTP ${res.status}` }))
      if (!res.ok) {
        return { ok: false, error: data.error || 'Failed to delete team' }
      }
      setTeams(prev => prev.filter(t => t.id !== deleteTarget.id))
      // TRDD-1CMK59SB: deleted team's (possibly reverted-to-AUTONOMOUS)
      // members must fall back to NO-TEAM in the sidebar immediately.
      onTeamsChanged?.()
      return { ok: true }
    } catch {
      return { ok: false, error: 'Network error' }
    }
  }

  // SCEN-005.03 + SCEN-010.02 (second option, 2026-04-30): forward the
  // optional `githubProject` from the form to the API.
  //   - undefined  → field omitted from request body (no change in edit mode)
  //   - null       → unlink the Project (edit mode only — POST schema doesn't
  //                  accept null since "no link" = field absent)
  //   - object     → link to that Project
  // The POST endpoint silently ignores `null` because the create-mode form
  // never produces it; we still guard at the call site to keep the request
  // body minimal.
  // UI-MAJ-03 (2026-05-05): guard every parent setState behind
  // mountedRef.current so a save completing AFTER unmount (e.g. user
  // closed the modal mid-request) doesn't trigger React's
  // "setState on unmounted component" warning. The pattern mirrors
  // the existing `fetchTeams` above. The function still returns the
  // error string normally — TeamFormModal owns its own saving/error
  // state and is responsible for guarding its own setSaving/setError
  // calls (which it does indirectly by being unmounted at that point).
  const handleSave = async (
    name: string,
    description: string,
    agentIds: string[],
    githubProject: { owner: string; repo?: string; number: number } | null | undefined,
    teamId?: string,
  ): Promise<string | null> => {
    try {
      if (teamId) {
        const body: Record<string, unknown> = { name, description, agentIds }
        // For PUT: undefined means "no change"; null means "unlink";
        // object means "link/replace". The PUT schema accepts null.
        if (githubProject !== undefined) body.githubProject = githubProject
        // sudoFetch transparently handles the 403 sudo_required path the
        // server returns when `agentIds` is in the body (API-MAJ-01).
        const res = await sudoFetch(`/api/teams/${teamId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }, requestSudoToken)
        const data = await res.json().catch(() => ({ error: `HTTP ${res.status}` }))
        if (!mountedRef.current) return null
        if (!res.ok) return data.error || 'Failed to update team'
        if (data.team) {
          setTeams(prev => prev.map(t => t.id === teamId ? data.team : t))
          // TRDD-1CMK59SB: membership may have changed — refresh the
          // sidebar's team-grouping state too.
          onTeamsChanged?.()
        }
      } else {
        const body: Record<string, unknown> = { name, description, agentIds }
        // For POST: only include when an actual link is provided. null/undefined → omit.
        if (githubProject) body.githubProject = githubProject
        // TRDD-1LX5LMBD: POST /api/teams is now sudo-gated (team creation
        // auto-creates an agent + AID keypair + role-plugin). sudoFetch
        // transparently handles the 403 sudo_required → password modal →
        // retry-with-token loop, matching the PUT path above.
        const res = await sudoFetch('/api/teams', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }, requestSudoToken)
        const data = await res.json().catch(() => ({ error: `HTTP ${res.status}` }))
        if (!mountedRef.current) return null
        if (!res.ok) return data.error || 'Failed to create team'
        if (data.team) {
          setTeams(prev => [...prev, data.team])
          // TRDD-1CMK59SB: new team's members must move out of NO-TEAM in
          // the sidebar immediately, not after a full page reload.
          onTeamsChanged?.()
        }
      }
      if (!mountedRef.current) return null
      setShowCreate(false)
      setEditingTeam(null)
      return null
    } catch (err) {
      if (!mountedRef.current) return null
      return err instanceof Error ? err.message : 'Network error'
    }
  }

  if (loading) {
    return (
      <div className="px-4 py-8 text-center text-gray-400">
        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-gray-400 mx-auto mb-2" />
        <p className="text-xs">Loading teams...</p>
      </div>
    )
  }

  return (
    <div className="py-2">
      {/* Fetch error banner */}
      {fetchError && (
        <div className="mx-3 mb-2 bg-red-900/20 border border-red-800 rounded-lg px-3 py-2 text-xs text-red-400 flex items-center justify-between gap-2">
          <span>{fetchError}</span>
          <button onClick={fetchTeams} className="text-red-300 hover:text-white underline flex-shrink-0">Retry</button>
        </div>
      )}

      {/* Proposal 33: MANAGER-required preflight banner — render before
          the Create button so the user sees the blocker first. */}
      {!governance.hasManager && (
        <div className="mx-3 mb-2 p-2 rounded-md bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-300 flex items-start gap-2">
          <AlertTriangle className="w-3 h-3 flex-shrink-0 mt-0.5" />
          <span>
            <strong>No MANAGER on this host.</strong> New teams would
            be blocked immediately (R9.8). Assign a MANAGER first via
            an agent&apos;s Title Assignment Dialog.
          </span>
        </div>
      )}

      {/* Create button */}
      <div className="px-3 mb-2">
        <button
          onClick={() => { setEditingTeam(null); setShowCreate(true) }}
          disabled={!governance.hasManager}
          title={governance.hasManager
            ? 'Create a new team'
            : 'Cannot create team — no MANAGER on this host. Assign one first.'}
          className={`w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs border border-dashed transition-all ${
            governance.hasManager
              ? 'text-gray-400 hover:text-gray-300 border-gray-700 hover:border-gray-600 hover:bg-gray-800/50'
              : 'text-gray-600 border-gray-800 cursor-not-allowed'
          }`}
        >
          <Plus className="w-3.5 h-3.5" />
          Create Team
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="px-6 py-8 text-center">
          <UsersRound className="w-10 h-10 text-gray-700 mx-auto mb-3" />
          <p className="text-sm text-gray-500 mb-1">
            {searchQuery ? 'No teams match your search' : 'No teams yet'}
          </p>
          {!searchQuery && (
            <p className="text-xs text-gray-600">
              Create a team to group agents for meetings
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-0.5">
          {filtered.map(team => (
            <TeamCard
              key={team.id}
              team={team}
              agents={agents}
              onStartMeeting={handleStartMeeting}
              onEdit={(t) => { setEditingTeam(t); setShowCreate(true) }}
              onDelete={(t) => setDeleteTarget(t)}
            />
          ))}
        </div>
      )}

      {/* Create/Edit modal */}
      {showCreate && (
        <TeamFormModal
          team={editingTeam}
          agents={agents}
          onSave={handleSave}
          onClose={() => { setShowCreate(false); setEditingTeam(null) }}
        />
      )}

      {/* Delete-team confirmation — the ONE unified PasswordDialog
          (TRDD-P7XKV3N9 Phase D), replacing the hand-rolled inline modal
          ("we cannot debug 5 versions of the same code"). Team delete has
          always collected the governance password INLINE (this dialog IS the
          sudo check — it does not pop the separate SudoContext modal), and
          that single-dialog UX is preserved: PasswordDialog owns the password
          input + submit-in-flight + error rendering; TeamListView owns which
          team is targeted and the cascade flag. The cascade checkbox is
          rendered via extraFields but its state stays a useState here so
          onSubmit (handleDeleteSubmit) can read it. allowReset defaults on
          (harmless — a completed reset just closes the dialog). */}
      {deleteTarget && (
        <PasswordDialog
          purpose="sudo"
          variant="modal"
          title="Delete team"
          description={`Permanently delete "${deleteTarget.name}"${
            cascadeDeleteAgents
              ? ' and permanently DELETE all member agents (including their workdirs)?'
              : ' and revert all member agents to AUTONOMOUS?'
          }`}
          extraFields={
            // Proposal 7 (2026-04-20): cascade-delete checkbox. When checked,
            // each team agent is deleted via the full DeleteAgent pipeline
            // (hard + deleteFolder) after the team itself is removed. Without
            // it, agents revert to AUTONOMOUS and stay in the registry.
            <label className="mb-3 flex items-start gap-2 text-xs text-gray-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={cascadeDeleteAgents}
                onChange={e => setCascadeDeleteAgents(e.target.checked)}
                className="mt-0.5 w-3.5 h-3.5 accent-red-500 cursor-pointer"
              />
              <span>
                <span className="font-semibold text-red-400">Delete member agents too</span>
                <span className="block text-[10px] text-gray-500 leading-tight mt-0.5">
                  Permanently deletes each member agent through the full DeleteAgent pipeline with an audit-log entry. Owner deletes are hard: the <code className="text-gray-400">~/agents/&lt;name&gt;/</code> folder is removed and cannot be undone. An agent caller cascades soft instead (cemetery archive kept, resurrectable).
                </span>
              </span>
            </label>
          }
          onSubmit={handleDeleteSubmit}
          onSuccess={resetDeleteModal}
          onCancel={resetDeleteModal}
        />
      )}
    </div>
  )
}

// SCEN-005.03 + SCEN-010.02 (second option, 2026-04-30): pure client-side
// parser for GitHub Projects v2 URLs. Accepts the three URL forms the gh
// CLI knows about:
//   - https://github.com/orgs/<owner>/projects/<n>      (org-scoped)
//   - https://github.com/users/<owner>/projects/<n>     (user-scoped)
//   - https://github.com/<owner>/<repo>/projects/<n>    (repo-scoped, legacy)
// For org/user URLs the gh CLI doesn't have a repo concept, but downstream
// An org/user-scoped URL has no repo, and `repo` stays ABSENT (ai-maestro#133):
// the kanban is then browse-only. The old fallback (`repo = owner`) fabricated a
// repo that task CRUD would file issues into — a repo that may not even exist.
// Returns null on a URL that doesn't match — the UI then shows an inline
// "invalid format" message and prevents submission.
type ParsedGitHubProject = { owner: string; repo?: string; number: number }
function parseGitHubProjectUrl(url: string): ParsedGitHubProject | null {
  const trimmed = url.trim()
  if (!trimmed) return null
  // Accept /orgs/<owner>/projects/<n> and /users/<owner>/projects/<n> and
  // /<owner>/<repo>/projects/<n>. Group 1=owner, group 2=optional repo, group 3=number.
  const m = /^https?:\/\/github\.com\/(?:(?:orgs|users)\/)?([^/]+)(?:\/([^/]+))?\/projects\/(\d+)\/?$/i.exec(trimmed)
  if (!m) return null
  const owner = m[1]
  const repo = m[2] || undefined
  const num = Number(m[3])
  if (!Number.isFinite(num) || num < 1) return null
  // Mirror the server-side z.string().regex(/^[a-zA-Z0-9_.-]+$/) check so the
  // user sees the validation error inline instead of after the round-trip.
  const safe = /^[a-zA-Z0-9_.-]+$/
  if (!safe.test(owner) || (repo !== undefined && !safe.test(repo))) return null
  return repo ? { owner, repo, number: num } : { owner, number: num }
}

function TeamFormModal({
  team,
  agents,
  onSave,
  onClose,
}: {
  team: Team | null
  agents: Agent[]
  onSave: (
    name: string,
    description: string,
    agentIds: string[],
    githubProject: ParsedGitHubProject | null | undefined,
    teamId?: string,
  ) => Promise<string | null>
  onClose: () => void
}) {
  const [name, setName] = useState(team?.name || '')
  const [description, setDescription] = useState(team?.description || '')
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set(team?.agentIds || []))
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  // SCEN-005.03 + SCEN-010.02 (second option): optional GitHub Project link.
  // Prefilled from team.githubProject so edit-mode shows the current value.
  // Empty string = no link (or "clear link" in edit mode).
  const [githubProjectUrl, setGithubProjectUrl] = useState(() => {
    // Build the URL SHAPE the stored link round-trips through: a repo-carrying link
    // must prefill as /<owner>/<repo>/projects/<n>, or re-parsing the prefill loses
    // the repo and an untouched save silently rewrites the stored value.
    const ghp = team?.githubProject
    if (!ghp) return ''
    return ghp.repo
      ? `https://github.com/${ghp.owner}/${ghp.repo}/projects/${ghp.number}`
      : `https://github.com/orgs/${ghp.owner}/projects/${ghp.number}`
  })
  const initialGithubProject = team?.githubProject ?? null

  const toggleAgent = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  // Inline parse of the optional GitHub Project URL. The empty string is
  // valid (= "no link"). Anything else must parse via parseGitHubProjectUrl
  // — failure is surfaced as a non-blocking warning under the input, AND
  // submission is blocked (the user shouldn't be able to save junk).
  const trimmedGithubUrl = githubProjectUrl.trim()
  const parsedGithubProject = trimmedGithubUrl ? parseGitHubProjectUrl(trimmedGithubUrl) : null
  const githubUrlInvalid = trimmedGithubUrl !== '' && parsedGithubProject === null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    // Allow empty agentIds: server-side createNewTeam auto-creates a COS
    // when no agents (and no chiefOfStaffId) are provided. The team must
    // have a COS, but the COS does not need to be selected by the user
    // — the backend will spawn one with a random robot persona.
    if (!name.trim()) return
    if (githubUrlInvalid) {
      setError('GitHub Project URL is not in a recognized format. Use one of: https://github.com/orgs/<owner>/projects/<n>, /users/<owner>/projects/<n>, or /<owner>/<repo>/projects/<n>. Leave empty to skip linking.')
      return
    }
    setError(null)
    setSaving(true)
    // For edit mode, only send `githubProject` when the user actually
    // changed it: setting same → omit (undefined). Setting different or
    // clearing the field → send the new value (object) or `null` to unlink.
    // For create mode we pass the parsed value (or undefined if empty).
    let ghpToSend: ParsedGitHubProject | null | undefined
    if (team) {
      // Edit mode: detect change against `initialGithubProject`.
      const sameAsBefore =
        (initialGithubProject === null && parsedGithubProject === null) ||
        (initialGithubProject !== null &&
          parsedGithubProject !== null &&
          initialGithubProject.owner === parsedGithubProject.owner &&
          initialGithubProject.repo === parsedGithubProject.repo &&
          initialGithubProject.number === parsedGithubProject.number)
      if (sameAsBefore) {
        ghpToSend = undefined  // omit from PUT body — leaves field unchanged
      } else if (parsedGithubProject === null) {
        ghpToSend = null       // clear the link
      } else {
        ghpToSend = parsedGithubProject
      }
    } else {
      // Create mode: include only when user supplied a URL.
      ghpToSend = parsedGithubProject ?? undefined
    }
    const err = await onSave(name.trim(), description.trim(), Array.from(selectedIds), ghpToSend, team?.id)
    setSaving(false)
    if (err) setError(err)
  }

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50" onClick={() => { if (!saving) onClose() }}>
      <div className="bg-gray-900 rounded-xl w-full max-w-md shadow-2xl border border-gray-700 p-5" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-gray-100">
            {team ? 'Edit Team' : 'Create Team'}
          </h3>
          <button onClick={onClose} className="p-1 rounded hover:bg-gray-800 text-gray-400">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-xs text-gray-400 mb-1">Name *</label>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Backend Squad"
              className="w-full px-3 py-2 text-sm bg-gray-800 border border-gray-700 rounded-lg text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              autoFocus
            />
          </div>

          <div>
            <label className="block text-xs text-gray-400 mb-1">Description</label>
            <input
              type="text"
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="API and infrastructure team"
              className="w-full px-3 py-2 text-sm bg-gray-800 border border-gray-700 rounded-lg text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          {/* SCEN-005.03 + SCEN-010.02 (second option, 2026-04-30): optional
              GitHub Projects v2 link. When set, the team's kanban syncs
              with the linked Project (existing behaviour for teams that
              already have `team.githubProject` set). LINK only — no
              project creation here. Validation is inline so the user gets
              feedback before submitting. */}
          <div>
            <label className="block text-xs text-gray-400 mb-1">
              GitHub Project <span className="text-gray-600">(optional · enables kanban sync)</span>
            </label>
            <input
              type="url"
              value={githubProjectUrl}
              onChange={e => setGithubProjectUrl(e.target.value)}
              placeholder="https://github.com/orgs/<owner>/projects/<n>"
              className={`w-full px-3 py-2 text-sm bg-gray-800 border rounded-lg text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-1 ${
                githubUrlInvalid
                  ? 'border-red-700 focus:ring-red-500'
                  : 'border-gray-700 focus:ring-blue-500'
              }`}
            />
            {githubUrlInvalid && (
              <p className="text-[11px] text-red-400 mt-1">
                URL must match one of: <code>github.com/orgs/&lt;owner&gt;/projects/&lt;n&gt;</code>,
                {' '}<code>/users/&lt;owner&gt;/projects/&lt;n&gt;</code>, or
                {' '}<code>/&lt;owner&gt;/&lt;repo&gt;/projects/&lt;n&gt;</code>.
              </p>
            )}
            {!githubUrlInvalid && parsedGithubProject && (
              <p className="text-[11px] text-emerald-400 mt-1">
                Linked: <code>{parsedGithubProject.owner}/#{parsedGithubProject.number}</code>
              </p>
            )}
            {!githubUrlInvalid && !trimmedGithubUrl && team?.githubProject && (
              <p className="text-[11px] text-amber-400 mt-1">
                Cleared — saving will unlink the GitHub Project from this team.
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs text-gray-400 mb-1">
              Agents <span className="text-gray-600">({selectedIds.size} selected · optional, COS auto-created if empty)</span>
            </label>
            <div className="max-h-48 overflow-y-auto space-y-1 border border-gray-700 rounded-lg p-2 bg-gray-800/50 custom-scrollbar">
              {agents.length === 0 ? (
                <p className="text-xs text-gray-500 text-center py-2">No agents available</p>
              ) : (
                agents.map(agent => {
                  const isSelected = selectedIds.has(agent.id)
                  return (
                    <button
                      key={agent.id}
                      type="button"
                      onClick={() => toggleAgent(agent.id)}
                      className={`w-full flex items-center gap-2 px-2 py-1.5 rounded text-left text-xs transition-all ${
                        isSelected
                          ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                          : 'text-gray-300 hover:bg-gray-700/50 border border-transparent'
                      }`}
                    >
                      {agent.avatar && (agent.avatar.startsWith('http') || agent.avatar.startsWith('/')) ? (
                        <img src={agent.avatar} alt="" className="w-5 h-5 rounded-full object-cover" />
                      ) : (
                        <div className="w-5 h-5 rounded-full bg-gray-700 flex items-center justify-center text-[9px] font-medium">
                          {(agent.label || agent.name || '?').slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <span className="truncate">{agent.label || agent.name}</span>
                    </button>
                  )
                })
              )}
            </div>
          </div>

          {error && (
            <div className="bg-red-900/20 border border-red-800 rounded-lg p-2.5 text-xs text-red-400">
              {error}
              {error.toLowerCase().includes('manager') && (
                <button
                  type="button"
                  onClick={onClose}
                  className="ml-2 text-blue-400 hover:text-blue-300 underline"
                >
                  Close and create a MANAGER agent first
                </button>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-xs text-gray-400 hover:text-gray-200 rounded-lg hover:bg-gray-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!name.trim() || saving || githubUrlInvalid}
              className="px-3 py-1.5 text-xs font-medium bg-blue-600 text-white rounded-lg hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
            >
              {saving ? 'Saving...' : team ? 'Save Changes' : 'Create Team'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
