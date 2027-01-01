# ama-unblock SKILL.md content verification

Source: Emasoft/ai-maestro-plugin, skills/ama-unblock/SKILL.md, fetched via `gh api`.
Line count: 229 (frontmatter lines 1-9, body 10-229).

## Q1 — Does it document a cross-agent unblock procedure?

VERDICT: YES

Evidence, verbatim, with line numbers from the fetched file:

- Line 4 (frontmatter description): "This is the ONLY case where a MANAGER/COS may act on another agent's session."
- Line 54-58:
  "> **The single carve-out is R42.8**: a MANAGER or CHIEF-OF-STAFF may UNBLOCK
  > an agent stalled on a permission/question prompt. Unblocking answers a
  > prompt the agent itself raised; it confers **no power to direct** that
  > agent. Everything else — tasking, corrections, coordination — is AMP per
  > the R6 communication graph."
- Line 60: "The workflow: **DETECT → DIAGNOSE → READ → DECIDE → ANSWER → VERIFY → NOTIFY**, entirely through the frozen `aimaestro-session.sh`."
- Lines 120-149 ("## The workflow") give the concrete bash-command steps:
  - Line 124: `aimaestro-session.sh block-state <agent> | jq .`
  - Line 127: `aimaestro-session.sh read-prompt <agent>          # the hook record (may be null for ask_user)`
  - Lines 135-136: `aimaestro-session.sh answer <agent> --option <key>` / `aimaestro-session.sh answer <agent> --text "<answer>"`
  - Line 139: `aimaestro-session.sh block-state <agent> | jq '{blocked, reason}'` (verify step)
  - Lines 147-148: `amp-send.sh <agent> "unblocked by <your-id>" "Your pending <reason> prompt was answered by <your-id> with: <answer>. Reason: <one line>."` (notify step)
- Line 191: "Cross-agent, MANAGER/COS-only, **blocked-sessions-only** — the R42.8 carve-out, nothing more."

This is a concrete, cross-agent procedure (one agent, MANAGER or COS, diagnosing and answering a DIFFERENT agent's stalled prompt) — not a self-unblock flow. Self-unblocking is explicitly named as a separate skill (line 223: "`Skill(skill: "ama-session")` — the SELF half of the same CLI surface.").

## Q2 — Does it state which governance titles may unblock which targets?

VERDICT: YES

Evidence, verbatim, with line numbers:

- Lines 81-82:
  "- **(c) Title-scoped** — MANAGER: any agent on the host **except an ASSISTANT**.
    COS: **its own team only**, same exclusion. Every other title: none."

This is an explicit title-to-target mapping:
- MANAGER → any agent on the host, except ASSISTANT-titled agents
- CHIEF-OF-STAFF (COS) → agents within its own team only, excluding ASSISTANT
- every other governance title → no unblock authority ("none")

No gap to report — the mapping names both the permitted titles AND the scope of targets each may act on (not merely "which titles may act" without saying against whom).

Supporting/reinforcing lines (not the primary mapping, but consistent with it):
- Line 4 (frontmatter): "MANAGER/CHIEF-OF-STAFF workflow (governance R42.8) for a stuck agent session"
- Line 191: "Cross-agent, MANAGER/COS-only, **blocked-sessions-only**"
