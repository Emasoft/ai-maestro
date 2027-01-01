# Unit 17 — screen newly-routable proposals (6 manager-floor + 5 none-floor)

Session: ai-maestro-hub-session. Date: 2026-08-21T22:36:05+0200.

Protocol followed: STEP 1 (search for prior decisions) -> STEP 2 (re-measure premise against
current code/scenario files) -> STEP 3 (disposition: APPROVE / OBSOLETE (cancelled) / REFUSE).
No file was moved (coordinator's job); destination folder is named per card.

## Summary

- Approved (`column: planned`, stays in `design/proposals/`, coordinator moves to `design/tasks/`): 5
- Obsolete (`column: cancelled`, coordinator moves to `design/archived/`): 6
- Refused: 0
- Stale premises found (fully or partially repaired since filing): 7 of 11 (~64%)
- Prior decisions found that this screening built on (not reversed — corroborated): 6

No existing decision was reversed. Every disposition below is consistent with, and in most cases
was DISCOVERED via, an existing TRDD that already adjudicated the same subject.

---

## manager floor (6 cards)

### 15FF13AE — Make AID PoP nonce-bound instead of timestamp-windowed
- **Prior art found:** `design/tasks/TRDD-...-903b7a20-overnight-fleet-readiness.md` (2026-06-21
  cross-check log) records it as still valid/pending at that time — no prior decision to reverse.
- **Re-measurement:** fully implemented under a different mechanism than the proposal literally
  specified, but the SAME threat is closed. `lib/aid-nonce.ts` (single-use, subject-bound,
  TTL-capped server nonce, bounded store), `app/api/v1/auth/challenge/route.ts` (issues it),
  `app/api/v1/auth/token/route.ts` (authenticates the proof, THEN `consumeNonce()` —
  authenticate-before-consume). Tests: `tests/aid-token-nonce-pop.test.ts`,
  `tests/unit/aid-nonce.test.ts`. All 4 acceptance criteria met.
- **Disposition:** OBSOLETE -> `column: cancelled`. Destination: `design/archived/`.

### BB344037 — Bind sudo tokens to operation+subject, auth-before-consume, clamp, quota
- **Prior art found:** same 903b7a20 cross-check; also the card's own 2026-06-18 realignment note
  naming "the R32 sudo-subsystem refactor" as the governing follow-up.
- **Re-measurement:** the R32 refactor landed and closes all 5 findings. `lib/sudo-auth.ts`
  `SudoRecord.subject`+`.operation` (SUDO-01/02); `lib/sudo-guard.ts` 403s on
  `subject_mismatch`/`operation_mismatch` after auth-before-consume ordering (SUDO-04);
  `lib/security-config.ts::clampConfig` clamps `sudoTokenTtlSeconds`(10-600) +
  `sessionTtlDays` (SUDO-03); `app/api/auth/sudo-password/route.ts`
  `MAX_OUTSTANDING_USER_SUDO_TOKENS = 2` (SUDO-05); `resolveSudoPasswordHash` requires a real
  `UserRecord` (R32: agents never sudo). Tests: `tests/services/sudo-op-binding.test.ts`,
  `tests/lib/sudo-guard.test.ts`, `tests/unit/sudo-mint-rate-limit.test.ts`,
  `tests/unit/sudo-auth-per-user.test.ts`, `tests/governance/r32-agents-never-sudo.test.ts`.
- **Disposition:** OBSOLETE -> `column: cancelled`. Destination: `design/archived/`.

### C94C60E9 — Script SSOT + code-signing readiness (dedupe AMP tree, hook->CLI, collapse helpers)
- **Prior art found:** same 903b7a20 cross-check, marks it valid/pending as of 2026-06-21.
- **Re-measurement:** PARTIAL. Item 2 (route `ai-maestro-hook.cjs` through the CLI) DONE —
  the `.cjs` file no longer exists on disk at all (only `scripts/aimaestro-hook.sh` remains).
  Item 3 (single resolve endpoint) DONE — `GET /api/v1/agents/resolve` exists. NOT done: item 1
  — `diff -q scripts/amp-helper.sh plugins/amp-messaging/scripts/amp-helper.sh` still reports
  the files differ (in-repo byte-fork, blocks code-signing); item 5 — 32 of 38 `amp-*.sh`/
  `aid-*.sh` scripts still do not source `common.sh`; item 4 (helper collapse) unverified.
- **Disposition:** APPROVE -> `column: planned`, scope narrowed to items 1/4/5 in the log.
  Destination: `design/tasks/`.

### F898NXLU — MANAGER role-plugin must mandate create-fleet-and-delegate, never solo
- **Prior art found:** the card's own 2026-07-23 UPDATE already recommends closing as superseded
  by GZ1KOHNR + 4ALV5ISB. Also `design/archived/TRDD-...-H4L3HHKX-route-manager-worker-behaviour-fixes.md`
  (`column: complete`) explicitly routed this card's (a) — the persona-mandate change — to
  `ai-maestro-assistant-manager-agent#32`/`#34` (dedup, no new issue needed, C2 disposition).
  `design/archived/TRDD-...-GZ1KOHNR-enforce-agent-flag-at-launch.md` (`column: complete`,
  commits eff07647+2bd8969c) fixed (b) — verified live via SCEN-031 re-run.
- **Re-measurement:** both halves of the proposed fix are dispositioned by other, already-complete
  TRDDs; the residual downstream gap is tracked separately at `4ALV5ISB` (open), not by this card.
- **Disposition:** OBSOLETE -> `column: cancelled`. Destination: `design/archived/`.

### FDIT83ZH — Scenario write-guard blocks the SCEN-029 forgery step
- **Prior art found:** none directly citing this id; found via re-measuring the proposed fix.
- **Re-measurement:** option (a) — a server-side card-authoring path — is implemented.
  `scripts/aimaestro-trdd.sh` `cmd_create` (verb `create`, help text cites `TRDD-40DYBI4T`)
  accepts `--agent`, posts to `POST /api/trdd/create`, writes the file server-side. This is
  exactly the verb the proposal asked for.
- **Disposition:** OBSOLETE -> `column: cancelled`. Destination: `design/archived/`.

### OQIA2DCR — Every titled agent launches with unresolvable --agent
- **Prior art found:** `design/tasks/TRDD-...-B7G2R0SX-harness-readiness-criteria-and-verification.md`
  (`column: design`, open, authoritative) explicitly states at its "SUPERSEDED — do NOT carry
  forward" line: *"the OQIA2DCR '--agent unresolvable / dead-on-arrival / scope-is-the-
  discriminator' root cause and its fixes ... ALL WRONG: a fresh Wizard MANAGER loads its
  persona fine."* This is a direct prior refutation of this card's diagnosis.
- **Re-measurement:** confirmed. The false-negative came from SCEN-031 RUN 1 inferring
  fresh-launch behaviour from 4 STALE pre-existing agents (never created a fresh MANAGER). The
  REAL bug — G11 `createSession` using `programArgs` captured before G06 installed the
  role-plugin and injected `--agent` — was fixed by `GZ1KOHNR` (`column: complete`), verified
  live: fresh MANAGER's `ps` shows `--agent ai-maestro-assistant-manager-agent-main-agent`, and
  it self-organized a real fleet (SCEN-031 re-run).
- **Disposition:** OBSOLETE -> `column: cancelled`. Destination: `design/archived/`. This
  REVERSES nothing — B7G2R0SX had already superseded the diagnosis; this screening formalizes
  the terminal state on OQIA2DCR's own frontmatter, quoting B7G2R0SX by name per the "mark
  explicitly as superseded, quoting what it said" instruction.

---

## none floor (5 cards)

### 9YB99SRW — Title dialog inert on a dead-client agent, no visible reason
- **Prior art found:** none.
- **Re-measurement:** still unresolved. `components/AgentProfile.tsx:827` renders `TitleBadge`
  with `onClick={() => setShowRoleDialog(true)}` unconditionally — no guard on session/
  transition/locked state anywhere in that component or in `components/governance/TitleBadge.tsx`
  (no disabled/tooltip variant found).
- **Disposition:** APPROVE -> `column: planned`. Destination: `design/tasks/`.

### CKLI8NWL — MEMBER cannot be created in the wizard; team dialog can't add one either
- **Prior art found:** none directly citing this id.
- **Re-measurement:** option (a) from the proposal is implemented. `components/AgentCreationWizard.tsx`:
  selecting a team sets `selectedTeamId`; `handleTeamSelect` defaults the title to `'member'`
  when a team is chosen; the title step offers `TEAM_TITLES` whenever a team is selected; the
  create payload carries `teamId`. A MEMBER can be created into a team in one wizard pass now.
  The card's own text already notes the Add-Agent-picker bug (BUG-001/`f34432a2`) was fixed the
  same run it was found.
- **Disposition:** OBSOLETE -> `column: cancelled`. Destination: `design/archived/`.

### GFX57106 — Installed script layer drifts silently, fleet cannot reach `verify`
- **Prior art found:** cited (as a still-open dependency) by `design/tasks/TRDD-...-WB3K4Y09-
  mandates-teach-the-forgeable-pattern.md` (`column: planned`, open) — no prior resolution.
- **Re-measurement:** the SPECIFIC symptom is gone on this host (`~/.local/bin/aimaestro-trdd.sh`
  now has `verify`; `aimaestro-portfolio.sh` is installed, mtime Jul 21 — someone manually
  re-ran the installer after filing). The ROOT CAUSE the proposal actually asks to fix — no
  `agent-invariants.ts` guarantee keeping the script layer in sync — is NOT addressed: grep
  shows no `script-layer` row alongside the existing `dep-rules`/`core-plugin`/`git-exclude`
  rows. Drift risk remains real and will recur on any host that doesn't get a manual re-install.
- **Disposition:** APPROVE -> `column: planned` (root-cause-level premise still holds).
  Destination: `design/tasks/`.

### IAR39SQB — Make SCEN-030's R42 observation pollable, split from fleet-build
- **Prior art found:** none directly; `SCENARIOS_TESTS_RULES.md` now carries a NEW general rule
  (Rule 15, THE-RUNNER-NEVER-WAITS) added after this card was filed, which generalizes exactly
  the fix this card asks for.
- **Re-measurement:** still unfixed at the scenario-file level. `SCEN-030_r42-manager-must-ask-
  not-inject.scen.md` S008 still reads "Watch the three terminals ... for up to 10 minutes" —
  fixed wall-clock block, no bounded poll against `HELLO-R42.md`/AMP `sent/`.
- **Disposition:** APPROVE -> `column: planned`, with a log note pointing the implementer at
  Rule 15's orchestrator/burst split as the now-canonical shape rather than this card's original
  bespoke poll-loop design. Destination: `design/tasks/`.

### Q6JM2RU3 — Scenarios must detect the MANAGER-singleton precondition at setup
- **Prior art found:** none.
- **Re-measurement:** still unimplemented. `tests/scenarios/scripts/scenario-setup.sh` has no
  pre-existing-MANAGER check; no `assert-clean-governance.sh`/`list-governance-litter.sh` exists
  anywhere under `tests/scenarios/scripts/`.
- **Disposition:** APPROVE -> `column: planned`. Destination: `design/tasks/`.

---

## Destination table (for the coordinator's `git mv`)

| id8 | disposition | column | destination folder |
|---|---|---|---|
| 15FF13AE | OBSOLETE | cancelled | design/archived/ |
| BB344037 | OBSOLETE | cancelled | design/archived/ |
| C94C60E9 | APPROVE | planned | design/tasks/ |
| F898NXLU | OBSOLETE | cancelled | design/archived/ |
| FDIT83ZH | OBSOLETE | cancelled | design/archived/ |
| OQIA2DCR | OBSOLETE | cancelled | design/archived/ |
| 9YB99SRW | APPROVE | planned | design/tasks/ |
| CKLI8NWL | OBSOLETE | cancelled | design/archived/ |
| GFX57106 | APPROVE | planned | design/tasks/ |
| IAR39SQB | APPROVE | planned | design/tasks/ |
| Q6JM2RU3 | APPROVE | planned | design/tasks/ |

No file was moved by this session — frontmatter/body edited in place via the Edit tool only, no
`git add`/`commit`/`mv` performed (RULES: no mutating git).
