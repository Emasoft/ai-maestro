# worker-1 — backburner Acceptance-box backfill

7 cards, 7 `## Acceptance` sections added, all boxes `- [ ]` (unchecked).

## TRDD-f1d89143 (bearer-downstream-deep-validate)
7 boxes added. Card already had a prose "## Acceptance criteria" list plus a
"## Test plan" — boxes derived from both, placed in a new `## Acceptance`
section right before `## Approval`. No flags.

## TRDD-N1FYP2AW (scenario-runner-token-architecture)
7 boxes added, derived from §7 (Verification plan) and the Phase 2/3 plan.
Large 375-line card; Acceptance section placed immediately before
`## Approval log`. No flags.

## TRDD-OZZB3DJA (janitor-to-server-migration)
6 boxes added. Card had a prose "## Acceptance (when built)" list — converted
in place to `## Acceptance` with checkboxes. No flags.

## TRDD-B6XN2VKD (block-claude-exec-from-agent-shells)
7 boxes added, derived from the "Open questions" and "Verification" sections.
No `## Approval log` section exists in this card; Acceptance appended at the
end. No flags.

## TRDD-1GGQ4HWY (server-oauth-manager-rotate-refresh-reauth)
6 boxes added, derived from the Verification section and the still-open Phase F
/ janitor#82 items named in the STATE block. Placed before `## Approval log`.
**Flag:** none structural, but note for the reader — this card's STATE block
already documents that the rotator is LIVE against the real credential; the
last acceptance box (human confirmation of ROTATE/REAUTH) is inherently
higher-risk than the others and should be read with that in mind before
anyone executes it.

## TRDD-9HVPW12Z (governance-request-route-still-password-gated)
7 boxes added, derived from the Proposed fix and Verification sections.
No flags.

## TRDD-ZKQ38TSG (per-chore-last-run-stamps-for-the-janitor)
7 boxes added, derived from the design-question options and Verification
section. No flags.

## General flags across all 7
- No card's prose contradicted its `column: backburner`.
- No pre-existing checkbox-shaped bullets found outside the new Acceptance
  sections.
- No `blocked-by:` fields present on any of the 7 cards (none to check for
  staleness).
