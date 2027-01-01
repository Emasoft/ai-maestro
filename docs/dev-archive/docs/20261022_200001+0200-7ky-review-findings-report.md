# 7KY review findings
1. implementation-commits reordered oldest-first (21 shas, same set). Dates:
2026-10-21T18:56:18+02:00 b48085869
2026-10-21T20:16:25+02:00 32998e611
2026-10-21T20:21:50+02:00 77f1132e5
2026-10-21T23:10:39+02:00 88e9882b5
2026-10-21T23:31:58+02:00 374978145
2026-10-21T23:56:23+02:00 ea8387cf4
2026-10-21T23:56:30+02:00 dd36b03c9
2026-10-22T00:31:19+02:00 d73bba861
2026-10-22T00:38:50+02:00 48de2330c
2026-10-22T00:39:12+02:00 1cbe9820b
2026-10-22T15:40:49+02:00 e5971952e
2026-10-22T15:48:08+02:00 1a643a295
2026-10-22T15:58:11+02:00 6d64e0aac
2026-10-22T16:03:16+02:00 29aeeea38
2026-10-22T16:07:49+02:00 47b300c80
2026-10-22T16:11:47+02:00 48a9a61c3
2026-10-22T16:15:03+02:00 78d23caac
2026-10-22T17:57:49+02:00 59d2c7d2a
2026-10-22T18:56:57+02:00 a1b64c8b6
2026-10-22T18:57:14+02:00 5624c0d58
2026-10-22T19:33:09+02:00 eab736c60
2. STATE bullet 1: "Full yarn test at 778f36eef:" -> "Full yarn test on the 778f36eef working tree (unrelated uncommitted changes present):".
3. 0b: card EXISTS (S4CJ7CSY, "the absorbed version-update beat writes one durable line per run...", backburner). Rewrote "0b" -> "0b (TRDD-S4CJ7CSY)".
4. Open risks: (c) :1079 -> "scripts/trddgrep.mjs, index-verify --repair catch block, foreign-builder branch under takeOver". (e) "about line 1085" -> message beginning "the index changed while it was being taken over"; "about lines 1810-1811" -> "the --take-over-foreign HAZARD paragraph of the index-verify help text"; "the 1079 message" -> "the message cited in (c)". Note: the 1079 locator was stale (line 1079 is now the busy-takeover console.error; the takeOver message is at 1086), and (e) now says the message cited in (c) no longer carries ai-maestro advice while the same message does at 1086: pre-existing contradiction, not resolved here.
5. Item 8g restored to the given original text (finally at index-db.ts:862-868).
6. updated bumped on 7KY62GNB (trddgrep edit does not bump; set explicitly) and 65ECACCW.
Validate: rc=1 (/tmp/v3.txt), 0 findings naming 7KY62GNB or 65ECACCW.
