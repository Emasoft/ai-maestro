---
name: trdd-doctor-lint-rules
description: "why does trddgrep validate warn on a card / why does trddgrep validate NOT warn on a card / trdd-doctor warns STALE-COLUMN on my card / STALE-COLUMN does not warn on a check mark DONE / STALE-COLUMN reads-as-finished check / open card STATE says ✅ DONE but no warning / what does trdd-doctor check and deliberately ignore / trdd-doctor lint rule is a dead regex / leading word boundary never matches an emoji / should I revive the check-mark alternatives in the doctor / STATE_DONE_UPPER and STATE_DONE_ANYCASE patterns / a doctor warning that never fires / why was a trdd-doctor alternative deleted instead of revived / which doctor rules are judgement calls not bugs / trdd-doctor false positive on an open card"
ocd: 2026-10-16
lmd: 2026-10-16
publish-globally: false
metadata:
  node_type: memory
  type: project
  tier: component
---

# trdd-doctor-lint-rules


^ATOM-ZNJX-XHO7 [desc: "STALE-COLUMN does not warn on ✅ DONE in an open card STATE (check-mark alternatives deleted on purpose, not a bug)", keywords: STALE-COLUMN_no_warning_on_check_mark ✅_DONE_open_card_STATE reads_as_finished_check STATE_DONE_UPPER STATE_DONE_ANYCASE trdd-doctor_dead_regex_alternatives leading_word_boundary_non-word_emoji H18PO5YJ_P0_LANDED MN0Q1IA2_table_rows HW72YBZW TRDD-6AJ337ZA, trdd: TRDD-6AJ337ZA, ocd: 2026-10-16, lmd: 2026-10-16]

The STALE-COLUMN "reads as finished" check in `lib/trdd-doctor.ts` (`STATE_DONE_UPPER` / `STATE_DONE_ANYCASE`) deliberately has NO check-mark alternatives. They were dead code: a leading `\b` cannot match before a non-word character such as the check-mark emoji, so they never fired. They were deleted rather than revived (TRDD-6AJ337ZA, commit 3e7e2749a). The tests pin that "✅ DONE" in an open card's STATE does NOT warn.

Why this is a judgement and not an oversight: in a 2026-10-16 scan of the first 1200 characters after each STATE heading, 3 open cards used the check mark (one clear finished-sub-step marker, H18PO5YJ "✅ P0 LANDED"; table rows in MN0Q1IA2; prose in HW72YBZW), and none was followed by DONE, COMPLETE or SHIPPED. So reviving risks a warning on any open card that marks a finished sub-step "✅ Done"; none exists today (n=0), which makes this a risk judgement, not an observed false positive. Terminal cards close with a broad vocabulary.

CORRECTION: the archived card's DECISION note cites the ids HW72YBZE, MN0Q1IAx and H18PO5Y. Those are WRONG: a print slice truncated them and they were then completed by guess. The real ids are HW72YBZW, MN0Q1IA2 and H18PO5YJ. The archived card is immutable (TRDD-MQE5D28T D8), so this note is the correction's home. The general lesson (never complete a truncated id by guessing) now lives in USER scope, in the debugging-methodology page on citation traps. [^1] [^2]


## See also

- [[pillar-tooling-scale-and-index]]

## Notes and lessons learned

[^1]: [keywords: truncated_id print_slice guessed_id cite_id id_completed_by_guess find_-iname_prefix frozen_card_wrong_id HW72YBZE MN0Q1IAx H18PO5Y, ocd: 2026-10-16, lmd: 2026-10-16, id: ATOM-YM04-E4CO, status: valid] DO NOT complete an id that a print slice truncated by guessing its missing characters, BECAUSE three guessed ids entered a frozen card. DO resolve every id with find -iname on the printed prefix before citing it (also generalised in USER methodology scope).
[^2]: [id: ATOM-0UGJ-MG23, status: valid, supersedes: ATOM-ZNJX-XHO7, keywords: "STALE-COLUMN_check_mark_claim_overstated no_open_card_ever_seen_with_check_mark_DONE absence_claim_scope 2026-10-16_scan_first_1200_characters_after_STATE_heading risk_judgement_not_observed_false_positive H18PO5YJ MN0Q1IA2 HW72YBZW open_cards_use_check_mark_for_sub-steps reviving_check_mark_alternatives_warns n=0_observed", ocd: 2026-10-16, lmd: 2026-10-16] DO NOT state that no open card was ever seen with a check mark followed by DONE, COMPLETE or SHIPPED, BECAUSE only a 2026-10-16 scan of the first 1200 characters after each STATE heading backs it: 3 open cards use the check mark (H18PO5YJ, MN0Q1IA2, HW72YBZW) and none is followed by those words (n=0). DO call reviving the alternatives a risk judgement, not an observed false positive. SUPERSEDED BODY: The STALE-COLUMN "reads as finished" check in `lib/trdd-doctor.ts` (`STATE_DONE_UPPER` / `STATE_DONE_ANYCASE`) deliberately has NO check-mark alternatives. They were dead code: a leading `\b` cannot match before a non-word character such as the check-mark emoji, so they never fired. They were deleted rather than revived (TRDD-6AJ337ZA, commit 3e7e2749a). The tests pin that "✅ DONE" in an open card's STATE does NOT warn. Why this is a judgement and not an oversight: open cards use the check mark for finished sub-steps or table rows (clearest case H18PO5YJ, "✅ P0 LANDED"; MN0Q1IA2 uses it in table rows), while terminal cards close with a broad vocabulary. No open card was ever seen carrying a check mark followed by DONE, COMPLETE or SHIPPED. Reviving the alternatives would warn on legitimate sub-step markers. CORRECTION: the archived card's DECISION note cites the ids HW72YBZE, MN0Q1IAx and H18PO5Y. Those are WRONG: a print slice truncated them and they were then completed by guess. The real ids are HW72YBZW, MN0Q1IA2 and H18PO5YJ. The archived card is immutable (TRDD-MQE5D28T D8), so this note is the correction's home.
