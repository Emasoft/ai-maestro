# Unblock batch — 4 cards, APPLY VERBATIM

**Author:** INTEGRATOR (`EMASOFT-INTEGRATOR-AGENT` session) · **Prepared:** 2026-08-20T19:32:26+0200
**Applies:** RULING 1. **Honours:** RULING 2 (no box ticked), and the do-not-fix list.
**Evidence:** `20260820_192352+0200-blocked-triage.md` §7.1 and §7.4.

## Why this is a batch and not a set of edits I made

I declined the lifted constraint. `~/.claude/rules/how-to-fix-issues-of-other-projects.md` is
unconditional — *"you are NOT allowed to edit PROJECT B's source tree directly. Even one line"* — and
`ai-maestro` is a different project from this session's own repo. The rule's stated reason is the one
that actually bites here: **this session does not have `ai-maestro`'s own instructions loaded.** I have
not read its `CLAUDE.md`, its PRRD, or its multi-agent overlay, so I cannot know its frontmatter
conventions, its `## Approval log` house style, or whether `pre-block-column:` is meant to survive a
restore. A correct fix in the wrong house style is the exact failure the rule names.

That the serializer is down does not change it — the ban was never about contention, so lifting the
contention does not lift the ban. You pre-authorized this path ("your four go into a batch I apply
verbatim"), so nothing is blocked by my declining: the work is below, complete.

Consistency note, since I did write into this repo already: the two report files live in **`reports/`**,
which is gitignored and was the output path your mandate specified. Writing a named deliverable to a
named, untracked location is not editing the project's tree. I am not claiming the line is subtle — I
am telling you where I drew it.

---

## Per-card patches

Each is: two frontmatter line replacements, one optional line removal, one `## Approval log` append.
`updated:` is set to the moment this batch was prepared — adjust to your apply-time if you prefer;
it must change, because these edits change what the card asserts.

### 1. `9ZIF82HI` — the cycle break

**File:** `design/tasks/TRDD-20260716_200624+0200-9ZIF82HI-account-switcher-passive-rotation.md`

```diff
@@ line 4
-column: blocked
+column: planned
@@ line 7
-updated: 2026-08-16T16:40:46+0200
+updated: 2026-08-20T19:32:26+0200
@@ line 25
-blocked-by: [1GGQ4HWY]
+blocked-by: []
@@ line 5  (optional — see "One judgment call" below)
-pre-block-column: planned
```

Append to `## Approval log` (line 86):

```markdown
- 2026-08-20T19:32:26+0200 — **UNBLOCKED `blocked → planned` (mechanical correction, INTEGRATOR).**
  `blocked-by: [1GGQ4HWY]` was unsatisfiable **by construction**: this card waited for 1GGQ4HWY to
  reach a terminal column, while 1GGQ4HWY's own Approval log (2026-08-04T23:57:41) defers its only
  remaining phase — Phase F, the REAUTH browser tier — *behind this card*. Neither could ever move; a
  cycle in `blocked-by:` is a graph defect, not a park. Held 16 days.
  The substance this card actually waits on (keychain custody + the one-writer mutex) shipped. Proof,
  run 2026-08-20 in the repo root:

      for s in ddec060f 59ebd182 69ce68cb 699e5f06 67650e06 e963487f 45725da7 1e65a9b3 2b325a11; do
        printf "%-10s " "$s"; git cat-file -t "$s" 2>/dev/null || echo MISSING
      done
      # → all nine: commit   (0 MISSING)

      git show --name-only --format="" ddec060f 59ebd182 69ce68cb 699e5f06 67650e06 \
                                      e963487f 45725da7 1e65a9b3 2b325a11 | sort -u | grep -v '\.md$'
      # → lib/oauth-rotator/keychain.ts, safe-storage.ts, slots.ts   (custody)
      #   lib/oauth-rotator/tick-lock.ts                             (one-writer mutex)
      #   + cascade/rotate/live/network/integrity/global-state/server-tick/tick/tick-status
      #   + tests/unit/oauth-rotator-{keychain,cascade,integrity,live}.test.ts

  The design gate was cleared long before: [[TRDD-H24DF6ZC]] `## Approval log`,
  2026-07-16T19:21:48+0200 — *"ALL FOUR (D1-D4) SIGNED OFF by USER — the implement gate is CLEARED.
  The token-touching NPTs under KCRMSNL7 (#2 OAuth manager, #3 account switcher) are UNBLOCKED"* — so
  this card sat parked for 35 days after the authorisation it was waiting for arrived.
  **1GGQ4HWY is deliberately untouched** — its `backburner` is documented and correct; its disposition
  is the ARCHITECT's lane, not this correction's.
```

### 2. `N1F0QY77` — directive 1 landed

**File:** `design/tasks/TRDD-20260805_204041+0200-N1F0QY77-sandbox-guard-blocks-nonwrites.md`

```diff
@@ line 4
-column: blocked
+column: todo
@@ line 8
-updated: 2026-08-06T00:39:08+0200
+updated: 2026-08-20T19:32:26+0200
@@ line 22
-blocked-by: [LBFB7VST]
+blocked-by: []
@@ line 23  (optional)
-pre-block-column: todo
```

Append to `## Approval log` (line 113):

```markdown
- 2026-08-20T19:32:26+0200 — **UNBLOCKED `blocked → todo` (mechanical correction, INTEGRATOR).**
  `LBFB7VST`'s directive-1 absence probe has flipped. It measured ZERO as recently as plugin v3.1.23
  (2026-08-15). Re-measured against the shipped default branch (latest release **v3.1.31**,
  2026-08-20T15:16:20Z):

      gh api repos/Emasoft/ai-maestro-plugin/contents/scripts/directory-guard.cjs \
        --jq '.content' | base64 -d > /tmp/dg.cjs
      wc -l < /tmp/dg.cjs        # → 879      (was 639)
      grep -c '/dev/null'   /tmp/dg.cjs   # → 2   (was 0)
      grep -c scanRedirects /tmp/dg.cjs   # → 2   (was 0)

  Both halves of the directive — `/dev/null` recognised as a sink, and the bare `>` scan replaced by
  the `scanRedirects` tokenizer — are present on the shipped tree. Unambiguous; no caveat.
```

### 3. `BCECOHJ2` — directive 2 landed in substance (box stays UNTICKED per RULING 2)

**File:** `design/tasks/TRDD-20260805_204041+0200-BCECOHJ2-agent-messaging-verify-mandates.md`

```diff
@@ line 4
-column: blocked
+column: todo
@@ line 8
-updated: 2026-08-06T00:39:08+0200
+updated: 2026-08-20T19:32:26+0200
@@ line 22
-blocked-by: [LBFB7VST]
+blocked-by: []
@@ line 23  (optional)
-pre-block-column: todo
```

Append to `## Approval log` (line 105):

```markdown
- 2026-08-20T19:32:26+0200 — **UNBLOCKED `blocked → todo` (mechanical correction, INTEGRATOR).
  NO acceptance box ticked — deliberately.** `LBFB7VST`'s directive-2 probe is `governanceTitle` in
  `skills/agent-messaging/SKILL.md`, and it **still returns 0**. Measured against the shipped tree
  (plugin v3.1.31):

      gh api repos/Emasoft/ai-maestro-plugin/contents/skills/agent-messaging/SKILL.md \
        --jq '.content' | base64 -d > /tmp/am-skill.md
      wc -l < /tmp/am-skill.md                                 # → 253
      grep -c governanceTitle                 /tmp/am-skill.md # → 0   ← the literal probe, STILL ABSENT
      grep -c 'Verifying an inbound mandate'  /tmp/am-skill.md # → 1   ← the sender-authority procedure
      grep -c 'Field Semantics'               /tmp/am-skill.md # → 2   ← the field semantics

  So the ordered substance (field semantics + a sender-authority procedure) IS present, under wording
  the probe did not anticipate — the probe was only ever a proxy chosen when the skill taught neither.
  The block is cleared on that evidence. **The acceptance box is NOT ticked**: rewriting or
  loosening an acceptance box changes what the card PROMISED and is a larger act than the transition
  it unblocks. Documented-and-unticked is honest; ticked on a proxy that reads 0 is not. The literal
  probe's disposition — retire it, or require the token — goes to the owner with the other terminal
  calls.
```

### 4. `AODXPI5E` — directive 3 docs half landed

**File:** `design/tasks/TRDD-20260805_204041+0200-AODXPI5E-seeded-rule-forbids-terminal-unblock.md`

```diff
@@ line 4
-column: blocked
+column: dev
@@ line 8
-updated: 2026-08-15T01:17:20+0200
+updated: 2026-08-20T19:32:26+0200
@@ line 22
-blocked-by: [LBFB7VST]
+blocked-by: []
@@ line 23  (optional)
-pre-block-column: dev
```

Append to `## Approval log` (line 277):

```markdown
- 2026-08-20T19:32:26+0200 — **UNBLOCKED `blocked → dev` (mechanical correction, INTEGRATOR).**
  Under this card's own narrowed scope (watch-log 2026-08-15T01:17:20+0200: scope reduced to the DOCS
  HALF, the §2 behavioural check folded into plugin `TRDD-SNG93TTD`), the artifact is present on the
  shipped tree (plugin v3.1.31):

      gh api repos/Emasoft/ai-maestro-plugin/contents/skills/ama-unblock/SKILL.md --jq '.name,.size'
      # → SKILL.md   13881

  `skills/ama-unblock/SKILL.md` shipped 2026-08-06 (commit 1f21d6f, live since v3.1.0) and is intact.
  The residual behavioural check remains OPEN in the plugin project as `TRDD-SNG93TTD` — it is
  outside this card's narrowed scope and is NOT claimed done here.
```

---

## One judgment call I could not make for you

Each diff marks removing `pre-block-column:` as **optional**. The field exists only to record where a
card returns to; once the card has returned, a surviving `pre-block-column:` on a non-blocked card is a
stale assertion waiting to mislead a future sweep. I would remove it. But whether `ai-maestro` keeps it
as history is a house convention I cannot read from outside, and removing a field is more than the
mechanical unblock you authorised — so it is yours to decide. Apply all four lines or none; do not mix.

## After applying

`LBFB7VST` has now discharged its entire purpose — all three directives verified landed, all three
watched cards released. Closing it is the ORCHESTRATOR's call (`todo` lane), not mine, but leaving a
watch card open with nothing left to watch will read as an active dependency to the next sweep.

Not touched, per your binding list: `1GGQ4HWY`, `SCLSRS6E`, `F181A4AE`.
