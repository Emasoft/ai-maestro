# Verification of design/specs/oauth-rotation-and-chore-handover-spec.md

Date: 2026-09-24T08:41:36+0200

## BLOCKING FINDING — specgrep cannot parse this spec's ORH-N clauses (0 of 36)

`specgrep --design-dir design show ORH-1` -> `no spec record "ORH-1" under
.../design/specs`. `specgrep --design-dir design lint` -> `9 document(s), 274
record(s) — clean`, but ALL 274 parsed records come from 3-pillars-spec.md (87),
all-in-one-spec.md (59), governance-spec.md (48), role-plugins-spec.md (37),
scenario-tests-spec.md (43). ZERO come from oauth-rotation-and-chore-handover-spec.md.

Root cause (confirmed with `tldr structure`/`tldr body`, read-only, no Read/cat/sed/grep
used): specgrep's record grammar is the INLINE form used by 3-pillars-spec.md,
e.g. `` `3P-META-01` **name** — text `` as a single paragraph. This spec instead
declares each ORH-N as a markdown HEADING (`### ORH-1 — Server-first ownership...`)
followed by `- **Text.** / **Rationale.** / **Implementer side(s).** / **Status.**`
bullets. The spec's own frontmatter says this is deliberate: "Clause-ID style follows
design/specs/baseline-github-rulesets-spec.md" — and that sibling file ALSO has 0
specgrep-parsed records, so this is an established (if specgrep-invisible) convention,
not a one-off mistake.

**Consequence: neither `specgrep show <id>` nor `specgrep edit <id> --expect X --replace
Y` can be used on this file, for any id.** `specgrep edit ORH-1 --expect x --replace y`
-> `no spec record "ORH-1" under .../design/specs` (verified). The task's instruction
to "Read the spec only through specgrep ... Make every change with specgrep ... edit"
is therefore impossible to satisfy for this file's content. No git operations were
performed and Read/Edit/Write/cat/sed/grep were NOT used on the spec file; all reading
below was done with `tldr structure` / `tldr body` (line-ranged, byte-faithful).

**This card cannot be edited through the mandated tool.** Everything below is the full
verification (done) with exact required fixes recorded for whoever can apply them
(a human, or a future worker once specgrep gains heading-record support / the spec is
converted to the inline convention — both are decisions outside this task's scope).

## A. Quotes — character-for-character check

| # | Result |
|---|---|
| 1 "update the oauth rotation system as the janitor instruct" | PASS — exact match, line 48 |
| 2 "be sure to align with the janitor on the other decisions" | PASS — exact match, line 50 |
| 3 "...consult with the janitor to understand how to  align with it..." | **FAIL** — file has single space ("how to align"), checklist requires double space ("how to  align"). Exact location: line 54, `> understand how to align with it. the rotation should work seamless when` — needs one extra space inserted between "to" and "align". |
| 4-7 | PASS — all four relayed quotes match character-for-character (verified via reconstructed join of the blockquote lines) and all sit under the "### Relayed rulings (relayed by the janitor's maintainer, verbatim)" heading (lines 58-83), correctly labelled. |
| setup-token bullet | PASS — already labelled "this is a PARAPHRASE, not a verbatim owner quote" (line ~86-88). |

## B. Values — all PASS, exact matches found

- ORH-6 (M6) threshold table, lines 247-266: SWITCH_AT_5H 97, SWITCH_AT_7D 99, SAFE_5H 97,
  SAFE_7D 99, MIN_DWELL_S 60, LIVE_429_DEBOUNCE 2, ALT_429_DEBOUNCE 2, EXPIRY_GRACE_H 0.5,
  KEEPALIVE_AHEAD_H 6, SCOPED_SWITCH_AT 90, SCOPED_ACCOUNT_HEADROOM 90, ROTATE_HORIZON_MIN 15,
  LEARNED_CAP_MARGIN 5, EFFECTIVE_FLOOR_PCT 50 — all 14 values match exactly.
- ORH-3/M2 (line 187) + ORH-27/M2-bis (line 206): `lease_until = now + max(150s, 2.5 ×
  <cadence>)`; ONE dedicated lease-lock file (never the tick lock); lease decides,
  liveness advisory; "A compare-and-swap fallback was originally proposed ... it is
  now DROPPED as moot" — matches "NO compare-and-swap fallback". PASS.
- ORH-31/R2 (line 631): `<DATA>/global-state/janitor-capabilities.json` and
  `server-capabilities.json` — PASS, exact.
- ORH-9/M9 (line 324): primary latch — denial trips at once, 3 consecutive timeouts,
  600s cooldown on both sides — PASS, exact.
- ORH-19/V1 (line 401): vault `<DATA>/oauth-rotator/vault/slots-vault.json`, dir 0700
  + `.metadata_never_index`, file 0600, `tmutil addexclusion`, modes re-asserted on
  every write, `.bak`/`.sha256` sidecars — PASS, exact.
- ORH-21/V3 (line 431): `live_snapshot` entry replaces the `-livebak` keychain item —
  PASS, exact.
- ORH-2/M1 (line 118-140): interop measured on the primitive only — `rc 75` (python
  holder vs lockf acquirer) / `BlockingIOError` (lockf holder vs python acquirer) —
  PASS, exact.
- ORH-30/R1 (line 615): "The janitor daemon stays resident while the server owns
  every chore" — PASS.
- ORH-32/R3 (line 646): "Removing the server's flag releases every lease it holds
  explicitly" — PASS.
- ORH-33/R4 (line 658): `rotation-policy.json` is the single source; `ROTATOR_*` env
  vars ignored on both sides outside tests — PASS.
- ORH-28/M6 (line 280): threshold table read at the start of EVERY tick from
  `<DATA>/oauth-rotator/rotation-policy.json` — PASS (the read-cadence/file half;
  see status finding below for the other half of this same clause).

## C. Status corrections — 4 clauses need PROPOSED, all currently mis-marked AGREED

All four below are single clauses that BUNDLE agreed and never-agreed text — each
needs its status field SPLIT (the base rule stays AGREED, the named sentence/fact
becomes PROPOSED), per the checklist's own instruction ("If a clause mixes agreed
and unagreed text, split the status inside it").

1. **ORH-10 — Live-to-vault mirror (M8)**, lines 371-395, `- **Status.** AGREED.`
   (line ~394). The base mirroring rule may stay AGREED, but the sentence "Three edge
   cases apply. If reading the live credential fails at switch time, the switch
   proceeds anyway and the failure is logged ... A `null` `expiresAt` is never
   treated as 'newer' unless ... The mirror writes only into vault entries that
   already EXIST" (the M8 edge cases: switch-proceeds-on-failed-read, the
   null-expiresAt rule, existing-slots-only) must be marked **PROPOSED** — never put
   to the janitor.

2. **ORH-13 — Scoped rotate-away trigger (D3)**, lines 509-526, `- **Status.**
   AGREED.` (line ~525). The base trigger formula may stay AGREED, but the sentence
   "The `/model` fallback detector calls the SAME gate function, but with different
   parameters: `require_active=True`, a true 100% trigger (not `SCOPED_SWITCH_AT`),
   and a sibling-headroom check" (the D3 precision note about the `/model` detector's
   parameters) must be marked **PROPOSED**.

3. **ORH-28 — One threshold table: read cadence, file, and fallback logging (M6)**,
   lines 280-293, `- **Status.** AGREED.` (line ~292). The read-cadence/file-location
   half may stay AGREED, but the sentence "If the file is missing or corrupt, both
   sides fall back to the built-in defaults (ORH-6) AND log loudly on every tick
   until the file is fixed" must be marked **PROPOSED**.

4. **ORH-34 — Verification standard (VER-1)**, lines 671-687, `- **Status.**
   AGREED.` (line ~686). The general "every change ships with a test" / "one real
   end-to-end switch" standard may stay AGREED, but the sentence "A clause in this
   spec is not 'implemented' until its side's test exists and the relevant
   end-to-end proof has been observed" must be marked **PROPOSED**.

Already-correct (no action needed): **ORH-24, ORH-25, ORH-26, ORH-36** are all
`- **Status.** OPEN` — confirmed at lines 172, 182, ~184, 370. Matches the
checklist's "ORH-24/25/26/36 stay OPEN."

## Tool checks

- `specgrep --design-dir design lint` -> `9 document(s), 274 record(s) — clean`, exit 0.
- `specgrep --design-dir design validate` -> same, exit 0.
- `specgrep --design-dir design show ORH-1` -> `no spec record "ORH-1" ...`, exit 1
  — **confirms the ORH records are NOT parsed** (the explicit check the task asked
  for came back negative).

## Frontmatter / `updated:`

Not bumped — no edit was applied to the file (specgrep refuses every edit attempt;
Read/Edit/Write/cat/sed were correctly not used as a workaround). If a human or a
future worker applies the 5 fixes above through a capable tool, `updated:` should be
bumped to that edit's own timestamp then.

## Summary of required fixes (for the eventual editor)

1. Line 54: insert one space — `how to align` -> `how to  align`.
2. ORH-10 (M8): split status — edge-case sentence -> PROPOSED.
3. ORH-13 (D3): split status — `/model` parameters sentence -> PROPOSED.
4. ORH-28 (M6): split status — fallback-logging sentence -> PROPOSED.
5. ORH-34 (VER-1): split status — "not implemented until" sentence -> PROPOSED.

None of these could be applied: specgrep has zero records for this file (root cause
above), and Edit/Write/sed/cat/Read on the spec were out of scope per the task's
explicit tool restriction.
