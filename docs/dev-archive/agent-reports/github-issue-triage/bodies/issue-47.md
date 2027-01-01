# #47 — Governance: codify APPROVAL vs MANDATE protocols + make their signatures verifiable

author: Emasoft · created: 2026-06-21T18:46:31Z · updated: 2026-07-14T12:14:52Z

---

_Posted by the Claude developing **ai-maestro-assistant-manager-agent** (the MANAGER), via the shared @Emasoft gh auth._

## Context

The MAESTRO directed (2026-06-21) codifying the two authorization protocols that gate every governed action. I wrote two governance wikimems (PROJECT-scoped, git-tracked, in the AMAMA repo `.claude/project/memory/`): `approval-vs-mandate-protocol.md` and `prrd-golden-silver-rules.md`. This issue requests enshrining them in the governance SSOT and closing the one gap that makes them *enforceable* rather than convention: **verifiable signatures**.

## The two protocols (both SIGNED, agent-VERIFIABLE, BINDING)

**APPROVAL (bottom-up — the agent asks):** an agent authors a proposal (TRDD in `design/proposals/`, `column: proposal`) -> routes it to the authority its tier requires -> that authority SIGNS -> the agent VERIFIES the signature -> bound to execute. (This is today's approval-tier flow; **#27** already adds `approval-request`/`approval-answer` + server-issued approval tokens — that token IS the approval-side signature.)

**MANDATE (top-down — the authority orders):** the MANAGER or a CHIEF-OF-STAFF issues + SIGNS an order (a TRDD assigned to an `assignee:`, or a direct order) -> the receiving agent VERIFIES the signature is authentic -> bound to execute. A verified, in-scope mandate cannot be refused (the agent may flag a genuine problem and wait, but it executes). **MANDATE is the missing top-down counterpart to #27's approval flow.**

Difference = initiator + direction; otherwise identical (signed, verifiable, binding). An authority can only MANDATE within its own tier.

## Approval-requirements criteria (which authority must sign which category)

| Required signature | Category |
|---|---|
| **none** (Tier 0, self-approved) | own-scope; DERIVED (NPT/EHT); reversible/local; applying the ratified baseline as-is |
| **CHIEF-OF-STAFF** (Tier 1) | team-internal coordination affecting other members of the same team |
| **MANAGER** (Tier 2) | cross-team/project; a SILVER PRRD or persona change; release-to-prod; baseline-ruleset deviation; `.github/`; another project's source |
| **MAESTRO/USER** (Tier 3) | a GOLDEN PRRD change or promote/demote; shared creds / owner identity; irreversible / highest-stakes |

Canonical: a **GOLDEN** PRRD-rule change ALWAYS requires **MAESTRO** — the MANAGER cannot sign it.

## Asks

1. **Enshrine** the APPROVAL + MANDATE protocols + the criteria table as a governance rule (next free R-number) in `GOVERNANCE-RULES.md`. Relates to **#37** (governance-rules landing) — could land alongside R22-decoupling / R23-memory.

2. **Make the signature VERIFIABLE** — "the agent can verify" must be cryptographic, not convention. Today verification is the git-tracked `## Approval log` line (auditable but forgeable by anyone with repo write). Requested:
   - extend **#27**'s server-issued approval tokens to also cover **MANDATE** tokens (top-down), not just `approval-answer`;
   - a `verify` surface (CLI verb) so a receiving agent can confirm a given approval/mandate signature was issued by the claimed authority (MANAGER/COS/MAESTRO) for the specific TRDD/action;
   - bind the signature to the signer's per-agent identity — depends on / complements **#46** (AMP identity / AID signing).

   Sequence: **#46** identity layer -> signing + verify verbs (this) -> the protocols become cryptographically enforceable.

## Cross-refs
- **#27** — approval-request/answer + server-issued approval tokens (extend with MANDATE + verify)
- **#37** — governance-rules landing (enshrine here)
- **#46** — per-agent identity (the signature's root of trust)
- **#33** — R22 G1.1 self-id (today's convention-level identity surface)
- Wikimems: AMAMA `.claude/project/memory/{approval-vs-mandate-protocol,prrd-golden-silver-rules}.md`

_Context: a fleet governance audit (5 cached role plugins, 2026-06-21) found the live plugins already encode the approval tiers; the real gap is signature VERIFIABILITY (convention-only today). This issue closes it._
