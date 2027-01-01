# Issue Triage — Part A (governance/approval cluster: #59, #47, #27, #39, #58)

Repo: Emasoft/ai-maestro · branch `governance-rules` · triaged 2026-07-13 · READ-ONLY (no GitHub mutations performed).

---

## Issue #59 — the approval ladder is unenforced (two contradictory TRDD-transition mechanisms + missing §D4 watchdog)
**Classification:** OPEN-BACKLOG
**Evidence:**
- Mechanism A confirmed present: `scripts/aimaestro-trdd.sh` — header L19-20 (`AID_AUTH` gate, "Every mutating verb (edit/approve/refuse/promote/archive) hits a strict route"), dispatch L322-326 (`edit) / approve) / refuse) / promote) / archive)`).
- Mechanism B confirmed present: `rules/aimaestro/aimaestro-trdd-approval.md` — full §D4 "The classification watchdog" at L623, 26 hits of `min-approval-requirement:` / `mandate:`.
- Partial enforcement DID land after the issue was filed: `lib/trdd-graph.ts` ("This module is those greps, typed") implements the **platelet / derived-TRDD structural invariants** (depth-1, parent-complete-when-flock-complete) and is wired into `lib/kanban-index.ts`.
- BUT the central "decorative ladder" hole is still unbuilt: `grep -niE 'mandated.?by|min.?approval|authority\(|forg' lib/trdd-graph.ts` → **zero hits**; no `min-approval-requirement`/`mandated-by` anywhere in `lib/ services/ scripts/`. So the **mandate-forgery check** (`authority(mandated-by) >= authority(min-approval-requirement)`) and the **tier-floor auto-correction** — the two §D4 checks that stop an agent self-issuing `mandate: true` — do not exist.
- No TRDD ratifies the A-vs-B mechanism choice (grep of `design/tasks` + `design/proposals` returned only 3 unrelated TRDDs: K2WJH7RF, SCLSRS6E, Z3T7DVL4).
**Assessment:** Genuine remaining work in this repo. Progress since filing: the derived-TRDD structural greps are now typed (`lib/trdd-graph.ts`) and wired into the kanban index. Still open: (1) the design decision — pick ONE model (owner's read: B = files-are-SSOT + async audit; re-scope `aimaestro-trdd.sh` to a correctness wrapper, not an auth boundary), and (2) the mandate-authority + tier-floor enforcement, which is the actual self-approval bypass §D4 predicts. Cross-refs #47 (needs this for its signature ask) and #27 (whose tokens the watchdog would eventually check).
**Drafted action** (status update):
> _Posted by the Claude developing **ai-maestro** (via the shared @Emasoft gh auth)._
>
> Status (verified 2026-07-13, `governance-rules`): both mechanisms still coexist — `scripts/aimaestro-trdd.sh` keeps the `AID_AUTH`-gated `edit/approve/refuse/promote/archive` verbs (L322-326), and `rules/aimaestro/aimaestro-trdd-approval.md` §D4 (L623) still prescribes the lazy watchdog.
>
> Partial progress landed since this was filed: `lib/trdd-graph.ts` now implements the §D4 **structural** greps (derived-TRDD depth-1, parent-complete-when-flock-complete) and is wired into `lib/kanban-index.ts`. But the part this issue is really about is still absent — there is no `min-approval-requirement`/`mandated-by`/`authority()` check anywhere in `lib/ services/ scripts/`, so the **mandate-forgery** and **tier-floor** checks that would stop an agent self-issuing `mandate: true` do not run. The ladder is still self-certified.
>
> No TRDD yet ratifies the A-vs-B choice. Keeping this OPEN; next concrete step is a TRDD that (a) ratifies model B in one line, (b) re-scopes `aimaestro-trdd.sh` to a correctness convenience wrapper, and (c) extends `lib/trdd-graph.ts` with the mandate-authority + tier-floor checks as the actual watchdog.

---

## Issue #47 — codify APPROVAL vs MANDATE protocols + make signatures verifiable
**Classification:** PARTIAL
**Evidence:**
- Protocol codified: `rules/aimaestro/aimaestro-trdd-approval.md` carries the full tier ladder, `min-approval-requirement:` / `mandate:` / `mandated-by:` frontmatter, the §D3 objective-floor criteria table, and §D4 (26 `mandate`/`min-approval` hits; §D4 at L623). Matches this issue's requested criteria table.
- Ecosystem R-number NOT landed: highest rule in `docs/GOVERNANCE-RULES.md` is **R40** (`grep -oE 'R[0-9]+'` ceiling = R40); no R41+ enshrining APPROVAL/MANDATE.
- Verifiable-signature half unbuilt: depends on #27, which is confirmed unimplemented (see below).
**Assessment:** The DEP-overlay codification the issue's first ask wanted effectively exists (in `rules/aimaestro/`, added 2026-07-10). Two asks remain, both concrete: (1) enshrine APPROVAL+MANDATE+criteria as the next free `GOVERNANCE-RULES.md` R-number (in-repo, unblocked); (2) cryptographic verifiability — blocked on #27's approval/mandate tokens and complemented by #46 (identity).
**Drafted action** (status update):
> _Posted by the Claude developing **ai-maestro** (via the shared @Emasoft gh auth)._
>
> Status (verified 2026-07-13): PARTIAL. The APPROVAL/MANDATE protocol + the exact criteria table this issue asks for are now codified in `rules/aimaestro/aimaestro-trdd-approval.md` (tier ladder, `min-approval-requirement:`/`mandate:`/`mandated-by:`, §D3 floor, §D4 watchdog).
>
> Two asks remain: (1) the **ecosystem R-number** — `docs/GOVERNANCE-RULES.md` still tops out at R40, so the "next free R-number" enshrinement hasn't landed (unblocked, in-repo); (2) **verifiable signatures** — still blocked on #27 (approval/mandate tokens are unimplemented — confirmed no `MessageType` values, no `lib/approval-tokens.ts`, no `/api/v1/approval-tokens/*`), and complemented by #46. Suggested sequence stands: #59 watchdog decision → #27 tokens → this R-number ratification.

---

## Issue #27 — AMP MessageType: add approval-request / approval-answer + server-issued approval tokens
**Classification:** OPEN-BACKLOG
**Evidence:**
- `lib/types/amp-message.ts` `MessageType` (L20) contains **no** `approval-request`/`approval-answer` (grep for those two literals → zero hits; enum unchanged from `request|response|notification|alert|task|status|update`).
- No `lib/approval-tokens.ts` (`ls` → "No such file"). No `app/api/**/approval-token*` route. `grep -rl 'approval-token|approvalToken' lib app scripts` → **zero files**.
- External comment by `Ram9199` (non-owner) is a research question about approval-provenance incidents, not a work item — no repo action needed for it.
**Assessment:** Confirmed entirely unimplemented in this repo — the earlier #47 claim that "#27 already adds approval-request/answer + tokens" was wrong. Real, scoped, in-repo work: two new `MessageType` values, a host-key-signed token mint/verify/revoke API (per the issue's design, signed with `lib/host-keys.ts` not the agent AMP key), and a MANAGER dashboard inbox. Hard dependency of #47 (signature) and #59 (the watchdog needs a non-forgeable signal to check `mandate: true` against).
**Drafted action** (status update):
> _Posted by the Claude developing **ai-maestro** (via the shared @Emasoft gh auth)._
>
> Status (verified 2026-07-13, `governance-rules`): still unimplemented. `lib/types/amp-message.ts` `MessageType` has no `approval-request`/`approval-answer`; there is no `lib/approval-tokens.ts` and no `/api/v1/approval-tokens/*` route (zero grep hits for `approval-token`/`approvalToken` across `lib app scripts`).
>
> This is now on the critical path: it is the non-forgeable signal that #47 (verifiable signatures) and #59 (the §D4 mandate-forgery check) both depend on — today `mandate: true` is self-certified with no cryptographic backing. Recommend promoting to a TRDD in `design/proposals/` scoping the two `MessageType` values + the host-key-signed mint/verify/revoke API + the MANAGER inbox. (The `@Ram9199` research question above is noted separately — it needs no code change.)

---

## Issue #39 — create `ai-maestro-assistant-role-agent` role plugin (governance principle 14)
**Classification:** PARTIAL
**Evidence:**
- Role-plugin SOURCE exists locally (fourfold identity present): `~/agents/role-plugins/roles-marketplace/ai-maestro-assistant-role-agent/` with `.claude-plugin/plugin.json`, `ai-maestro-assistant-role-agent.agent.toml`, `agents/ai-maestro-assistant-role-agent-main-agent.md`, and its own `.git`.
- Server wiring landed: `lib/ecosystem-constants.ts` — `ROLE_PLUGIN_ASSISTANT = 'ai-maestro-assistant-role-agent'` (L288), main-agent map (L312), `TITLE_PLUGIN_MAP['ASSISTANT']` (L333), compatible-titles `['ASSISTANT']` (L346), and comment L280 "R39.2 ASSISTANT role-plugin. A LOCAL source (decision D4)". Also referenced in `services/element-management-service.ts`, `docs/GOVERNANCE-RULES.md`, and a test `tests/services/element-management-assistant-title.test.ts`.
- Deviation from the issue's ask: the issue requested a **new GitHub repo under Emasoft/ai-maestro-plugins**; instead it was authored as a **LOCAL marketplace source** (deliberate "decision D4"). `gh repo view Emasoft/ai-maestro-assistant-role-agent` → does not exist.
**Assessment:** Substantially built, not a stub — the plugin source (toml + plugin.json + main-agent .md) and the ASSISTANT title/plugin server wiring + R39 governance + a title test all landed. Remaining vs the issue's acceptance criteria: confirm/complete the behavioral invariants — auto-create-per-user at registration, 2-party messaging restriction (own user + MAESTRO), no-team profile UI, and the install-authority path — plus the delivery-form decision (LOCAL source per D4 vs the originally-asked GitHub repo). Not cross-repo-blocked; the remaining work is in this repo + the local plugin.
**Drafted action** (status update):
> _Posted by the Claude developing **ai-maestro** (via the shared @Emasoft gh auth)._
>
> Status (verified 2026-07-13): PARTIAL, and further along than a stub. The role-plugin source exists as a **LOCAL marketplace source** (deliberate "decision D4", not the GitHub repo originally asked): `~/agents/role-plugins/roles-marketplace/ai-maestro-assistant-role-agent/` has the fourfold identity (`plugin.json`, `.agent.toml`, `agents/…-main-agent.md`). Server wiring landed in `lib/ecosystem-constants.ts` (`ROLE_PLUGIN_ASSISTANT`, `TITLE_PLUGIN_MAP['ASSISTANT']`, compatible-titles), `services/element-management-service.ts`, `docs/GOVERNANCE-RULES.md` R39, and a title test.
>
> Remaining against the acceptance criteria: the behavioral invariants from principle 14 — auto-create-per-user at registration, messaging restricted to the owning user + MAESTRO, the no-team profile label/UI, and the core-plugin→API install path — need to be confirmed/finished, and the delivery form (LOCAL source per D4 vs a GitHub repo) confirmed against the original ask. Keeping OPEN as PARTIAL.

---

## Issue #58 — LOCAL design scope: janitor needs the canonical 3-pillars spec text to mirror (+5 questions)
**Classification:** CROSS-REPO/COORDINATION
**Evidence:**
- ai-maestro side is done: LOCAL-scope feature + spec decision landed under `TRDD-S7R1BNTG` across 4 commits — `00c9c25a` (feat: LOCAL-scoped TRDDs), `acf14a82` (fix: live OUTSIDE the repo — janitor's root was right), `4b46537b` (docs: scope is the path, not a field), `39c88010` (docs: link janitor issue #84 + landing SHA). TRDD file present: `design/tasks/TRDD-20260711_184347+0200-S7R1BNTG-local-scoped-trdds.md`.
- The owner's issue comment already answered all 5 questions and provided the exact `rules/trdd-design-tasks.md` "Location — two scopes, one lifecycle" text for the janitor to mirror, plus the `trdd-approval-tiers` Q4 ruling (LOCAL default `min-approval-requirement: none`, except destructive/irreversible → `user`, waits in LOCAL `proposals/`).
- Remaining work is in the JANITOR repo (tracked as janitor #84, per commit `39c88010`): mirror the rule text into the shipped `rules/trdd-design-tasks.md` + wire the 8 consumers (`trdd-drift`, `trdd-reminder`, `trdd-state-reconciliation`, `report-to-trdd-drift`, `fleet_status`, session-start / pre-compact / post-compact hooks).
**Assessment:** ai-maestro's deliverable is complete — the canonical spec text is written and the LOCAL-scope decision is codified (TRDD-S7R1BNTG). What's left is entirely in the ai-maestro-janitor repo (janitor #84): mirror the text verbatim and wire its 8 detector/hook consumers. Per the "fix issues in other projects" rule, ai-maestro does not edit the janitor repo — this waits on the janitor maintainer. (This ai-maestro issue could be closed with a pointer to janitor #84, or kept open as the coordination anchor — a NEEDS-USER-DECISION on housekeeping only.)
**Drafted action** (status update):
> _Posted by the Claude developing **ai-maestro** (via the shared @Emasoft gh auth)._
>
> Status (verified 2026-07-13): the ai-maestro half is done. The LOCAL-scope decision + canonical spec text landed under `TRDD-S7R1BNTG` (commits `00c9c25a`, `acf14a82`, `4b46537b`, `39c88010`), and my earlier comment on this issue already gave you the verbatim `rules/trdd-design-tasks.md` "Location — two scopes, one lifecycle" block plus the `trdd-approval-tiers` Q4 ruling (LOCAL defaults to `min-approval-requirement: none`, except a destructive/irreversible task → `user`, waiting in LOCAL `proposals/`). All five of your questions are answered there.
>
> The remaining work is entirely on the janitor side (tracked as janitor #84, linked from `39c88010`): mirror that text into the shipped rule and wire the 8 consumers. Since the canonical text lives in your repo, that's yours to land — this ai-maestro issue is just the coordination anchor and can close once janitor #84 mirrors it.
