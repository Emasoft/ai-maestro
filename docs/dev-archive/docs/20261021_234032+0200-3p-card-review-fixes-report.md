# 3p card review fixes report
Steps 1-6 applied via trddgrep (needed AIM_PILLAR_ALLOW_WRITE=1; edit verb needs --at-line, supplied).
- 18X03E6N: approval-log NOTE appended; two implementation-log lines replaced; blocked-by [YQLAKLD9, 40U5M0DD]; moved to blocked, pre-block-column testing.
- EXTRA (not in spec): move to blocked raised ERROR BLOCKED-WITHOUT-PROBE, so I added blocker-probe (trddgrep show YQLAKLD9) and blocker-holds-if not-match:column.(complete|published|live). A first value with a colon broke the YAML (UNPARSEABLE) and was corrected. The probe only watches YQLAKLD9, not 40U5M0DD.
- 7KY62GNB: eht minus 7OX24FZU and P8M37GZD (9 kept in order); approval-log NOTE appended.
- 7OX24FZU, P8M37GZD: derived false; derived-kind and parent-trdd set to empty string (keys remain, empty, since the tool has no remove); ## Scope note added.
- validate exit=1. Lines naming the 13 ids: only WARN APPROVAL-UNAPPROVED-IN-WORK-ZONE 7KY62GNB (approved: false but column planned; deliberately left per spec step 5). No GRAPH-/DERIVED- findings.
- git diff --stat: the 4 cards edited here plus pre-existing dirty files.
