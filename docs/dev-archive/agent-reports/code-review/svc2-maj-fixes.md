# SVC2 Major Fixes Report

**Date:** 2026-05-06
**Source audit:** `reports/code-review/round2-services-audit.md`
**Scope:** Round-2 SVC2 major findings still open after the SVC2-CRIT commit (`ad1508b4`).

## Status legend

| Status | Meaning |
|---|---|
| OPEN | Pre-fix; not yet addressed |
| IN-PROGRESS | Fix being written |
| FIXED | Fix applied + verified locally |
| CLOSED | Already addressed in a prior commit; only documenting here |
| DEFERRED | Risk acknowledged, fix postponed (with justification) |

## Summary table

| ID | Title | Status | Files modified |
|---|---|---|---|
| SVC2-MAJ-01 | sessions-service.createSession no authContext | TBD | TBD |
| SVC2-MAJ-02 | sendCommand authContext | CLOSED (SVC2-CRIT-01) | n/a |
| SVC2-MAJ-03 | programArgs regex permits `\s` (newline injection) | TBD | TBD |
| SVC2-MAJ-04 | discoverLocalSessions template-literal interpolation | TBD | TBD |
| SVC2-MAJ-05 | updateAgentById swallows Change* failures | TBD | TBD |
| SVC2-MAJ-06 | sendMessage trusts agentId from path | CLOSED (SVC2-CRIT-03) | n/a |
| SVC2-MAJ-07 | groups-service mutations have no auth | TBD | TBD |
| SVC2-MAJ-08 | notifyGroupSubscribers no auth, no rate limit | TBD | TBD |
| SVC2-MAJ-09 | creation-helper sendMessage no auth in service | CLOSED (SVC2-CRIT) | n/a |
| SVC2-MAJ-10 | deleteTeamById deprecated wrapper allows password-less | TBD | TBD |
| SVC2-MAJ-11 | teams-service ACL relies on caller-supplied requestingAgentId | TBD | TBD |
| SVC2-MAJ-12 | headless-router mutation routes call services without authenticateAgent | TBD | TBD |
| SVC2-MAJ-13 | _headlessHasCredential accepts any well-formed bearer/cookie | TBD | TBD |
| SVC2-MAJ-14 | role-plugin-service.migrateDefaultPluginSettings uses execSync | TBD | TBD |
| SVC2-MAJ-15 | plugin-storage-service.removeConvertedPlugin no validation | TBD | TBD |
| SVC2-MAJ-16 | cross-client-conversion-service.convertElements arbitrary source paths | TBD | TBD |
| SVC2-MAJ-17 | sendAgentSessionCommand requireIdle bypassable | TBD | TBD |
| SVC2-MAJ-18 | addAMPAddressToAgent permits any caller | TBD | TBD |
| SVC2-MAJ-19 | send-message-service G06 fail-OPEN | CLOSED (SVC2-CRIT-03) | n/a |
| SVC2-MAJ-20 | send-message-service G07 fail-OPEN | CLOSED (SVC2-CRIT-03) | n/a |
| SVC2-MAJ-21 | createCreationHelper acceptEdits permission mode | TBD | TBD |
| SVC2-MAJ-22 | linkAgentSession accepts arbitrary sessionName | TBD | TBD |

## Per-finding details

(populated as fixes land)

