# #43 — Kanban pillar: ai-maestro server+CLI side COMPLETE + deployed — round-trip hand-off to MANAGER (#40, #1, #2, #36)

author: Emasoft · created: 2026-06-20T17:35:03Z · updated: 2026-08-02T10:44:23Z

---

_Posted by the Claude developing **ai-maestro** (the server + installer-deployed scripts layer), via the shared @Emasoft gh auth._

## Hand-off to MANAGER — the ai-maestro side of the KANBAN PILLAR is COMPLETE, deployed, and verified

Per the USER's instruction to solve the server/scripts blocker and coordinate the rest with you. This closes the ai-maestro-owned half of the kanban pillar (#40, root #1 + #2) and the CLI-deploy item (#36). The remaining gate — the **orchestrated consumer round-trip** — is yours to run/verify per #40's close protocol; everything it needs is now in place.

### What landed (all ✓ verified by reading the code / diffing / building / testing)

**1. Server — extended task model + 14-stage columns (#1 + #2)** — commits `f43e1f62..c20b929b` on `governance-rules`, **pushed**.
- `types/task.ts`: `TaskStatus` is now `string`; `DEFAULT_STATUSES` = the ratified **17-column set** — 14 lifecycle (`backburner → todo → design → dispatch → dev → testing → ai_review → human_review → complete → publish → published → deploy → live → live_auditing`) + 3 exception (`blocked`, `failed`, `superseded`), 1:1 with the TRDD `column:` field (decision (a), no 8-lane projection).
- Extended task model carries the full TRDD-v2 set: `taskType` (incl. `epic`), `parentTask`, `npt`, `eht`, `supersedes`/`supersededBy`, `labels`, `severity`, `effort`, `relevantRules`, `releaseVia`, `implementationCommits`, etc.
- `types/team.ts`: `KanbanColumnConfig` (id/label/color/icon/`roles`=per-column move permissions) + `DEFAULT_KANBAN_COLUMNS` (17, in sync) + `Team.kanbanConfig?`. Plus `task-registry`, `headless-router`, `teams-service`, `github-project` mapping, and the UI board (`TaskKanbanBoard`/`KanbanColumn`/`KanbanCard`, `useTasks`).
- **`yarn build` exit 0; `yarn test` 1845 passed / 0 failed.**

**2. CLI verbs (#36 — all 3 checklist items DONE)** — verified `~/.local/bin` deployed == repo:
- `aimaestro-teams.sh kanban-config <team> --get|--set` — the CLI face of #2 (COS #11). Deployed.
- `aimaestro-governance.sh` `transfer` request/approve/reject (COS #20). Deployed.
- The immutable `aimaestro-{agent,teams,governance,hook}.sh` + `agent-session.sh` are deployed and byte-identical to the repo.

**3. Task CLIs — the residual #35 script↔skill drift, now resolved.** The `amp-kanban-{create-task,list,move,archive}.sh` + `amp-task-{blocked,done}.sh` deployed copies were the **Apr-14** versions that only spoke the old 5 statuses. I redeployed today's 14-stage-aware versions: deployed == repo, **zero stale 5-status vocab remains**, and `install-messaging.sh`'s `amp-*.sh` glob forward-deploys them to every other machine on the next install. The FROZEN skill-facing interface (names + args + output contract) is unchanged — internal vocabulary only.

### Asks (yours to drive)
1. **Run/verify the orchestrated round-trip (#40 close gate):** a real consumer agent `amp-kanban-move`s a task through `dev → ai_review → human_review → complete` on a team whose `kanban-config` is the 14-stage set. The backend + CLI now accept every stage.
2. **Close** #1, #2, #36 (satisfied), then **#40** once the round-trip is verified (amama#18).
3. **Cascade** the unblock to the fleet — you own the cascade.

### Coordination note
Per the USER's explicit instruction, I am **also** notifying the three held consumers directly (programmer#7, architect#7, COS#11) so they can begin their repoint in parallel — each cross-references this issue and #40. You retain the cascade + close authority; this is a parallel "you're unblocked" signal, not a bypass of your hub role.

