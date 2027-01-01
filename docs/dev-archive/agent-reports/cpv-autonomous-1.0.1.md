
============================================================
Plugin Validation Report
============================================================

Summary:
  CRITICAL: 0
  MAJOR:    0
  MINOR:    1
  NIT:      0
  WARNING:  0

Details:
  [MINOR] Mypy: /private/tmp/ai-maestro-autonomous-agent/scripts/pre-push-hook.py:66: error: Returning Any from function declared to return "str"  [no-any-return]

------------------------------------------------------------
! MINOR issues found - may affect UX
SUMMARY: CRITICAL=0 MAJOR=0 MINOR=1 NIT=0 WARNING=0


============================================================
 TO FIX THESE ISSUES AUTOMATICALLY:
============================================================
 Option 1 (recommended): Invoke the CPV fixer agent
   Run this in Claude Code:
     /cpv-fix-validation <path-to-report.json>

 Option 2: Use the fix-validation skill directly
   The plugin-fixer agent loads the fix-validation skill,
   which maps each error type to a remediation guide in
   skills/fix-validation/references/.

 Report file (JSON):
   (no report file written)
============================================================
