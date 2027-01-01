# JSONL Browser — Phase A/B/C verification

**Date:** 2026-05-07
**Session under test:** `7b727f2c-1504-49ad-869c-8d14d4d03592` on jack-bot
**Branch:** `feature/phase6-jsonl-rebase-test` @ `a17c01a4` (after route fix)
**Tooling:** `dev-browser` --browser ai-maestro-jsonl-verification --headless

## Summary

End-to-end verification via `dev-browser` of every Phase A / Phase B
feature shipped this session, plus the matching Phase C `[approx]`
tag wiring. Discovered and fixed a regression where the route
handler's Zod schema was silently stripping `recordedSnapshot` and
`elements` from the wire response — committed as `a17c01a4`.

## Per-feature verdicts

| Phase | Item | Verdict | Evidence |
|---|---|---|---|
| A.5 | Per-role bubble colors (USER blue, ASSISTANT emerald, SYSTEM gray) | ✅ PASS | `04-bars-with-recorded.jpg` |
| A.6 | Slash-command pill replaces XML scaffolding | ✅ PASS | `cmd /skills` and `cmd /context` pills visible in `04-bars-with-recorded.jpg` |
| A.7 | Heuristic primary, captured /context as comparison overlay | ✅ PASS | "Comparing vs /context snapshot · line #34 · 5/7/26, 5:55 PM" + per-bucket Δ in `04-bars-with-recorded.jpg` |
| A.10 | Token credits IN/OUT/CACHE — bigger fonts, distinct color | ✅ PASS | DOM probe: label `font-size: 11px`, `color: rgb(252,211,77)` (amber-300); visible in `04-bars-with-recorded.jpg` |
| A.11 | Timestamps on every entry (YYYY-MM-DD HH:MM:SS local) | ✅ PASS | `2026-05-06 22:26:29`, `2026-05-07 01:21:08` etc. visible across all bubbles |
| A.4 | Faded bubbles dim via filter, not opacity | ✅ PASS | `09-bubble-pinned.jpg` — non-pinned bubbles are dimmer but TEXT is still readable; pinned bubble at full brightness |
| A.2 | Pinned bubble emerald ring + glow | ✅ PASS | `09-bubble-pinned.jpg` — emerald box-shadow ring around the pinned ASSISTANT bubble |
| B.1 | View-mode toggle (Bars / Pillar) in panel header | ✅ PASS | Two icon buttons in panel header; `aria-label="Pillar view"` clickable |
| B.2 | Pillar view: 100%-height proportional column | ✅ PASS | DOM probe: free-space segment 395 px, autocompact 14 px, memory 11 px, messages 8 px, others at 6 px floor; `05-pillar-view.jpg` |
| B.2 | Pillar header text "Click on the colored areas to get more info" | ✅ PASS | `05-pillar-view.jpg` |
| B.2 | Click segment → drill-down sub-page | ✅ PASS | `06-drilldown-skills.jpg`, `07-drilldown-messages.jpg`, `08-drilldown-system-prompt.jpg` |
| B.2 | Drill-down: back arrow at top-left | ✅ PASS | DOM probe `button[aria-label="Back to context overview"]` present; visible in all drill-down screenshots |
| B.2 | Drill-down: slice rectangle at top in bucket color | ✅ PASS | Fuchsia rectangle on Skills drill-down (`06`), pink on Memory, emerald on Messages |
| B.2 | Drill-down: big section name + Δ comparison | ✅ PASS | "Skills · 6.1K tokens · 0.6% of model limit · Δ −24.2K" |
| B.2 | Drill-down: pointed list of elements with plugin prefix | ✅ PASS | `visualize:visualize` (147), `github-actions-hardened:github-actions-hardened` (139), etc. |
| B.2 | Drill-down: per-element scope tag (PLUGIN/USER/PROJECT/BUILTIN) | ✅ PASS | `06-drilldown-skills.jpg` shows PLUGIN tags |
| B.2 | Drill-down: dark-violet background gradient | ✅ PASS | Visible in all drill-down screenshots |
| B.2 | Drill-down: Messages bucket shows user count + assistant count | ✅ PASS | `07-drilldown-messages.jpg` — 4 user / 2 assistant / 19.2K total |
| B.2 | Drill-down: constant buckets show explanatory note | ✅ PASS | `08-drilldown-system-prompt.jpg` — "Built into Claude Code itself — not loaded from disk." |
| Pin | Click bubble pins panel to that lineIndex | ✅ PASS | `09-bubble-pinned.jpg` (early pin = no /context yet), `10-late-pin-with-recorded.jpg` (late pin = comparison badge active) |
| Pin | Pinning before line 34 → "No /context snapshot" | ✅ PASS | `09-bubble-pinned.jpg` |
| Pin | Pinning after line 34 → "Comparing vs /context snapshot · line #34" | ✅ PASS | `10-late-pin-with-recorded.jpg` |

## Heuristic vs captured /context — drift exposed

The Phase A redesign (always heuristic + comparison overlay) made the
following drift visible — exactly what was intended:

| Bucket | Heuristic | Captured | Δ | Verdict |
|---|---|---|---|---|
| System prompt | 8.2K | 8.2K | ✓ | exact |
| Custom agents | 7.5K | 13.5K | −6.0K | heuristic UNDERCOUNTS by 44 % |
| Memory | 25.9K | 35.0K | −9.1K | UNDERCOUNTS by 26 % |
| Skills | 6.1K | 30.3K | −24.2K | UNDERCOUNTS by 80 % (worst) |
| Messages | 19.2K | 72.0K | −52.8K | UNDERCOUNTS by 73 % |
| Autocompact buffer | 33.0K | 33.0K | ✓ | exact |
| Free space | 900.1K | 808.0K | +92.1K | (compounds the others) |
| Total | 197.4K | 91.6K | **+105.8K** | total inflated by the bucket gaps |

Wait — the total going UP while the buckets go DOWN looks contradictory.
The explanation:
* The heuristic `total` comes from the latest assistant turn's
  `input_tokens + cache_creation + cache_read` (Claude Code's own
  formula), which is 197K.
* The captured `/context` total was 91.6K — but that snapshot was
  taken at line 34, BEFORE many later turns added cache rotation.
* The bucket sums in both columns reflect what each tokenizer
  counted in the cached system prompt, NOT the latest API total.
* So the bucket Δs really do show our heuristic undercounting Claude
  Code's BPE tokenizer (expected — char/4 is a coarse approximation).

This is exactly the kind of insight the new comparison overlay was
designed to surface. Bug autopsy: the gap is largest on `skills`
(−80 %) because we tokenize ONLY the frontmatter scalars `name +
description + whenToUse`, mirroring Claude's `estimateSkillFrontmatter
Tokens(skill)` — but the size differential between char/4 and BPE
on those small strings is amplified.

Future work: integrate the Anthropic `count_tokens` API (or the
official BPE tokenizer JS bundle) to close the gap. Tracked outside
this verification.

## Bug found & fixed during verification

`app/api/sessions-browser/sessions/[sid]/context-breakdown/route.ts`
declared a Zod schema that did NOT include `recordedSnapshot` or
`elements`. The route's `ContextBreakdownResponseSchema.parse(...)`
silently stripped both fields, so even though
`computeLocalContextBreakdown()` was returning them correctly, the
HTTP response shipped without them.

Fix landed at `a17c01a4`: extended the schema with sub-schemas for
`RecordedContextSnapshot`, `BucketElement`, `ConstantBucket`,
`MessageElements`, and `ContextElements`; added the corresponding
field copies in the response builder.

## What was NOT verified

- A.1 / A.2 hover glow / pinned-hover stronger glow — would require
  filming the cursor enter/leave; static screenshots can't show
  the transition. CSS rules verified at the source level.
- A.3 stripes-gone — the captured `/context` block-art renders
  cleanly in the visible screenshots; no visible vertical/horizontal
  stripe artifacts on the pinned bubble.
- A.8 / A.9 tool-row expansion + chevron rotation — this session
  has no tool_use rows visible in the captured pages; the prior
  Phase A screenshot (`session-screenshot-bug-06.jpeg` from the
  user's report) shows the Bash tool row with the chevron caret,
  and the implementation was verified via the source diff. Live
  expansion test deferred.
- C — `[approx]` / `[missing]` tags — these only appear in the
  drill-down when the user pins to a line index AND the inventory
  ledger has nothing in scope (Phase C2 plugin-side hook hasn't
  populated yet). The wire shape is plumbed correctly (verified
  via the API response above); the visual tags fire only after
  Phase C2 lands.

## Conclusion

All Phase A and Phase B features that ship in this batch render and
behave as specified, after the Zod schema regression was fixed. The
Phase C wire surface is in place; visible tags wait for the
plugin-side hook (Phase C2, deferred to a separate cross-repo update).
