# worker-3 — planned cards, lines 17-25 of /tmp/nobox.tsv

All 9 cards existed and were edited in place (Edit tool only). Each got a new `## Acceptance`
section, boxes all `- [ ]` (unchecked, per contract — no ticking, even where evidence shows the
work landed). `updated:` bumped to `2026-08-16T16:49:08+0200` (read via `date`, pasted).

## TRDD-A6D93B9C — route-cli-mutations-through-api
- 7 boxes added, derived from the existing "## Acceptance criteria" prose bullets.
- No flag. Column `planned` matches prose (proposal, unimplemented).

## TRDD-QXRWQ232 — bootstrap-codex-marketplace-manifest
- 4 boxes added, derived from Verification section.
- **FLAG — looks mostly already done.** Verified `ensureCustomClientMarketplace` and
  `ensureRoleClientMarketplace` exist and are wired in `services/plugin-storage-service.ts`
  (lines 220, 256, 890, 1034) — the bootstrap-if-missing half the card asks for is landed. Only
  the path-migration half (step 1, `.agents/plugins/marketplace.json`) remains, explicitly
  deferred by the card's own Approval log pending a live Codex CLI. Card stays `planned`
  correctly (real external blocker), but a human should confirm whether to split off the done
  part.

## TRDD-X8R2HP9D — sudo-mint-rate-limit
- 6 boxes added, derived from Verification section + STATE block.
- **FLAG — looks already done.** `implementation-commits: [916f7f30]` verified via `git show`:
  commit exists, message confirms both options (reset-on-success + per-subject bucket) landed.
  STATE block says "DONE, both options. Awaiting human-review only." Card sits in `planned`
  though the work is complete pending review — a human-review sign-off would normally move this
  further along the pipeline.

## TRDD-0KMDJVON — enforce-r31-incomplete-team-freeze
- 7 boxes added, derived from the Verification (all-negative) section.
- No flag. Verified `freezeIncompleteTeam` / `isTeamComplete` do NOT exist anywhere in
  lib/services/app — genuinely unimplemented, matches `planned`.

## TRDD-HGE9T6VT — authentication-is-substituting-for-authorization
- 6 boxes added, derived from Verification + Proposed change sections.
- **FLAG — partially done, mixed state.** STATE block says step 1 (add `authorize()` to the two
  headless handlers) is DONE via commit `6dcc57fd` (TRDD-BF3JN4TL). Step 2 (drive headless from
  the same declarative table as full mode, fail-closed) is explicitly the remaining NEXT ACTION.
  Left the corresponding box unchecked per contract but noted the commit in the box text so a
  reviewer can verify and tick it.

## TRDD-FZRTRCGL — package-manager-safety-knob-disabled
- 4 boxes added, derived from the Verification section + the finding's proposed fix.
- No flag. Verified no `.npmrc` exists at repo root — finding still stands, matches `planned`.

## TRDD-OC9ELGSO — tailscale-https-webauthn-cross-device
- 5 boxes added, derived from the Phases (P1-P4) + Verification sections.
- No flag. STATE block explicitly says "no code has been written for it" — matches `planned`.

## TRDD-40CUZA1Z — unified-cross-host-sidebar
- 6 boxes added, derived from the Verification section + Approach.
- No flag. STATE block: "Born approved, NOT started... Held under the transition-phase hold."
  Matches `planned`. Added a box for the hold being lifted, since that's a real precondition.

## TRDD-HR8CES7H — vpn-unique-usernames-remote-registration
- 5 boxes added, derived from the Verification section.
- No flag. Same transition-phase hold as 40CUZA1Z, unimplemented, matches `planned`.

## Summary
9 cards, 50 boxes added, 3 flags (2 "looks mostly/already done" — QXRWQ232, X8R2HP9D; 1
"partially done, mixed state" — HGE9T6VT). No re-columning performed; no checkbox-shaped bullets
found outside the new Acceptance sections (existing "Acceptance criteria"/"Verification" sections
were left as prose, only new checkbox lists added under the dedicated `## Acceptance` heading).
