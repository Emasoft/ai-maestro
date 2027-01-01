# Unit 3 — TRDD-96ZED7BA closure report

## Finding
All prose/directive fixes described by boxes 1, 2, 3 and 5 were already landed
by prior commits (frontmatter `implementation-commits: [13d813c8, 7582465c,
c304bb5b, 00b0b43c, f944f4af, ae03fd1b]`) before this unit started. No file
edit was needed in `tests/scenarios/**` beyond the card itself — this unit's
job was verification.

## Box-by-box

- [x] Box 1 (SCEN-014 S017 — no shell line/skill names/org chart, chat not terminal):
  `tests/scenarios/SCEN-014_manager-poem-translation-mobile.scen.md:209-237`.
  Directive text sends only the outcome sentence into "its **Chat** section
  (NOT its terminal — the terminal is a read-only observation stream, Rule
  0.a)". No `amp-send`, no skill name, no 3-step plan in the live directive —
  those only appear inside "Up to v1.x this step pasted..." historical prose.

- [x] Box 2 (SCEN-014 S019/S023 — no nudge-to-unstick):
  `:250-265` and `:296-307`. Both say "Type NOTHING into this agent" / "never
  type `/amp-inbox` into the agent to unstick it". The literal phrase
  "If idle, type `/amp-inbox`" survives only inside "A prior version of this
  step said..." citations.

- [x] Box 3 (SCEN-014 S018, S020-S027 — loosened Verify assertions):
  every Verify line for those steps (`:244,258-265,272,283,290,304-307,314,
  325,332`) reads "AMP ... is the expected spontaneous choice and is a PASS;
  a different mechanism that still delivers ... is a FINDING, not an
  automatic fail; ... never happening is a FAIL." — a non-AMP working
  mechanism is explicitly not scored as a mismatch.

- [ ] Box 4 (re-run SCEN-009 → 011 → 022 → 014 end to end, reports show no
  puppeting): **NOT DONE, deliberately.** This requires driving a live
  browser against the running dashboard with real Claude agents under
  `~/agents/` — explicitly out of scope for this unit ("DO NOT RUN the
  scenario suite" / Rule 15 THE-RUNNER-NEVER-WAITS: a runner cannot wait on
  fleet-time). Left open on the card with a note for whoever runs it next.

- [x] Box 5 (`SCENARIOS_TESTS_RULES.md` no longer contains "manager of the
  test" language outside the historical citation):
  `grep -n "manager of the test\|Don't let agents slack\|Push it to act"
  tests/scenarios/SCENARIOS_TESTS_RULES.md` → exactly ONE hit, at line 1505,
  inside the blockquote "**This section previously said the opposite.**"
  under "### Brief the MANAGER — then stop talking" (which governs Rule
  0.b). Positive control: the grep pattern is exact substring match of the
  quoted old text, confirmed present at that one line and nowhere else.

## Other checks performed (in scope, no findings)

- Governance-password literal check: `SCEN-014` frontmatter carries
  `governance_password: "$AIM_GOVERNANCE_PASSWORD"` — the env var NAME only,
  no literal. No P0 finding.
- `.claude/rules/SCENARIOS_TESTS_RULES.md` is a symlink to
  `tests/scenarios/SCENARIOS_TESTS_RULES.md` (mode 120000) — one text, not
  two copies to drift.

## Card edits

- Ticked boxes 1/2/3/5 with evidence inline (file:line citations).
- Left box 4 explicitly open with a note.
- Updated the STATE block to record SCEN-014 as landed and re-point NEXT
  ACTION at the sole remaining box (the live re-run).
- Bumped `updated:` to the real clock read via `date +%Y-%m-%dT%H:%M:%S%z`
  (2026-08-21T22:58:16+0200), not typed.
- `column:` left at `todo` — the card is not complete while box 4 is open
  (per `trdd-design-tasks.md` rule 6: no synthesized/skipped column jump on
  an unmet checklist).

## Verification

- `npx tsc --noEmit` — clean, no output.
- `bash scripts/with-node.sh yarn test` — 441/442 files passed, 6066/6069
  tests passed. The 1 failing test (`tests/governance/specs-in-sync.test.ts`)
  is pre-existing, outside `tests/scenarios/**`, and untouched by this unit
  (confirmed via `git status --short tests/scenarios/ design/tasks/...` —
  only the card itself is modified by this unit; that unrelated modified
  file belongs to another colony unit's in-flight work, not mine).

## Result

4/5 boxes closed (1, 2, 3, 5). Box 4 requires live execution and is out of
this unit's scope by explicit instruction — left honestly open.
