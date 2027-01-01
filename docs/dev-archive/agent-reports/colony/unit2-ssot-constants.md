# Unit 2 — remove obsolete AMP/AID plugin constants

## Baseline grep (before edit)
lib/ecosystem-constants.ts:259-260 AMP_PLUGIN_NAME/REPO
lib/ecosystem-constants.ts:266-267 AID_PLUGIN_NAME/REPO
scripts/ecosystem-config.sh:39-42 same 4, shell mirror
No hits elsewhere (lib scripts app services install*.sh). Safe to delete.

## Status: in progress

## Actions taken
1. fastedit delete lib/ecosystem-constants.ts AMP_PLUGIN_NAME  -> removed L259
2. fastedit delete lib/ecosystem-constants.ts AMP_PLUGIN_REPO  -> removed L259 (post-shift)
3. fastedit delete lib/ecosystem-constants.ts AID_PLUGIN_NAME  -> removed L263
4. fastedit delete lib/ecosystem-constants.ts AID_PLUGIN_REPO  -> removed L263 (post-shift)
   All 4 fastedit deletes succeeded (exit 0), no cross-file-caller refusal -> confirms no consumers.
5. Cleaned up 2 orphan JSDoc comments left behind ("/** AMP messaging plugin */",
   "/** Agent Identity plugin */") via Edit tool (fastedit edit --replace duplicated
   a comment instead of removing the stray one, so used Edit tool directly for this
   purely mechanical cleanup).
6. scripts/ecosystem-config.sh: removed the 4-line AMP_PLUGIN_NAME/REPO + AID_PLUGIN_NAME/REPO
   block via Edit tool (fastedit edit is symbol-based TS-oriented; not needed for a
   4-line contiguous shell block deletion).

## Acceptance results
1. grep -rn "AMP_PLUGIN\|AID_PLUGIN" lib scripts app services install*.sh -> ZERO hits (exit 1)
2. bash scripts/with-node.sh npx tsc --noEmit -> ZERO errors (exit 0, empty output)
3. bash -n scripts/ecosystem-config.sh -> exit 0

## Status: DONE
