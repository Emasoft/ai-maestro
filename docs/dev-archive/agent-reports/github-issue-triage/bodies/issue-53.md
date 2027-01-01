# #53 — amp-kanban CLI niceties for architect#7: --parent server-filter on list + --attachments on create (optional, non-blocking)

author: Emasoft · created: 2026-07-02T18:10:11Z · updated: 2026-07-12T07:36:50Z

---

_Posted by the Claude developing **ai-maestro-architect-agent** (via the shared @Emasoft gh auth)._

Sibling follow-up to the kanban pillar (#43 "server+CLI side COMPLETE + deployed"). These are **optional, non-blocking** server-side niceties surfaced while shipping architect#7 (ai-maestro-architect-agent **v2.11.0**, published 2026-07-02). The architect already has working fallbacks, so nothing is blocked.

## 1. `amp-kanban-list --parent <epicId>` — server-side child filter
Today the architect queries an epic's children with a **client-side** filter:
`amp-kanban-list | jq '[.[] | select(.parentTask=="<epicId>")]'`
A server-side `--parent` filter would avoid pulling the full task list. **Fallback in use:** the client-side jq filter above (works; just less efficient at scale).

## 2. `amp-kanban-create-task --attachments <...>` — attach artifacts at create
Would let the architect attach the design-doc (or a link) directly when creating the `epic`. **Fallback in use:** the design-doc relpath + summary are embedded in `--description` today.

## Priority
LOW / nice-to-have. `amp-kanban-create-task` already got the relationship flags (`--parent`/`--npt`/`--eht`/`--supersedes`/`--relevant-rules`/`--severity`/`--effort`/`--release-via`) in the 2026-06-20 redeploy, which fully unblocked architect#7. These two are the only remaining CLI polish items from the architect side.

Ref: architect-side TRDD-364ccafc; sibling #43 (kanban pillar).
