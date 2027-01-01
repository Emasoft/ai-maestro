# Cards repair 2026-10-06

All card writes went through `trddgrep --design-dir ~/ai-maestro/design`. No git writes, no `new`, no moves.

## Part 1 - dedup by subject (read-only)

| New card | Existing | Verdict | Evidence |
|---|---|---|---|
| 8I77XISF (#169 five ungated write verbs) | 37LX5NKO (archived, cancelled) | DISTINCT | 37LX5NKO concerned --design-dir lifting the gate; its premise was refuted (stale wrapper, verb misdetection, fixed by 9c07ffcc2). It only mentions the five ungated verbs in passing as a severity argument. 8I77XISF is the owner policy call (a) vs (b) on gating them. Older card is terminal anyway. |
| 1YI3IKYU (#120 maintainer asks) | WLWHVMKT (todo, external-workdir-adoption) | OVERLAP | WLWHVMKT covers the validateCwd / external-workdir subject (cites maintainer-agent#27 and rules-seed files) but not issue 120 and never mentions copy-vs-symlink. 1YI3IKYU's live ask is the 2.1.284 rules-seeding copy-or-symlink check, which WLWHVMKT does not track. |
| S1AWES1V (#44 fleet CPV pipeline umbrella) | 903b7a20 (todo, overnight-fleet-readiness) | OVERLAP (mention only) | 903b7a20 lists "#44 plugin publish -> CPV canonical" at lines 401 and 527 as one residual among 16 open issues; it is a campaign ledger, not the eleven-plugin row table. |
| 0QC40GBG (#107 frozen CLI in skills) | BRRJK57P (todo) | DISTINCT (mention only) | BRRJK57P mentions "the ai-maestro#107 shape" at line 3021 and sweeps R23 per plugin in its ledger; it carries none of 0QC40GBG's three asks (versioned R23 file, inheritable wording, janitor report). |
| FNF7I0V6 (#68 janitor gaps) | SB5I53K1 (planned), KCRMSNL7 (blocked) | OVERLAP | SB5I53K1 is the fleet stop/restart verb, it cites #68 only as its hold precondition. KCRMSNL7 absorbs the continuity family and lists #68 in external-refs. Neither carries the surviving asks: turn-layer provenance contract and a server interrupt primitive. |

DUPLICATES: none. No append was made in Part 1 and no new card needs removal.

## Part 2 - proposal body scan (11 cards)

Scanned all 11 for home paths, usernames, emails, hostnames, tokens/keys/passwords and 32+ character strings: zero hits. The `security` hits were `task-type: security` frontmatter only. No secret was found.

Imperative text copied from an issue thread that an agent could read as authoritative (flag count 4):

- S1AWES1V:22: "the four hand-apply workarounds ... must not be applied by hand" and "Re-baseline pins to an immutable tag; do not un-pin."
- N02MQWBA:22: "do not change that count" (PREDEFINED_ROLE_PLUGIN_NAMES) and "say which ask needs a hub answer and it goes to the front".
- 1YI3IKYU:22: "no MANAGER doc change is needed either way".
- 0QC40GBG:20: "direct server API calls are forbidden for agents; plugins must instruct in their SKILLS ..." (restates the USER iron rule as card text).

Not flagged but worth noting: X2TO8B7C:22 says the thread cites a card id RGAQCQN6 that does not exist in this repo (a phantom reference, correctly disclosed).

## Part 3 - P9Y1TE0W (#59) premise

The card's premise is stale in the opposite direction from what its Problem text suggests. Verified in code:

- `lib/trdd-watchdog.ts` header (lines 1-30) and body (lines 333-390): computes the D3 objective floor, and the 3P-ZON-11 block derives the floor from the changed paths of `implementation-commits` (`pathFloor`, `changedPaths`), emitting MANDATE-FORGED and MANDATE-BELOW-OBJECTIVE-FLOOR.
- `lib/trdd-watchdog-scheduler.ts` (6 h interval, env `AIM_TRDD_WATCHDOG_INTERVAL_MS`, 0 disables), started from `server.mjs:2203-2204`.
- `package.json` also has `trdd:watchdog`.
- Memory page `.claude/project/memory/trdd-d4-watchdog.md` atom I9YN-ZA5N confirms the split: doctor = declared-field steps 3-6, watchdog = D3 floor + commit-diff tier.
- Only `lib/trdd-doctor.ts:1444` MANDATE-FORGED remains declared-versus-declared.

Actions: appended a CORRECTION paragraph under `## Problem`; `priority 0` and `severity high` both accepted; appended the acceptance box about `mandated-by` legality (seen on SZZTVPJF) under `## Acceptance`. Recommend the owner narrow or re-scope this card, since asks (1) to (3) look delivered.

## Part 4 - plan items

(a) Correction line appended to OYWFHTKU, KQRUBOVV, NPAEP3QJ, 9KPN1FOJ. None had a Correction heading, so `--create` added `## Correction` to each (all four are non-terminal proposals).

(b) 2UPK4XZG:
- Two #158 acceptance boxes appended. REFUSAL (2x, verbatim): `trddgrep: no section named "Acceptance"; existing sections: ## Body, ## Approval log - pass --create to add it` (the card's Acceptance is a `###` heading, which append does not see). Re-ran the appends under `## Body` instead; both accepted, so the boxes sit at the end of Body, after "What this is NOT".
- `set 2UPK4XZG eht []` accepted.
- 9KPN1FOJ: `derived false` accepted; `derived-kind` and `parent-trdd` accepted but with an EMPTY value (the keys remain, with no value; `set` has no unset verb); `set relevant [TRDD-2UPK4XZG]` accepted literally as a new field named `relevant` (the corpus field is `relevant-rules`, which holds PRRD rule numbers, so the instruction's field name was taken as written). Review whether to drop the `relevant` key.

(c) OYWFHTKU: option box appended; the card had no Acceptance heading so `--create` added `## Acceptance`.

## Part 5 - issues #76, #64, #43, #133, #77 (read only, nothing written)

| # | Class | Basis |
|---|---|---|
| 76 | LIKELY-RESOLVED on the hub side | Hub comment 2026-08-21T19:55Z: COS is tracking the verb gaps, "No hub action is owed"; ask is for COS to name a verb blocked on a hub decision. Related #64 re-verification found 0 of 7 residuals unbuilt. Residual list belongs to COS. |
| 64 | LIKELY-RESOLVED | Hub comment 2026-08-21T19:57Z: all 7 residuals re-verified against source, "0 of 7 unbuilt". |
| 43 | LIKELY-RESOLVED (small residual) | Hub comment 2026-08-21T19:57Z: 46 of 47 scripts byte-identical on PATH; only `aimaestro-check-decoupling.sh` not installed. Still owed: the live round-trip run by the operational MANAGER (comment 2026-07-23). |
| 133 | LIKELY-RESOLVED (server side) | Hub comments 2026-08-08T10:10Z and 2026-08-21T19:56Z: server chain complete and deployed; open only for the COS live round-trip confirmation (TRDD-6SL6UY6N at testing). |
| 77 | LIKELY-RESOLVED on the hub side | Hub comment 2026-08-21T19:55Z: Q1/Q2 answered, "No hub action is owed"; the ORCHESTRATOR's own #24 (blocked on #46) and #26 parse-half remain theirs. |

None is STILL-ACTIONABLE for the hub by the latest comments.

## Validate

`trddgrep validate` rc=1, output in `/private/tmp/claude-501/-Users-USER-ai-maestro/dc08e870-28cc-46f5-a017-231467a9c059/scratchpad/v.txt` (10 findings). None touches a card I edited (8I77XISF, P9Y1TE0W, OYWFHTKU, KQRUBOVV, NPAEP3QJ, 9KPN1FOJ, 2UPK4XZG appear nowhere). Findings: 3 legacy-refused-folder WARN (corpus), 4 MANDATE-FORGED ERRORs on the archived originals 2KSHY3TO, Z96M8H7D, W029KGVC, JATF9GE4 (frozen, the subject of OYWFHTKU option box), 4 BODY-STATE-CLAIM WARNs on old archived cards, and GRAPH-UNCLAIMED WARN on W029KGVC ("declares derived, but no parent lists it"). I could not tell whether the W029KGVC warning pre-dates my `eht []` edit on 2UPK4XZG; the parent's eht listed 9KPN1FOJ, not W029KGVC, so it was most likely already present.
