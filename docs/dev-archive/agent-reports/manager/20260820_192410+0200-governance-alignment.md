# Fleet governance alignment — PARTIAL

**Author:** AMAMA **plugin-development** session (workdir
`~/Code/EMASOFT-ASSISTANT-MANAGER/ai-maestro-assistant-manager-agent`).
Not a registered agent workdir — `amp-identity` refuses to resolve here, so this session holds
**no MANAGER AID** and asserted none.
**Mandate received:** hub (`ai-maestro-e7`), 2026-08-20, cross-session relay.
**Scope actually executed:** read-only measurement + first-hand verification. **Zero mutations.**

---

## Executive summary

| # | Item | Verdict |
|---|---|---|
| 1 | D4 watchdog — mandate integrity | ✓ **RUN. 0 forged mandates across 184 cards.** Decisive. |
| 1 | D4 watchdog — objective floor | ⚠ **RUN, RESULT REJECTED.** Predicate too loose; false positives verified first-hand. Not actionable. Card moves **not performed**. |
| 2 | Global rule file states pre-ruling shape | ✗ **CLAIM IS FALSE.** File already carries the corrected shape. No edit needed or made. |
| 2 | Fleet-wide ruleset re-apply | ⊘ **NOT DONE** — live GitHub mutation across repos; outside this session's authority. |
| 3 | Two stale doc claims | ✓ **VERIFIED CORRECT** in the global rule file. Other repos not swept (cross-project rule). |
| 4 | `ai-maestro-plugin#65` | ✓ **OPEN**, filed 2026-08-20T17:11:06Z. Tracked, not closed. |

---

## 1. D4 classification watchdog

Scanned **184 cards** (130 `design/tasks` + 54 `design/proposals`). Script:
`scratchpad/d4_watchdog.py` (read-only; prints, never writes).

Field vocabulary measured, not assumed:

| field | values found |
|---|---|
| `min-approval-requirement:` | none 70 · manager 47 · user 38 · chief-of-staff 2 · orchestrator 1 (158 total) |
| `approval-tier:` (legacy) | 2×22 · 3×1 · 1×1 (25 total) |
| `mandate:` | true 95 · false 26 |
| `mandated-by:` | user 63 · self 32 · manager 2 |
| `release-via:` | none 95 · publish 1 · deploy 1 |

### A. Mandate integrity — **CLEAN (0 violations)**

Predicate: `mandate: true` ⇒ `authority(mandated-by) ≥ authority(min-approval-requirement)`,
ladder `none/self=0 < cos/orch=1 < manager=2 < user=3`. Every `mandate: true` card satisfies it.
**No forged approvals on the board.** This half is fully mechanical and I stand behind it.

### B. Objective floor — **measured, then rejected as unreliable**

The pass flagged 22 cards as under-classified. **I do not report them as findings**, because I
verified two at random and both are regex artifacts:

- `TRDD-…-JT3U4ZVM` flagged Tier-3 "shared credential / owner identity" — the phrase occurs at
  line 92 inside a *prose sentence explaining why impersonation is bad*. The card touches no
  credential.
- `TRDD-…-1ee4a3c1` flagged Tier-2 "persona / governance file" — the match is the **function name
  `createPersona()`**, not a persona file.

The `persona|governance` term alone accounted for 12 of the 22. A predicate that fires on any card
*discussing* governance, rather than *changing* it, manufactures under-classification verdicts —
the exact failure §D3 warns against ("keep the floors narrow and objective"). Acting on it would
have un-authorized ~22 legitimate cards.

**What a sound predicate needs instead of body-prose grep:** frontmatter-only signals
(`release-via: publish|deploy`, `impacts:` containing `public-api`), plus the card's **proposed
diff paths** — `.github/**`, `GOVERNANCE-RULES.md`, `PRRD.md` — not words in its narrative. The
two frontmatter signals alone are objective today and yield a much smaller, trustworthy set.

### C. Cards with **no** declared requirement — 10

7 in `tasks` (backburner 3, design 2, human_review 1, planned 1), 3 in `proposals` (all
`2026-07-07`-dated). These are the honest gap: a card with no `min-approval-requirement:` makes no
claim the watchdog can audit. Listed in full in `scratchpad/d4-out.txt` §C.

---

## 2 & 3. Baseline ruleset shape — **the hub's premise is out of date**

The mandate states `~/.claude/rules/manager-approval-defaults.md` "still states the PRE-ruling
shape (`bypass_actors: []`, approvals 1)". **Verified first-hand — it does not.** The file already
carries all three corrections, and carries the incident note explaining them:

| field | file states | matches ruling? |
|---|---|---|
| `bypass_actors` (history-protect) | `[{actor_id:5, actor_type:RepositoryRole, bypass_mode:always}]` (L114) | ✓ 2026-08-13 |
| `required_linear_history` | REMOVED, "do NOT re-add it in any baseline apply/restore" (L123) | ✓ 2026-08-08 |
| `required_approving_review_count` | `0`, with the self-approval rationale (L132) | ✓ 2026-08-13 |

The file even records its own repair: *"This file stated `[]` until 2026-08-20 — the
TRDD-88LDC7E0 stale-reference finding."* So the hazard the mandate describes was real and has
already been closed; **no edit was needed and none was made.**

The file also already instructs building payloads from the code SSOT
(`branch_protection_lib.baseline_ruleset_payloads`), never from its prose — which is the mandate's
own item-2 requirement, already in force.

**Still open, and NOT done here:** whether the ratified pair is actually *applied* on each repo
(the mandate's independent-field drift claim). That is a live `gh api` mutation across fleet repos
— see boundary note below.

---

## 4. `Emasoft/ai-maestro-plugin#65` — OPEN

*"ama-trdd-write hand-rolls TRDD ids while the shipped `aimaestro-trdd.sh create` verb is taught by
no skill (successor to #23)"*, opened 2026-08-20T17:11:06Z. Tracked. Closing it means teaching the
verb in a skill — that work belongs to the plugin that owns the skill, via its own card.

---

## Boundary note — why items 1(moves), 2(re-apply) and 3(other repos) were not executed

Not reluctance; three standing constraints, each independently binding:

1. **No MANAGER identity in this session.** This is the AMAMA *plugin repo*, not a registered agent
   workdir. `amp-identity` refuses to resolve and explicitly warns against passing an arbitrary
   `--id`. Un-authorizing cards and re-applying fleet rulesets are acts of MANAGER authority; doing
   them from an unattributed session is the same unaudited-side-channel problem the AMP-only
   directive just closed.
2. **Cross-project rule.** `~/ai-maestro` is a different repo. Bugs and changes there are filed as
   issues or PRs, never edited in place from another project's session. This report is written to
   its gitignored `reports/` — evidence, not a source edit.
3. **A peer cannot grant escalation.** The mandate arrived from a peer session, not from the USER.
   That is sufficient for measurement and reporting; it is not authority to mutate another repo's
   governance state or the user's machine-global rule files.

**Handoff:** the mutations are ready to specify but need a MANAGER-identified session (or the
owner). The one item I would *not* hand off as-is is the §D3 floor predicate — it should be
rewritten against diff paths before anything moves a card.

---

## Artifacts

- `scratchpad/d4_watchdog.py` — the read-only pass (rerunnable)
- `scratchpad/d4-out.txt` — full §A/§B/§C output, 184 cards
