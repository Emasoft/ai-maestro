# Mint and supersede, 2026-10-06

Map: 2KSHY3TO -> OYWFHTKU (#170) · Z96M8H7D -> KQRUBOVV (#162) · JATF9GE4 -> NPAEP3QJ (#150) · W029KGVC -> 9KPN1FOJ (#158, derived eht, parent TRDD-2UPK4XZG)

- New cards are in design/proposals/, column proposal, approved false, no mandate fields, floor manager.
- `new --body` bodies for the last three were minted with only the Supersedes line (body-extraction bug in my helper); fixed via `trddgrep edit` (restored full issue text from the old cards).
- 9KPN1FOJ: derived/derived-kind/parent-trdd set via `set` (all accepted).
- `move ... superseded` needs `--approver main-agent@ai-maestro` (plus --superseded-by, --reason); all 4 moved to design/archived/ (renames staged by the tool).
- 2UPK4XZG eht now [TRDD-9KPN1FOJ].

## validate (exit 1), findings on involved cards
- ERROR MANDATE-FORGED on the 4 OLD archived cards (frozen, cannot be repaired; flagged still).
- WARN GRAPH-UNCLAIMED W029KGVC (old, archived): declares derived but no parent lists it.
- No findings on the 4 new cards or 2UPK4XZG. SZZTVPJF not flagged.

## git status --short
R  design/tasks/...2KSHY3TO..., Z96M8H7D, W029KGVC, JATF9GE4 -> design/archived/ (staged)
 M design/tasks/...2UPK4XZG-wait-condition-recheck.md
 M app/api/agents/[id]/route.ts, services/element-management-service.ts (pre-existing)
?? design/proposals/ OYWFHTKU, KQRUBOVV, NPAEP3QJ, 9KPN1FOJ
