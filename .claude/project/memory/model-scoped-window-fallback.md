---
name: model-scoped-window-fallback
description: "the Fable window is exhausted but the account still has 5h / 7d headroom / why did the rotator evict the whole fleet over ONE model / how do agents get switched off an exhausted model automatically / model opus does not switch the model / an agent is stuck on a model-switch confirmation dialog / which field says what model an agent is running (none of them do) / the rotator rotated over a model-scoped window / rotated onto an account whose Fable window is also spent / why did the rotator refuse to rotate while an account had headroom / ROTATOR_SCOPED_SWITCH_AT / scoped-only wall / the context percentage is wrong / a session shows 200K when the model is 1M / free space under-reported or over-reported / how does ai-maestro decide a model's context window / I added a new Claude model and the window is wrong / claude-opus-5 shows 200000"
ocd: 2026-08-04
lmd: 2026-10-20
metadata:
  node_type: memory
  type: project
  tier: component
  topic: reliability-patterns
  globs: [lib/oauth-rotator/model-fallback*.ts, tests/unit/model-fallback*.test.ts, lib/context-limits.ts, rust-tools/aim-jsonl-reader/src/context.rs]
publish-globally: false
---

# model-scoped-window-fallback

^ATOM-FJIT-3YV9 [desc:"A model-scoped window can be spent while the account is healthy; rotating the credential is the expensive answer to a MODEL limit.", keywords: fable_window_exhausted model_scoped_window account_has_headroom rotator_evicted_the_fleet isSafeAlternate locked_out_123_hours rotating_credential_is_the_expensive_answer, type: project, ocd: 2026-08-06, lmd: 2026-08-06]

Measured 2026-08-06 on the live account: 5h **42%**, 7d **60%**, Fable **~98%**. The rotator
evicted the whole fleet onto alternates at 99% (5h) and 87% (7d) and then refused to return,
because `isSafeAlternate` (`lib/oauth-rotator/tick.ts:349`) disqualifies an account maxed on ANY
window — including one that binds a single MODEL. That is a ~123 h lockout on an account serving
every non-Fable request perfectly, and the owner recovered by hand.

Switching the model is the cheap answer; rotating the credential is the expensive one. The
fallback subsystem does the former. **It routes AROUND `isSafeAlternate`; it does not fix it** —
that fix is a rotation-behaviour change the janitor's `rotator.py` mirrors, so it must land in
both or the two disagree about which account is usable.

^ATOM-APWN-A5H9 [desc:"/model opus raises a confirmation dialog — without the ENTER the agent is left BLOCKED, which is worse than the exhausted window.", keywords: model_opus_does_not_switch_the_model AskUserQuestion_confirmation agent_stuck_on_model_dialog ESC_then_command_then_ENTER confirm_delay, type: project, ocd: 2026-08-06, lmd: 2026-08-06]

`/model opus` does **not** switch the model. Claude Code answers it with an AskUserQuestion and
the switch lands only once that is confirmed with ENTER.

So the sequence is **ESC → `/model opus` → ~3 s settle → ENTER**. ESC first because a pane
mid-render or showing a menu swallows the command as a menu keystroke; the settle because the
dialog must be DRAWN before it can be answered.

A sweep that types the command and walks away does not leave an agent unchanged — it leaves it
**BLOCKED on a dialog, still on the exhausted model**, fleet-wide. That is worse than the state
being repaired, and it is exactly what `block-state` reports as `reason: 'ask_user'`.

Consequence for any implementation: **a failed command must NEVER be confirmed.** No command
landed ⇒ no dialog ⇒ a bare ENTER into a live prompt SUBMITS whatever text sits in it, turning a
failed model switch into the agent being handed an arbitrary instruction.

^ATOM-UGEX-UXUF [desc:"Nothing in the registry or hook state reports an agent's running model — only the pane statusline does.", keywords: which_field_says_what_model_an_agent_is_running Agent.model_is_null no_model_in_chat-state pane_statusline_is_the_only_source parsePaneModel, type: project, ocd: 2026-08-06, lmd: 2026-08-06]

Measured 2026-08-06, all three obvious sources are EMPTY:

| candidate | measured |
|---|---|
| `Agent.model` (`types/agent.ts:207`) | **null for all 13 live agents** |
| `--model` in `programArgs` | absent |
| the hook's chat-state files | **no `model` key — 0 of 419 files** |

A sweep joined on any of them finds nobody, reports "no agents on that model", and does nothing
**forever** — indistinguishable from a healthy fleet.

The only place the running model is observable is the **pane statusline**, which the server
already reads (`capturePane` / `readPaneVerdict`):

    🤖 Sonnet 5 v2.1.223 ·xhigh 🧠 | 📁 frank   | ...
    🤖 Opus 5 (1M) v2.1.223 ·xhigh 🧠 | 📁 testbot | ...

Two traps: the **VERSION** terminates the name, not a space (`Opus 5 (1M)` contains both, so
splitting on the first space truncates every 1M agent), and you must scan from the END —
scrollback holds statuslines naming a model the agent has since left. Join on the FAMILY
(first token, lowercased), never the raw string.

^ATOM-EHU7-1YO2 [desc:"The rotator tick has the window numbers and zero agents; the fleet watchdog has agents and no credential access. They meet at the persisted stamp.", keywords: two_beats_are_disjoint rotator_has_no_agents watchdog_has_no_credential_data persisted_stamp_is_the_join readTickWindows WindowSnapshot, type: project, ocd: 2026-08-06, lmd: 2026-08-06]

`lib/oauth-rotator/tick.ts` has **zero** agent references — it is purely credential-side.
`lib/fleet-liveness-watchdog.ts` has `listAgents`, a 300 s beat, and the actuation stores, and no
credential access. So the subsystem able to ACT could not SEE a model window at all: `fh`, `sd`
and `scWorst` existed only as locals inside `autoRotate`, and the persisted stamp carried
`{nextAction, at, stuck}` with no numbers.

The join is the stamp: `WindowSnapshot` rides the SAME additive out-param `stuck` uses
(`autoRotate` is exported, so widening its return would break every caller), is persisted
validated, and is read back by `readTickWindows` — **stale-gated**, because an hour-old
"Fable 98%" may describe a window that has since reset.

**Do NOT have the watchdog probe usage itself** to avoid the plumbing: that duplicates a
rate-limited request the tick already makes, and two callers would then disagree about the same
window.

^ATOM-74ZX-K1YN [desc:"Pacing needs no persisted plan because the list self-drains — and cooldown is the only per-agent gate, so it is the only refusal worth skipping.", keywords: one_agent_blocks_the_whole_sweep cooldown_stall candidate_list_drains_itself pacing_without_persisting_a_plan ships_dark, type: project, ocd: 2026-08-06, lmd: 2026-08-06]

**The list drains itself.** An agent that switched to Opus no longer reports Fable, so the next
pass re-reads its pane and does not find it. So: switch at most ONE agent per invocation and
re-derive the list every time — no plan to persist, no sleeping the beat, nothing to reconcile
after a crash. Enforce the interval INSIDE the sweep, not by trusting the beat's cadence, and
stamp the clock only on a REAL switch (stamping on a refusal silences it another interval every
pass and it never progresses).

**But do not act on only the FIRST candidate.** A switch that failed to take leaves that agent
still on the exhausted model, still first in the list, holding a per-agent cooldown (10 min) —
during which NO other agent is switched. Invisible on the happy path, which is why it needs a
deliberate guard. Cooldown is the only PER-AGENT gate, so iterate past it and stop dead on every
fleet-wide refusal (fire flag, machine-wide STOP, HID presence).

It **ships dark** (`AIM_FLEET_MODEL_FALLBACK=1`) and that is not caution for its own sake: no test
can prove the confirming ENTER dismissed the dialog — only that the keystroke was SENT. Report the
outcome as three states (confirmed / not / **unknown**) and never collapse unknown into success.

^ATOM-A4DU-OG9O [desc:"the rotator rotated (or refused to) over a model-scoped window — the scoped-only policy the server and the janitor daemon BOTH implement", keywords: scoped_rotation_policy rotator_ignores_model_window ROTATOR_SCOPED_SWITCH_AT ROTATOR_SCOPED_ACCOUNT_HEADROOM scoped-only_wall model-scoped_rotation_trigger janitor_parity one_policy_two_implementations rotated_onto_a_same-model-spent_account healthiest_account_sidelined, ocd: 2026-08-15, lmd: 2026-08-15]

The ROTATION side of a model-scoped wall follows ONE policy with TWO implementations: the
janitor's daemon (`scripts/lib/token_burn.py` + `oauth_rotator/rotator.py`, their v3.3.2
`f185e521`) and this server's `lib/oauth-rotator/tick.ts` (TRDD-IZ6KU37Y, commit `0497a2ba`).
They share the ENV NAMES, not a mapping: `ROTATOR_SCOPED_SWITCH_AT` and
`ROTATOR_SCOPED_ACCOUNT_HEADROOM`, both defaulting to **90**, so one override tunes one policy.

The two rules, and why each is the mirror of a measured incident:

1. **Rotate on a scoped wall, but ONLY onto same-model headroom.** A live account whose model
   window is ≥ 90% while every PROVEN account window is ≤ 90% is walled — even though the
   rotator's own 97% trigger has not tripped. The veto that picks a target is MODEL-IDENTITY
   aware (`scopedVetoPct`): a candidate spent on a model the live account never runs is NOT
   vetoed. The blanket form — any spent scoped window disqualifies an account — is what
   sidelined the fleet's healthiest account for ~123h (janitor#222).
2. **No same-model headroom anywhere ⇒ DO NOT ROTATE.** Not onto a scoped-spent target (the
   `scopedOnly` push is gated by `!scopedWall`), and not degraded either (an explicit stop sits
   before tier 2). Rotation cannot recover a window that is spent on every account; it burns
   the dwell window and a healthy account's runway for nothing. The verdict stays `all-maxed`,
   which is precisely what `stuckSuggestsModelFallback` keys on — so the wall is HANDED to the
   `/model` lane rather than answered with a credential swap.

Every unknown fails OPEN, deliberately and asymmetrically: no live scoped evidence ⇒ nothing
can veto; no PROVEN account window ⇒ never claim a scoped-only wall (acting on unproven
headroom is how "could not measure" silently becomes "measured fine").

`planModelFallback`'s sweep threshold moved 97 → the same shared gate in the same commit. Two
legs tripping at different numbers would leave a DEAD ZONE: an account walled at 92% refused a
rotation (scoped-only) and refused the model switch (below 97), which is the fleet stalling
with both remedies declining to act.


^ATOM-ZFI2-5LWN [desc:"the AskUser auto-answer watchdog leg — answers ask_user menus ONLY, never permission prompts; dark behind AIM_FLEET_ASKUSER_AUTOANSWER=1", keywords: agent_stuck_on_question_menu auto_answer_AskUserQuestion stalled_ask_user_prompt_fleet AIM_FLEET_ASKUSER_AUTOANSWER, ocd: 2026-08-08, lmd: 2026-08-08]

`lib/fleet-askuser-autoanswer.ts` (8e03e32f + 09a97322) is the watchdog leg that answers a
fleet agent's stalled `ask_user` menu with the highlighted default (ENTER). Hard invariants:
it answers ask_user MENUS only and NEVER a `permission` prompt (auto-approving tool permissions
would bypass the permission system); 2-min dwell then RE-VERIFY the pane immediately before
ENTER (a bare ENTER on a dismissed menu submits the prompt text); a menu signature is never
answered twice in 30 min (lockout). Ships DARK behind `AIM_FLEET_ASKUSER_AUTOANSWER=1`
(mirrors `AIM_FLEET_MODEL_FALLBACK`); shares the recovery clock and gates with the
model-fallback leg via `fleet-recovery-actuator`.


^ATOM-QHWI-VJ9R [desc:"The rule lives TWICE: lib/context-limits.ts and the Rust mirror rust-tools/aim-jsonl-reader/src/context.rs, which carries an explicit MUST-match contract.", keywords: two_implementations_of_one_rule rust_mirror_must_match context_limit_for_model free_space_disagreement_between_reader_and_ui, type: project, ocd: 2026-08-04, lmd: 2026-08-04]


`contextLimitForModel` (TS) and `context_limit_for_model` (Rust) implement the SAME rule for the
SAME session's free space. The Rust file carries an explicit `MUST match lib/context-limits.ts`
contract in its header. A one-sided edit makes the JSONL reader and the dashboard disagree about
how much room a session has left. [^1]


^ATOM-OR3X-14PR [desc:"Natively-1M families are matched by NATIVE_1M_FAMILY_RE with a (?![0-9]) version boundary; the [1m] tag grants 1M to any family.", keywords: which_models_get_1M native_1m_family_regex version_boundary_guard claude-opus-50_must_stay_200k 1m_tag_substring, type: project, ocd: 2026-08-04, lmd: 2026-08-04]


Two rules, in order: (1) the lowercased id CONTAINS `[1m]` → 1M, on any family; (2) the id matches
`NATIVE_1M_FAMILY_RE = /(?:sonnet|opus)-5(?![0-9])/` → 1M even untagged. Everything else — the
whole 4.x line, bare `opus`/`sonnet`/`haiku`, `claude-fable-5`, unknown ids — is the 200K default.
The `(?![0-9])` guard is load-bearing: it is what stops a future `claude-opus-50` / `-55` (a
different major version) from inheriting a window it does not have, while keeping dated snapshots
like `claude-sonnet-5-20260630` at 1M. [^2] [^3]


^ATOM-1YN0-8FPW [desc:"A grep for hardcoded model ids in this repo is mostly .claude/chat_history transcripts and the rules TABLE itself — not code to update.", keywords: hardcoded_model_ids_across_the_repo should_I_update_old_model_ids chat_history_transcripts model_id_sweep_is_misleading, type: project, ocd: 2026-08-04, lmd: 2026-08-04]


Measured 2026-08-04: a sweep reporting "39 files / 154 hardcoded model ids" was dominated by
`.claude/chat_history/export-*.md` — TRANSCRIPTS, historical records that must never be edited —
plus `lib/context-limits.ts` itself, where old ids are legitimate mapping-table DATA. The genuine
targets of a model-id update are DEFAULTS and PINS, which are a small minority of any such count. [^4]


^ATOM-0V96-FZ9S [desc: "Adding a natively-1M model needs its family in BOTH context-limits.ts and the Rust mirror plus a test in each; never relax the (?![0-9]) boundary to catch it", keywords: adding_a_new_claude_model natively_1m_family context_limit_200k_vs_1m context-limits.ts context_limit_for_model rust_mirror NATIVE_1M_FAMILY_RE version_boundary_guard claude-opus-50_must_stay_200k both_implementations_must_change 1m_tag_substring model_window_wrong_after_adding_a_model, type: reference, ocd: 2026-10-20, lmd: 2026-10-20]

A new natively-1M model needs its family added to **both** implementations plus a test in each.

The two implementations are `lib/context-limits.ts` (`contextLimitForModel`) and
`rust-tools/aim-jsonl-reader/src/context.rs` (`context_limit_for_model`), which
carries an explicit MUST-match contract in its header.

**Never relax the `(?![0-9])` boundary** to catch one: that guard is what stops
a future `claude-opus-50` (major v50) from inheriting a window it does not have.

## See also

- [[model-context-window-classification]]
- [[server-oauth-token-continuity-design]] — the credential-side half. That page covers rotation,
  refresh and reauth (what the server does when a TOKEN expires); this one covers what it does
  when a MODEL's window is spent while the token is fine. The two beats are disjoint by design and
  meet only at the persisted tick stamp.

## Notes and lessons learned

[^2]: [id:ATOM-SI3Z-3UDU, status:valid, desc:"CC 2.1.219 made claude-opus-5 the default Opus; the family match was sonnet-5-only, so the bare id under-reported a 1M session as 200K.", keywords:"context_window_wrong_after_a_claude_code_upgrade new_model_silently_misclassified session_shows_200K_when_the_model_is_1M free_space_under-reported_5x", ocd:2026-08-04, lmd:2026-08-04] DO NOT assume the family list still covers every native-1M model after a Claude Code release, BECAUSE a new DEFAULT model can ship natively-1M under a BARE id and simply fall through to the 200K default with nothing failing. DO re-run `contextLimitForModel('<the-new-bare-id>')` on every CC upgrade. Measured 2026-08-04 (TRDD-9X2STNL2): CC 2.1.219 made `claude-opus-5` the default Opus with a native 1M window, the family match was `sonnet-5`-only, and the bare id returned 200000 — a 5x UNDER-report of free space.
[^3]: [id:ATOM-MQPS-QSWC, status:valid, desc:"The 1m tag short-circuits the family rule, so a test covering only the tagged id passes throughout the bug.", keywords:"test_passed_while_the_code_was_wrong tagged_id_hides_the_bare_id_gap which_input_shape_to_assert vacuous_model_window_test", ocd:2026-08-04, lmd:2026-08-04] DO NOT test a model-window rule with the `[1m]`-TAGGED id alone, BECAUSE the tag matches on rule 1 and returns 1M no matter what the family rule does — so the test stays green through a broken family match. DO assert the BARE id and the tagged id as separate cases. The tagged form is the one that appears most often in real JSONL, which is exactly why the common path stayed correct while the uncommon one was wrong and nothing failed.
[^4]: [id:ATOM-GZ6O-DGKR, status:valid, desc:"A raw model-id grep counts transcripts and mapping-table data as if they were pins to update.", keywords:"should_I_bulk_update_hardcoded_model_ids grep_count_is_misleading do_not_edit_chat_history_transcripts mapping_table_data_vs_a_pin", ocd:2026-08-04, lmd:2026-08-04] DO NOT bulk-update "hardcoded model ids" off a raw grep count, BECAUSE most hits are not code to change: transcripts under `.claude/chat_history/` are historical records that must never be edited, and `lib/context-limits.ts` is a rules TABLE where old ids are legitimate DATA. DO classify each hit as transcript / mapping-table-data / an actual default-or-pin before changing any of it.
[^1]: [id:ATOM-EGST-Y93Q, status:valid, desc:"09143c5a fixed TS+Rust but asserted TS-only; 3fc05688 added the Rust test. Each side's neuter reddens exactly one test.", keywords:"fix_landed_in_both_halves_but_the_test_only_in_one rust_mirror_can_drift_back unpinned_half_of_a_mirrored_rule assertion_on_one_side_only", ocd:2026-08-04, lmd:2026-08-04] DO NOT land a fix in both implementations while pinning it with a test in only ONE, BECAUSE the unpinned half then carries corrected behaviour with nothing holding it there and can drift back silently. DO add the assertion on both sides in the same change, and verify each side's neuter reddens exactly one test. Caught 2026-08-04: `09143c5a` fixed the TS and the Rust halves but asserted TS-only; `3fc05688` added the missing Rust case.
