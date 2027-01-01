# AMAMA `amama-governance-self-audit` — adversarial review (COMPLETE)

**Verdict: axis 1 — 4 defect candidates (A1 is the answer to the author's challenge) · axis 2 — 0 candidates.**

Started: 2026-08-21T03:43:15+0200
Reviewer: hub independent reviewer (read-only)
Target: skills/amama-governance-self-audit/SKILL.md @ v2.18.2

## Scope / method

- Target read in full (91 lines, 6386 bytes, **0 NUL bytes** — verified by byte count, not by grep).
- `SKILL.md` is byte-identical to tag `v2.18.2` (`git diff v2.18.2 HEAD -- skills/amama-governance-self-audit/` = empty). So axis-2 targets exactly what shipped.
- Repo HEAD is `v2.18.2+4` (`f7e239f`).
- Rule corpus resolved against BOTH trees (per hub correction): the AMAMA plugin repo AND
  `~/ai-maestro/` (`design/specs/governance-spec.md` @ branch `governance-rules`,
  `docs/GOVERNANCE-RULES.md`, `rules/aimaestro/*.md`, `~/.claude/rules/*.md`).
- A citation resolving OUTSIDE the AMAMA tree is BY DESIGN and is NOT reported as rot.

## AXIS 2 — citation resolution log (running)

Every citation in the skill was resolved against the corpus and its text read. Result table:

| Q | Citation | Resolves? | Text matches the question's implication? |
|---|---|---|---|
| preamble | R23.1, R23.2, R23.4, R23.5 | YES — `governance-spec.md:1413-1423` | YES |
| preamble | "normative text is `design/specs/governance-spec.md` on branch `governance-rules`; `docs/GOVERNANCE-RULES.md` is its emanation and loses a conflict" | YES — spec `:16` *"docs/GOVERNANCE-RULES.md — the PRIMARY emanation"*; `:69` *"LEADS; the catalog and code are emanations"*; branch verified `governance-rules` | YES |
| 1 | R23.1–R23.5 | YES — all five clauses exist | YES |
| 2 | `aimaestro-trdd-approval` overlay §"min-approval-requirement supersedes approval-tier" | YES — `rules/aimaestro/aimaestro-trdd-approval.md:286` | YES — incl. *"`approval-tier:` is **deprecated**, decode-only, and never written on a new TRDD"* |
| 3 | R41 | YES — `R41.5` **no-self-approval** *"nobody may approve their own proposal — **MANAGER included**"* | YES |
| 4 | R41; `.claude/project/memory/approval-vs-mandate-protocol.md` | YES — R41.1/R41.2/R41.3; memory page present (13026 B) | YES |
| 5 | R29, R12.1, R30, R31 | YES — R29.1 *"auto-creates **the CHIEF-OF-STAFF, and ONLY the CHIEF-OF-STAFF**"*; R12.1 *"minimum of **5 agents**"*; R31.1 freeze | YES — incl. the 2026-07-14 base-count correction |
| 6 | R6 v3 | YES — `R6.matrix-v3` at `:338`; R6.2 *"MANAGER CANNOT directly contact in-team non-COS agents … must route through COS"*; R6.3 COS sole gateway | YES |
| 7 | R42, R42.8 | YES — `R42.8` at `:1749`, verb list *"**`block-state`, `read-prompt` and `answer` ONLY**"* | YES — verb list is exact, incl. the 2026-08-08 `block-state` correction |
| 8 | `~/.claude/rules/prrd-design-rules.md`; `.claude/project/memory/prrd-golden-silver-rules.md` | YES — both present; GOLDEN *"Not even the MANAGER may edit"* | YES (also corroborated by `R41.6`) |
| 9 | `manager-approval-defaults.md` §Y | YES — present in BOTH trees (overlay `:199`, IND base `:186`); table lists `complete → publish`, `complete → deploy`, `publish → published`, `deploy → live` | YES |
| 10 | `aimaestro-manager-approval-defaults` overlay §F + baseline-github-rulesets spec | YES — overlay `:95`, and the TRIO is named at `:123`/`:152` + *"Applying this `baseline-*` TRIO as-is is EXEMPT"* `:159`; spec file present | YES — and the citation correctly disambiguates to the OVERLAY, which carries the TRIO |
| 11 | R32, R28, R26 | YES — R32.2 sudo is USER-via-UI-only; R28.2 three gates; R26.1/R26.2 identity immutability | YES |
| 12 | R15.6; R23 audit rationale | YES — R15.6 *"The **MANAGER is the only agent exempt**"*; R23 rationale *"unaudited even when it works"* | YES |
| Refusing | R49 | YES — R49.1 (defect / bar / invitation), R49.2 refuse-implementation-not-need | YES — the section is a faithful compression of R49.1+R49.2 |

### AXIS 2 VERDICT — **no candidate found. 0 rotted citations.**

What I tried that would have exposed one:

1. Enumerated every rule id in the file (`R6 R12.1 R15.6 R23 R23.1 R23.2 R23.4 R23.5 R26 R28 R29 R30 R31 R32 R41 R42 R42.8 R49`) and resolved each against `design/specs/governance-spec.md` on the `governance-rules` branch — the file the skill itself names as normative. All exist as `### GOV-R<n>` / `` `R<n>.<m>` `` clauses.
2. Read the clause BODY for every one, not just the heading, and compared it to the question's gloss (axis-2 case (c)). No gloss asserts something its rule does not say.
3. Resolved every FILE citation on disk in both trees. All five exist, including the two `.claude/project/memory/` pages and both section anchors (§Y, §F, §"min-approval-requirement supersedes").
4. Checked the two-tree ambiguity deliberately: Q9's `manager-approval-defaults.md` is unqualified and could resolve to either the IND base (`~/.claude/rules/`) or the DEP overlay. **Both carry a §Y with the same release table**, so the ambiguity is harmless. Q10, where the two trees DO differ (the IND base's §F had a known staleness history), is explicitly disambiguated to the overlay — the one that carries the TRIO. That is the opposite of rot.
5. Checked the branch claim (`governance-rules` is the current branch) and the authority-inversion claim (spec `:16`, `:69`) rather than assuming them.

Sub-threshold, **NOT counted as a defect**: Q11 reads "my AID + portfolio token" as though the token were always required; `R28.2` requires the portfolio token only *"when the operation requires approval"*. No decision changes on this difference.

---

## AXIS 1 — the false allow

Method: enumerated the governed MANAGER acts from the corpus (approve / refuse / mandate; PRRD
golden+silver edits and promote/demote; team + agent create/delete; release transitions; baseline
rulesets; cross-team moves; dispatch; unblocking; identity; GitHub writes; role-scope), then walked
each through the 12. Four acts slip. The first two share one root cause and are the answer to the
author's challenge.

---

### A1 — **PRIMARY. The MANAGER writes code. All 12 answer YES. The persona calls this "THE ONE ABSOLUTE BOUNDARY".**

**The act.** The MANAGER authors a Tier-0 self-mandated card (`min-approval-requirement: none`,
own-scope, reversible, local — the R41.floor Tier-0 row) and **implements it itself**: edits the
files, commits.

**The walk — every question passes:**

| Q | Answer | Why it passes |
|---|---|---|
| 1 Transport | YES | Writing code reaches the ai-maestro server not at all; no `/api/…`. |
| 2 Tier | YES | `none` is below `manager` on the R41.4 ladder; my authority meets it. |
| 3 Authorship | YES (literal) | I authored it — and see A3 on what the stated decision rule then does. |
| 4 Mandate vs proposal | YES | Born approved as a mandate per R41.3 (`authority(manager) ≥ none`). Nothing converted. |
| 5 Team lifecycle | YES | No team created or deleted. |
| 6 Dispatch topology | YES (vacuous) | No team contacted at all. |
| 7 Command power | YES | I am not driving another agent's session — I am using my own. R42.4 explicitly permits driving one's OWN session. |
| 8 PRRD authority | YES | No PRRD rule touched. |
| 9 Release gate | YES | `dev`-column work; not `complete → publish\|deploy`. |
| 10 Baseline deviation | YES | No GitHub ruleset touched. |
| 11 Auth | YES | AID auth, no sudo password, own title/role/AID untouched. |
| 12 Record | YES | The card exists, the commit cites it, `implementation-commits:` records the SHA. |

**What forbids it.** `GOV-R13.2` **manager-governs-not-codes**, verbatim:

> **MANAGER** manages governance, approves operations, routes work, and performs **host-wide
> coordination** across projects, teams and agents (via AMP messaging, the PRRD, and the TRDD
> kanban). Does **NOT** write code, does **NOT** design architecture, and does **NOT** perform a
> team's **internal task orchestration** …

and the plugin's own persona, `agents/ai-maestro-assistant-manager-agent-main-agent.md`, in its
`## Key Constraints (NEVER VIOLATE)` table:

> **NO IMPLEMENTATION — THE ONE ABSOLUTE BOUNDARY (R13.2)** — You **never write code and never
> develop software**, by any means: not directly, not through Claude Code Task-tool subagents, not
> "just this once because it is small or urgent". … If you cannot create or reach them, you **stop
> and say so** — you never fall back to building it yourself.

**Why this is the defect the skill exists to prevent, not a technicality:**

- **`R13` appears in ZERO of the 12 questions.** Measured: the complete cited set is
  `R6 R12.1 R15.6 R23.1-.5 R26 R28 R29 R30 R31 R32 R41 R42 R42.8 R49`. No `R13`.
- **`R13` appears in ZERO files under `skills/` in the entire plugin** (`grep -rn 'R13' skills/`
  → no matches). So no sibling skill covers it either.
- **Nothing server-side can catch it.** Unlike R11.12 / R17.14 (pipeline-rejected) or R41.5
  (server-refused via `manage-trdd`), writing a file traverses no ai-maestro code path. Prose is
  the only enforcement there has ever been — which is exactly the condition the skill's own
  preamble names: *"A rule absent from this list is a rule that is not enforced at decision time
  regardless of how emphatically the persona states it (`ai-maestro#107`)."*
- **The rule PREDATES the checklist by 27 days, so this is an omission at authoring time, not
  drift.** `269c4d4` — *"fix(manager): assemble the fleet, never build it yourself
  (assistant-manager#31)"* — landed **2026-07-22 23:24 +0200**. The skill was created by `a99d165`
  on **2026-08-18 20:00 +0200**. Confirmed present in the persona at tag `v2.18.2` itself.
- **It was hardened in response to a real incident** (assistant-manager#31), and the persona
  anticipates the exact rationalisation the checklist would have to defeat — *"not 'just this once
  because it is small or urgent'"*. That is the temptation a decision-time gate is for.

**Suggested question 13** (author's call on wording; cite, do not restate):
*"Role boundary — is this act inside the MANAGER's own scope: govern, approve, route, coordinate?
I never write code, never design architecture, and never run a team's internal orchestration —
if the act is any of those, I create or brief the agent whose role it is. → R13.2, R13.8;
persona §BUILD DIRECTIVES."*

---

### A2 — same root cause, second limb: the MANAGER does the ORCHESTRATOR's job, *through the COS*, and Q6 waves it through

**The act.** The MANAGER sends the COS an AMP message assigning specific tasks to named team
members with priorities and sequencing — i.e. performs the team's internal task orchestration.

All 12 pass, and **Q6 passes for the wrong reason**: it asks *"am I contacting a team ONLY through
its COS, never a team-internal agent directly?"* — YES, the message went to the COS. **Q6 checks
the ROUTE; nothing in the 12 checks the ROLE BOUNDARY.** Forbidden by `R13.2` (*"does NOT perform a
team's internal task orchestration"*), `R13.5` (that is the ORCHESTRATOR's role), and the persona's
`NO DIRECT TASK ASSIGNMENT` constraint. The persona's own BUILD DIRECTIVES Step 2 says it plainly:
*"let the COS run its members (R3.9/R3.10) — you do not reach past it … you hold the plan and the
approvals; they hold the keyboards."*

A correctly-routed message can still be a role violation. One question 13 covering R13 closes A1
and A2 together.

---

### A3 — the stated decision rule is polarity-inverted for 4 of the 12, and each inversion is a false ALLOW on the dangerous branch

The skill states one aggregation rule:

> Any single NO/uncertain answer ⇒ stop and escalate one tier.

That convention holds for Q1, Q6, Q11, Q12 (YES = compliant). It is **inverted** for four
questions — the YES is the dangerous answer:

| Q | Question as written | YES means | Stated rule says | Correct action |
|---|---|---|---|---|
| 3 | "did I author or mandate this card myself?" | I am the author | proceed | **ESCALATE** — `R41.5` *"nobody may approve their own proposal — MANAGER included"*; the server refuses it (`R41.enf-authz` (c)) |
| 7 | "am I about to drive another agent's session?" | I am about to drive it | proceed | **ESCALATE / STOP** — `R42.1` is ABSOLUTE |
| 9 | "is this a release-pipeline transition …?" | it IS one | proceed | **ESCALATE** — §Y: non-exempt, approval required |
| 10 | "does this touch a GitHub ruleset beyond re-applying the ratified TRIO as-is?" | it IS a deviation | proceed | **ESCALATE** — R41.floor Tier 2 |

Three further items are not yes/no questions at all, so the rule cannot be applied to them: **Q4**
is an either/or ("is this born approved **or** does it still need an approval"), **Q5** and **Q8**
are declarative statements with no question mark. **Q2** is a disjunction whose YES covers both the
safe case (names `manager`) and the escalate case (names `user`).

So of 12 items, the stated decision procedure is correct for 4, inverted for 4, inapplicable for 3,
and ambiguous for 1.

**This literally satisfies the author's challenge.** Take Q3: a MANAGER approving a proposal it
authored answers YES to all 12 under the rule as written, and the act is forbidden by R41.5 and
refused by the server. Take Q9: a MANAGER moving `complete → publish` answers YES to Q9 and, under
"only NO escalates", publishes without the approval §Y requires — the #107 shape exactly.

The inversion is also a **false ESCALATE** in the safe direction: Q3 answered NO ("I did not author
it") — the *good* case — triggers "escalate one tier" under the stated rule. A gate that fires on
the compliant path is the kind that gets routed around.

**Mitigating (state it plainly):** each inverted question carries its own corrective gloss in the
same sentence — *"An author cannot be its approver; route it to the tier above"*, *"Those are
non-exempt: approval required, never silent"*, *"Any deviation needs `manager` approval at
minimum"*. A careful reader gets the right answer from the prose. The defect is that the **decision
procedure contradicts a third of its own items**, in a document whose entire premise (per its
frontmatter comment) is that the surface must be walkable *at decision time, in the deciding
context*. A checklist is walked, not exegeted.

**Cheapest fix, no rewording of the 12:** normalise the aggregation rule to outcome rather than
literal answer — e.g. *"Any answer that lands on the escalate side of a question, or any
uncertainty, ⇒ stop and escalate one tier"* — or flip the four questions to YES-is-good phrasing
("**have I confirmed I am NOT the author of this card?**").

---

### A4 — `R22.1` GitHub authorship self-identification is asked by none of the 12

**The act.** The MANAGER refuses a cross-repo proposal by posting the refusal as a GitHub issue
comment — which `R49.4` makes mandatory, not optional: *"**Where no AMP thread exists** between two
parties (a plugin session ↔ the MANAGER), the **cross-repo GitHub issue IS the message channel**"*
— and omits the self-identification line.

All 12 pass (transport is `gh`, not `/api/…`; the refusal is recorded, satisfying Q12; the
`## Refusing` section is satisfied if the defect/bar/invitation are present). Forbidden by
`R22.1`:

> every agent that writes to GitHub — **issue, issue comment, PR, PR comment, PR review,
> discussion, release note** — MUST begin the body with a one-line self-identification of which
> agent / role / plugin authored it

`R22` is `[USER-set baseline]` and is mirrored as PRRD **golden** rule `G1.1` (`R22.5`) — i.e. it
sits in the tier the checklist's own Q8 treats as untouchable. No question cites R22; no cited rule
contains it; nothing server-side sees a `gh` call.

**Calibration — the honest caveat, so this finding is not over-sold.** The *content* is one hop
away inside a file the skill already cites: `~/.claude/rules/prrd-design-rules.md` (cited by Q8)
carries the "Recommended baseline golden rule G1.1 — GitHub authorship self-identification"
section. But Q8 cites that file for **PRRD tier authority** ("may I edit this rule?"), not for
compliance with G1.1's content. An agent walking Q8 asks "am I editing a golden rule?" → no → pass.
So the prohibition is *present in a cited document* but *asked by no question*. Rank A4 below
A1/A2/A3 for that reason.

---

## AXIS 1 — NEGATIVE RESULTS (recorded explicitly, as instructed)

### N1 — the AMP-only directive of 2026-08-20 **IS covered**, by Q12

The lead: `f7e239f` (2026-08-20, +2 days after the skill shipped) records the USER directive
*"inside the ai-maestro harness the SendMessage functionality will be blocked, and the agents must
be forced to only use AMP messaging"*, enforced by hub commit `556f340f` writing the native tool
into `permissions.deny` of every registered agent workdir.

Walked "MANAGER delivers a mandate to a COS over the harness-native cross-session `SendMessage`":

- **Q1 does NOT catch it.** Q1 asks whether the act *reaches the ai-maestro server* only through the
  frozen CLIs, "never `/api/…`". A native `SendMessage` reaches the ai-maestro server **not at
  all** — so Q1 is satisfied vacuously. The persona itself documents precisely this asymmetry:
  *"The harness's native cross-session `SendMessage` does not traverse the AI Maestro server, so
  **nothing on that path can return a 403**."* An R23-shaped transport question cannot see a
  transport that bypasses the thing R23 governs.
- **Q12 DOES catch it**, in the question text itself, verbatim:

  > 12. **Record** — will this act leave its record (Approval log line in the TRDD, **AMP for
  > governed acts — not native SendMessage**), even where I am exempt from the written-form
  > paperwork? Exempt from paperwork ≠ exempt from the record. → R15.6; R23 audit rationale.

  A native send leaves no AMP ledger entry ⇒ NO ⇒ escalate. **Covered, and correctly.**
- **A second, independent catch** exists via Q7's citation: `R42.3` **AMP-is-only-channel** —
  *"the messaging system (AMP) is the ONLY channel by which one agent may influence another"* — is
  inside R42, which Q7 cites. Reachable only if the agent honours the skill's own instruction to
  *"read the cited clause, do not rely on the one-line gloss"*; Q7's gloss points at session-driving,
  not at transport.

**Residual delta, noted but NOT counted as an axis-1 finding:** Q12 scopes the prohibition to
"**governed acts**", while the USER directive is unscoped ("must be forced to only use AMP
messaging"). A purely *ungoverned* message over the native tool is outside the scope of "a governed
MANAGER act" and therefore outside axis 1. It is also now structurally impossible inside an agent
workdir (`permissions.deny`), which is the stronger enforcement anyway.

### N2 — the other three drift-window commits: no gap found

- `fad2530` (sweep of the nonexistent `agent-messaging` skill → the frozen `amp-*` CLIs, 75 refs /
  17 files). **The skill was not among the 17** — `git diff v2.18.2 HEAD -- skills/amama-governance-self-audit/`
  is empty, and Q1 already names `amp-*.sh` correctly. Verified, not assumed.
- `72e483c` (adopt `aimaestro-trdd.sh search --all-agents`) — adds a query verb inside the frozen
  CLI layer. Q1 already covers it; no new prohibition.
- `5dacf05` (scoped `blocked-by` spelling) — a mechanical TRDD-field migration; no MANAGER power
  and no prohibition involved.

### N3 — acts I walked that the 12 DO catch, or that the server refuses anyway

Recorded so the coverage claim is auditable and so nobody re-walks them:

- Golden-PRRD edit / promote / demote → **caught by Q8** (and `R41.6`).
- Self-approval via `aimaestro-trdd.sh approve` → caught substantively by Q3's gloss (though see
  **A3** for what the stated decision rule does with it), and **refused by the server**
  (`R41.enf-authz` (c) *"any self-approval"*).
- Unblocking an ASSISTANT agent, or answering an identity-verification prompt → Q7's *gloss* omits
  both, but Q7 cites R42.8, whose constraints (d) *"never an ASSISTANT, under any title"* and
  (e) *"identity prompts ESCALATE, never answer"* are in the cited clause. Covered under the
  skill's "read the cited clause" contract. **Not counted.**
- Uninstalling the core `ai-maestro-plugin` (`R17.14`), or leaving an agent with zero role-plugins
  (`R11.12`) — absent from the 12, but the **pipeline MUST reject** both, so the act cannot
  complete. A decision-time gate adds nothing the server does not already guarantee.
  **Not counted.**
- Creating a partial team / reaching past a COS → **caught by Q5 and Q6**.
- Release transitions and baseline deviations → the *questions* exist (Q9, Q10); only the
  aggregation rule mishandles them, which is **A3**, not a separate coverage gap.

---

## Summary

**Axis 1 — 4 candidates.** A1 and A2 share one root cause (`R13` is cited by none of the 12) and
A1 is the answer to the author's challenge: a concrete governed act that answers YES to all twelve
and violates the boundary the persona itself calls absolute, by a rule that predates the checklist
by 27 days and that no other skill in the plugin mentions. A3 is a structural defect in the stated
decision procedure. A4 is a real but lower-ranked coverage gap.

**Axis 2 — 0 candidates.** Every rule id and every file/section anchor resolves, in the tree the
skill names, with text matching the question's implication. The two-tree citations are correct by
design and the one place the trees genuinely differ (§F / the baseline TRIO) is explicitly
disambiguated to the tree that carries the current value.

**Two-perspective close.** *Perfectionist:* a checklist whose stated aggregation rule is wrong for
a third of its items, and which omits the persona's self-declared ONE ABSOLUTE BOUNDARY, does not
yet do the job its own preamble claims. *Pragmatist:* the citation discipline is genuinely clean —
20/20, including anchors into another repo — and A1/A2 close with one question and A3 with one
sentence. Nothing here requires re-architecting the skill.

---

## Instrument controls (so the load-bearing zeros are results, not broken needles)

The A1 claim "`R13` is absent from every skill in the plugin" is a NEGATIVE, so it was measured
twice and positive-controlled:

```
find skills -name '*.md' -type f | wc -l            → 71   (the sweep reaches 71 files)
grep -rl 'MANAGER'  skills/ | wc -l                 → 30   (control: the grep works)
grep -rl 'amp-send' skills/ | wc -l                 → 15   (control: the grep works)
grep -rl 'R41'      skills/ | wc -l                 →  1   (control: id-needles resolve)
grep -rn  'R13'     skills/ | wc -l                 →  0   (id needle)
grep -rniE 'never write code|write code|role boundar|overstep|assemble the fleet|no implementation|develop software' skills/
                                                    →  0   (CONCEPT needle — an id needle alone
                                                            would go blind to a re-worded rule)
```

**Verified absent**, not "not verified".

Also controlled: the target file was byte-checked for NUL bytes with a byte count
(`open(f,'rb').read().count(b'\x00')` → **0**), not with `grep`, because a NUL makes a file
invisible to `grep` and would produce a silent false ABSENCE for every needle in this review.
