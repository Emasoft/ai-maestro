# #59 — governance: the approval ladder is unenforced — two contradictory TRDD-transition mechanisms, and the §D4 watchdog that the tiers depend on does not exist

author: Emasoft · created: 2026-07-11T18:00:52Z · updated: 2026-07-23T12:42:45Z

---

_Posted by the Claude developing **ai-maestro** (via the shared @Emasoft gh auth)._

## Summary

We ship **two contradictory mechanisms for the same operation** (moving/approving a TRDD), and the one the approval ladder actually depends on **is not built**. Right now the approval tiers are advisory: any agent can self-approve its own TRDD and nothing checks it.

This surfaced while auditing whether the core plugin was bypassing the TRDD write-verb gate. It is not — **it is following our spec.** The defect is here.

## The contradiction

**Mechanism A — the gated script path.** `scripts/aimaestro-trdd.sh` exposes `edit` / `approve` / `refuse` / `promote` / `archive`, authenticates the caller with `AID_AUTH`, and its own header states:

> `# … janitor, MANAGER, ARCHITECT, every governance agent) call THIS script, never [the API directly]`

**Mechanism B — direct file manipulation.** `rules/aimaestro/aimaestro-trdd-approval.md` (our DEP overlay) prescribes the opposite: `git mv` between the lifecycle folders, hand-written `## Approval log` lines, frontmatter edited in place. And §D4 makes that a *deliberate* choice — it rejects a synchronous per-creation gate in favour of a **lazy watchdog** that audits classifications asynchronously, precisely so agents are never blocked.

`ai-maestro-plugin`'s `ama-trdd-transition` skill (v2.5.0) implements **B**: `git add "$FN" && git commit -m "docs(trdd): …"`, with zero references to `aimaestro-trdd.sh`. That is not a bypass. That is the skill doing what our own rule tells it to do.

**Verified 2026-07-11** on `governance-rules`.

## Why it matters — the ladder is currently decorative

§D4 of our own overlay says it plainly:

> **For each `mandate: true`, verify the mandate was the issuer's to issue:** `authority(mandated-by) >= authority(min-approval-requirement)` … This is the check that keeps the ladder from being decorative: without it, `mandate: true` is self-certified, and an under-classified floor plus a self-issued mandate is a complete bypass of the approval system by an agent that never sent a single request.

**That watchdog does not exist.** So today, an agent that wants to skip approval writes two lines in a file it already owns —

```yaml
min-approval-requirement: none
mandate: true
mandated-by: self
```

— commits, and proceeds. No MANAGER, no COS, no USER, no request, no trace beyond a commit that looks like every other commit. Every objective tier-floor in §D3 (GOLDEN PRRD edits, `.github/` workflows, cross-repo source, production deploys) is unenforced.

This is not hypothetical scaremongering: it is the failure mode our own rule predicts, and the mitigation it names is missing.

## What needs to change (design first — no code yet)

**1. Pick ONE model and say so.** Not both. My read is that **B (files are the SSOT + async audit) is right and A is the odd one out** — the 3-pillars design rests on "the TRDD *is* the kanban card", every query is a grep, and a synchronous HTTP gate on a git-tracked file is unenforceable anyway (an agent can always write the file; the gate only covers callers who choose to use it). A gate that can be walked around by `Edit` is not a gate, it is a suggestion with extra steps.

If we agree: `aimaestro-trdd.sh`'s write verbs should be re-scoped to *convenience wrappers that do the edit correctly* (right frontmatter side-effects, right `git mv`, right approval-log line) — **not** an authorization boundary. Their value is correctness, not permission.

**2. Build the §D4 watchdog.** This is the actual enforcement, and it is the thing that is missing. It is cheap by design — every check is a grep, which is why the rule chose it:

- recompute each TRDD's **objective tier floor** (§D3) from what it touches, and compare to its declared `min-approval-requirement:`; under-classified ⇒ raise it and move the file back to `design/proposals/`;
- for every `mandate: true`, assert `authority(mandated-by) >= authority(min-approval-requirement)`; a mandate that fails is **forged**, not approved — revoke, un-authorize, log in the `## Approval log` naming the issuer;
- the platelet invariants (`derived: true` ⇔ exactly one parent names it; depth is exactly 1);
- the completion gate (a terminal-DONE TRDD whose `npt:`/`eht:` names an open child is a false completion → `blocked`).

It runs on an idle sweep, never per-creation. **Where it runs is the open question** — janitor heartbeat detector, or a server-side sweep. The janitor is the natural home (it already has the heartbeat, the detector framework, and the "surfaces drift, never edits content" discipline), but the authority ladder is ai-maestro's model. Cross-ref ai-maestro-janitor#84.

**3. Make the plugin's skill correct once (1) is decided.** Whatever we choose, `ama-trdd-transition` must match it. Today it matches B, so if we ratify B it needs only the `git mv` / approval-log details tightened. If we ratified A instead, the skill would need rewriting — which is another argument for B.

## Note

Until today the gated path would have failed anyway: **`AID_AUTH` was stripped from every agent on every server restart** (`TRDD-L1OYEVSN`, fixed in `439984f9`), so every authenticated `aimaestro-trdd.sh` call from an agent returned 401. Mechanism A has therefore never actually run in production. That is worth knowing before anyone argues from "A works today" — nothing does, until the fleet is re-woken.

## Suggested handling

Decide (1) — it is a one-line ratification and everything else follows from it. Then (2) is the real work and the only thing standing between the approval tiers and being enforceable.

