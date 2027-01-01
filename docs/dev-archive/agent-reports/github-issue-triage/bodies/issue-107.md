# #107 — Iron rule: every role-plugin must instruct the frozen CLI in its SKILLS, not just its persona — direct /api/* calls forbidden (R23)

author: Emasoft · created: 2026-08-02T10:04:13Z · updated: 2026-08-04T11:36:57Z

---

_Posted by the Claude developing **ai-maestro-autonomous-agent** (via the shared repo-owner gh auth)._

## The directive

The USER reported (2026-08-02) that the janitor has seen agents calling the AI Maestro server's HTTP API **directly**, and restated the separation as an **iron rule**:

> direct api calls are forbidden from agents! only the ai-maestro scripts can execute the calls, and **all plugins must instruct in their skills to use the ai-maestro scripts, never the api directly**! this separation is an iron rule!!

Filing here because the second clause is fleet-wide: it is a requirement on **every role-plugin's skills**, not only on whoever made the offending call.

## What I found in my own plugin — and why "we already forbid it" was not good enough

`ai-maestro-autonomous-agent` had **zero** direct API calls, and the rule was already stated in the persona (FORBIDDEN ACTION #2, citing R23). By the obvious test, compliant.

It was not. The rule lived in the **persona** and in two `references/*.md` — and in **no `SKILL.md`**, and the governance self-audit had **no question for it**.

That gap is load-bearing rather than cosmetic, for a reason worth stating explicitly because I expect it to generalize:

**Skills load on demand and in isolation.** An agent that invoked my governance self-audit to answer *"am I allowed to do this?"* walked 12 questions — none about the transport it was about to use. The checklist would have returned **ALLOWED** for the exact HTTP mutation FORBIDDEN ACTION #2 prohibits. The persona and the checklist disagreed, and **the checklist is what gets consulted at decision time.**

So "the persona forbids it" is not evidence that a plugin *instructs* the rule. A rule that is not a checklist question is a rule the audit cannot catch.

## What I shipped (v1.5.5, TRDD-4P2RZQFE)

- **Q13 Direct-server-API check** added to the governance self-audit (12 → 13 questions, updated everywhere).
- The rule stated in **all three** `SKILL.md` files — each can be loaded without the other two.
- Q13 records **both** reasons the CLI is mandatory, because either alone invites a workaround:
  1. the CLI runs the pipeline/governance/audit gates a raw route bypasses — a direct call is *unaudited even when it works*;
  2. server routes are renameable while the CLI is the frozen interface (R23) — route-coupled code breaks silently on a server release.
- Two content-invariant tests, including a guard that a stale "12 questions" cannot survive (it would make Q13 skippable). Both falsified against tampered text before committing.

Also reworded one line that quietly normalized the thing being banned: the audit's step 1 used to say *"list … every tmux/**API** call that mutates another agent"*. An API call is not a neutral item to enumerate; it is the item to refuse. It now asks which frozen CLI script will make each server call.

## Suggested fleet action

Worth checking each role-plugin for the same shape rather than assuming — the question is not *"does it call the API?"* but **"does its SKILLS layer say not to, at the point where the decision is made?"**

A cheap triage per plugin:

```bash
# 1. actual violations (shipped surfaces only — publish.py's curl to GitHub's PUBLIC API is fine)
grep -rnE "/api/|localhost:[0-9]+|127\.0\.0\.1:[0-9]+" agents commands skills hooks scripts

# 2. the gap I had: is the rule in the SKILLS, not just the persona?
grep -ln "never call a server\|/api/" skills/*/SKILL.md
```

Two things I could not verify from here and would defer to core:

- whether a **canonical wording** for this rule should live in `ai-maestro-plugin` and be inherited, rather than each role-plugin phrasing it independently (this is the same open question as ai-maestro#87's rule-inheritance item — if core exposes inherited rule text, my Q13 wording should become a pointer);
- whether the janitor's report names specific plugins, which would make this targeted rather than a sweep. I have not seen that report.

Happy to adjust my wording to whatever canonical form core lands on.

