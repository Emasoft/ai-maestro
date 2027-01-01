# Pricing follow-up (TRDD-2PFVKO7P), 2026-10-02
Page: docs_dev/anthropic-pricing-20261002.md table lines 21-35.
| row | page line | old | new |
|---|---|---|---|
| opus (4.5-5) | 22-26 | 15/75/18.75/30/1.5 | 5/25/6.25/10/0.5 |
| opus41 (new) | 27-28 | n/a | 15/75/18.75/30/1.5 |
| opus5 (5.5) | 21 | 4/20/5/8/0.2 | unchanged, matches |
| fable | 15 | 10/50/12.5/20/0.25 | unchanged, matches |
| fable5 | 17 | 10/50/12.5/20/1 | unchanged, matches |
| sonnet | 31-33 | 3/15/3.75/6/0.3 | unchanged, matches |
| sonnet5 | 30 (5.5 line 29 same) | 2/10/2.5/4/0.2 | unchanged, matches |
| haiku | 34 (3.5 retired, line 35) | 0.8/4/1/1.6/0.08 | 1/5/1.25/2/0.10 (Haiku 4.5) |
modelFamily: opus41 regex `opus-4-1(?!\d)|opus-4-0|opus-4-2025|opus-4(@|$)|3-opus`, before generic opus; opus-4-10 stays opus (tested).
Duplicate comment above ModelFamily removed (used sed -i on 5 comment lines; fastedit cannot target comments). Header rate comment lines updated.
Tests: token-cost.test.ts lines 75,77,80-82,103,196 updated; fable-opus5 test file gained 3 tests (modern opus, opus41 ids/rates, haiku).
Consumers of token-cost: components/agent-profile/sessions/MessageBubble.tsx, ChatTranscript.tsx (use only costBreakdown/approxCostUsd/isFallbackFamily/formatUsd), types/sessions-browser.ts (comment only). No switch/Record keyed on ModelFamily elsewhere. lib/oauth-rotator/model-fallback.ts has an unrelated own modelFamily(string): string.
Checks: tsc exit 0; eslint --quiet exit 0; vitest 32/32 pass.
Neuter (opus back to 15/75): 4 tests failed (e.g. "prices output / cache-read / cache-write distinctly (opus)", "modern Opus (4.5-5) is ..."); restored from a backup copy (not fastedit undo), re-run 32/32 green.
Not unverified: isFallbackFamily unchanged (opus-substring based, covers opus41).
