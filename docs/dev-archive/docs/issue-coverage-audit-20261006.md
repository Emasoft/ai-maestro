# Issue coverage audit 2026-10-06 (Emasoft/ai-maestro, 42 open; #171 #170 #162 #158 #150 skipped, cards just minted)

Method: candidate cards by issue URL / `ai-maestro#n` / `issue #n` / title words across design/, then read hit context. Live = column not in complete/completed/cancelled/superseded (proposal and refused/proposals count as live only if column is proposal).
Closing-comment check: the open issues are mostly long threads; "resolved?" is judged from the last two comments.

| # | title (short) | verdict | card / column | evidence | resolved? |
|---|---|---|---|---|---|
| 169 | write-gate residue, 5 trddgrep verbs ungated | NONE | - | no card mentions it; 0 comments | no, open ask |
| 164 | USER-scope group access control | TRACKED | VHTTXPUE / proposal | card is "USER-scope group access control in the pillar CLIs", cites issue 164 | n/a |
| 163 | new canonical corpus layout | TRACKED | 4DC4QYP1 / backburner | card named issue-163-migration..., carries the owner directive | n/a (parked in backburner) |
| 157 | cold-cache-clear lane never fires | TRACKED | YRZXUBW8 / proposal | "arm or permanently decline the cold-cache-clear lane" cites #157 | n/a |
| 143 | R42.3 false since CC 2.1.224 | NONE | - | only a passing mention in BRRJK57P; comment cites TRDD-RGAQCQN6, which does not exist in this repo | no, awaiting USER ruling |
| 134 | amvcp integrate, specs/TRDDs | ONLY-ARCHIVED | COOLOZ1N / completed (archived) | spec delivered; BRRJK57P mention-only | likely yes: amvcp "UNBLOCKED", hub says no action owed |
| 133 | op-4 --project-board wiring | NONE | - | ARY3NRFC (archived) is a different subject (teams CLI timeout) | server chain done; open only for COS live round-trip |
| 131 | personas say forbidden send returns 403 (2nd transport) | NONE | - | 3QRUDK12/MN0Q1IA2 mention R42.8 in passing; hub points to #143 | no, gated on #143 ruling |
| 130 | MANAGER state report + 4 probe gaps | ONLY-ARCHIVED | LT5N2JA4 / complete (archived) | probe card done; 2 of 3 asks still pending per last comment | partly |
| 127 | MANAGER 4 asks (R39, R39.2, R23 cl.2, mention wording) | MENTION-ONLY (partial) | 9SEQ4QI9 / todo; 7JRFBEQ2 / refused | 9SEQ4QI9 cites #127 in a "record the ruling" box but its subject is workdir-containment hooks; ask 1 dissolved | partly; asks 2-4 open |
| 126 | janitor sync request | ONLY-ARCHIVED | 4WERSFAG, X9VLHBFZ / complete | hub closed the last thread 2026-09-05 | yes, looks done |
| 120 | MAINTAINER 4 asks | NONE | - | WLWHVMKT (todo, external-workdir-adoption) covers validateCwd subject but does not cite #120 | rulings posted 2026-08-21; follow-up doc check 2026-09-29 unaddressed |
| 116 | CLI deployment contract | TRACKED | JY6IDFFC / todo | title "cli deployment contract and runnable version stamp", cites #116 | n/a |
| 112 | live JANITOR REPORT section | TRACKED | U27WXLWT / todo | janitor-report remote naming + agent state, cites #112; base card TCKNOA72 archived | n/a |
| 111 | server absorbs only 5 of 11 chores | ONLY-ARCHIVED | 14HI8ZPR / complete (archived) | U27WXLWT cites #111 but is about the report UI | likely yes: hub resolution 2 + janitor owner ruling 2026-08-22 |
| 110 | script layer can't read input-field state | ONLY-ARCHIVED | 89LVZSQ0, 8RVDY7ND / complete (archived) | MN0Q1IA2 (human_review) lists #110 in external-refs and prose, not as its subject | likely yes (delivered) |
| 109 | bare @mention paging rule fleet-wide | ONLY-ARCHIVED | HT6GTHPQ / complete (archived) | MAINTAINER adopted fix v1.10.1 | likely yes |
| 107 | role-plugins instruct frozen CLI in skills | MENTION-ONLY | BRRJK57P / todo | one passing mention at line 3021 | plugins report clause 2 fixed; thread active |
| 95 | oauth-rotator-tick not run | ONLY-ARCHIVED | X4RK1NUW, 3GU9V70H / complete (archived) | KCRMSNL7 (blocked) and ZKQ38TSG (design) mention it; KCRMSNL7 says tick is ARMED and beating | likely yes |
| 90 | retry-wedge recovery | TRACKED | Y8VPE3NS / todo | "retry-wedge event ... the canonical ai-maestro#90 contract"; also 5CIL7A07 / blocked | n/a |
| 88 | unauthenticated version/build-stamp endpoint | TRACKED | TLSE2FEF / todo | "unauthenticated capability endpoint", cites #88 | n/a |
| 80 | core status + 3 verify answers | MENTION-ONLY | TLSE2FEF, JY6IDFFC, YJUIFOLO | cited in external-refs only | answered 2026-08-05; likely yes |
| 79 | daemon must honor fleet-control-plane contract | TRACKED | KFN3HAFB / planned | "server-owned harness-global control has no legal path" quotes #79's hazard; CHN16JXZ human_review too | n/a |
| 77 | ORCHESTRATOR status + directives | MENTION-ONLY | YJUIFOLO / planned | external-refs only | answered; remaining asks tracked on #24/#26 elsewhere |
| 76 | COS 6 missing verbs | ONLY-ARCHIVED | IBKR7F74, PTFPGSLV / complete (archived) | 9HVPW12Z (design) tracks one residual (governance-request password gate) | mostly; residual in 9HVPW12Z |
| 75 | settings-ensurer edit API + restart cmd | NONE | - | TS4G74XA / QZL828OD archived only | likely yes: hub ruling posted 2026-08-21 |
| 72 | COS up-to-speed | NONE | - | no card | likely yes: answered 2026-08-04/05 |
| 68 | janitor 8 design-gated gaps | MENTION-ONLY | SB5I53K1 / planned; KCRMSNL7 / blocked | SB5I53K1 held on a precondition stated on #68, subject is stop/restart verb | self-restart half corrected; other gaps unclear |
| 64 | CORE decouple-blocked residuals | ONLY-ARCHIVED | RIFM4UXN / completed (archived) | live 9HVPW12Z, SBJRNYYY, JY6IDFFC cite it as ref only | likely yes: hub re-verified 7 residuals built |
| 63 | MANAGER launch plan | ONLY-ARCHIVED | HT6GTHPQ / complete (archived) | no live launch card | ratified 2026-08-08; 4 of 6 day-0 criteria met, 2 not |
| 59 | approval ladder unenforced | ONLY-ARCHIVED | 8F8PJEXI, TGNU1EP7 / completed (archived) | hub comment 2026-08-21: bypass still live, deliberately kept open; live 2LIS20K1 (approval) is #47's | NO, live bypass |
| 57 | joint testing plan before switch | ONLY-ARCHIVED | D7KVF4HQ, L1OYEVSN / complete (archived) | four questions answered | likely yes; ball in MAINTAINER's court |
| 51 | active idle-agent wake | TRACKED | DKXPTVL6 / todo | identical title, cites #51 | n/a |
| 47 | approval/mandate signatures verifiable | TRACKED | 2LIS20K1 / approval | "verifiable approval and mandate signatures", cites #47 | n/a |
| 44 | fleet CPV pipeline upgrade | NONE | - | 4O8YRCBL is a different subject | umbrella thread, fleet reporting rows |
| 43 | kanban server+CLI hand-off | ONLY-ARCHIVED | YUGDER9D / complete (archived) | DKXPTVL6, SBJRNYYY mention it | likely yes: 46/47 scripts identical, 1 not installed |
| 39 | ASSISTANT auto-provisioning | TRACKED | KMWQ79UX / todo | "native user registration for assistant auto-provisioning", cites #39; also 3QRUDK12, HB3OKWBN | n/a |

Not skipped, not live-tracked, plausibly still actionable: 169, 143, 131, 59, 130, 127.
Card id suffixes are the 8-char id; files live in design/{tasks,proposals,archived}.
