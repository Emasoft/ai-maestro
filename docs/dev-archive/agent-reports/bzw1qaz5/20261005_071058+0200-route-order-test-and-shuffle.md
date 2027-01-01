# Route order test and shuffle (TRDD-BZW1QAZ5, TRDD-A50RC5G8)

## Part A — DONE (neuter NOT run)
- Created tests/unit/metadata-route-refusal-before-not-found.test.ts: 6 it() (PATCH and DELETE x denied->403, not-found->404, other->400), service/registry/auth doubled, error text asserted.
- vitest: 13/13 pass with the soft-delete file; tsc --noEmit 0 lines.
- Neuter: NOT done. fastedit --replace on PATCH/DELETE (with keep markers) needs the merge model, which fails here (ModuleNotFoundError transformers.logging); no fallback write tool used. Route unchanged (git status shows only the new test). So the 'two 403 cases go red' claim is unverified.

## Part B — NOT applied (fastedit refusal)
- Cases ARE order-dependent: one round trip split over 7 it() blocks sharing module-level state: originalId/secret (set in case 1) -> archiveFile (case 2) -> restoredId/restoredName (case 4) -> cases 5-6 read them; case 7 reads state of all. The flag pins a symptom; the root fix would be per-case seeding or a single case.
- fastedit refused: 'Symbol describe not found' for --replace; anchored whole-file snippet refused (230 lines > 150 safety limit). Intended edit: change line 134 to describe(name, { shuffle: false }, () => { with a one-line comment above. Orchestrator must apply it.

## Safety
- Ledger count of the 3333... id: 4 before and after; last seq 21428 (unchanged).
- Tools: fastedit create for the test and this report; tldr/grep for reads.