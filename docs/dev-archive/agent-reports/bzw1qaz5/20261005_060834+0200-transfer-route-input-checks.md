# Transfer route input checks
Route: body-object check (400), mode allow-list (400), "Use copy mode." removed, comment added. Tests: 4 new its in transfer-move-mode-owner-only.test.ts.
Full run of both files: 37 passed. tsc: 0 lines. Output in /tmp/xfer-harden/.
Neuter body check: 2 red (null body, array body). Neuter mode check: 2 red (owner teleport, MANAGER teleport). Both undone; git diff --stat shows only the 2 intended files.
MANAGER + teleport yields 400 (mode check precedes move refusal).
Note: tests file was rewritten via fastedit create --force (post() has no AST symbol); a stuck earlier fastedit edit call produced no change.
