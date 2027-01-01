# Quick Fix Instructions: Key Rotation Atomicity Bug
Generated: 2026-04-16T

## Changes Made

Change 1:
- File: `lib/key-rotation.ts`
- Line(s): 20 (new constant), 29-109 (new types + journal functions + recovery)
- Change: Added `JOURNAL_PATH` constant, `RotationJournal` interface, `writeJournal()`, `readJournal()`, `deleteJournal()`, `pubFingerprint()`, and `recoverFromJournal()` function.
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 2:
- File: `lib/key-rotation.ts`
- Line(s): 138-148 (`rotateHostKeys`)
- Change: Added `recoverFromJournal()` call inside the lock, before `rotateHostKeysInner()`. This ensures any leftover journal from a prior crash is repaired before attempting a new rotation.
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 3:
- File: `lib/key-rotation.ts`
- Line(s): 150-233 (`rotateHostKeysInner`)
- Change: Wrapped the 3-step rotation in a journal pattern: (1) write journal with phase='started' before any mutation, (2) advance journal to 'keys-copied' after backing up old keys, (3) advance to 'keys-written' after writing new keys, (4) update metadata, (5) delete journal on success. Pre-computed `previousKeyExpires` and `rotationCount` so the journal captures the intended metadata values before the critical window.
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

## Bug Analysis

The original code performed 3 sequential steps without crash recovery:
1. Copy old key to previous-*.hex
2. Write new keypair to public.hex / private.hex
3. Update rotation-metadata.json

A process crash between steps 2 and 3 left the metadata pointing to the OLD key while the NEW key was already on disk. On restart, `needsRotation()` would see the old `currentKeyCreatedAt`, trigger another rotation, and the "previous" key backup would contain the NEW key (not the old one), silently losing the old key and breaking signature verification for messages signed with it.

## Fix Design

Journal-based write-ahead log pattern:
- `rotation-journal.json` is written BEFORE any mutation with phase='started'
- Journal is atomically advanced through phases: started -> keys-copied -> keys-written
- Journal is deleted only after metadata is successfully updated
- On startup (inside `rotateHostKeys()` under the lock), `recoverFromJournal()` checks for a leftover journal and repairs based on phase:
  - 'started'/'keys-copied': no new keys written, just delete journal
  - 'keys-written': new keys on disk but metadata stale -- replay the metadata update from journal values, then delete journal

All journal writes use atomic tmp+rename pattern consistent with existing `saveMetadata()`.

## Files Modified
1. `lib/key-rotation.ts` - Added journal-based crash recovery to key rotation

## Notes
- The `pubFingerprint()` helper is included in the journal for diagnostic traceability but is not used in the recovery logic itself (recovery relies on phase state, not fingerprint comparison).
- Recovery runs under the existing `acquireLock('host-keys')` so no concurrent rotation can interfere.
- No new exports were added; all journal functions are module-private.
