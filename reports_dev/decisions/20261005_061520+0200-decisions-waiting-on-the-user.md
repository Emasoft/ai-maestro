# Decisions waiting on the user (source: TRDD-VR4OPNVI, 21 questions; first ranked 2026-10-05, extended the same day)

Each line: the question, what the code does today, and what one answer unblocks. Nothing here was changed pending an answer unless marked LIVE.

## Block open cards
- Q16 Should deleting a SESSION remove the agent at all, or only stop the process? Today it soft-deletes the registry record with no cemetery archive. Blocks the last two boxes of TRDD-TCDIVXPS.
- Q8  Is a process-level session kill a hard-kill reserved to you? Which titles may a chair soft-delete (today member, architect, orchestrator, integrator), including its own orchestrator? Blocks TRDD-A50RC5G8.
- Q18 Should the owner's SOFT delete need the sudo confirmation in headless mode too? Full mode asks for it on any delete; headless only on hard delete. Blocks TRDD-BZW1QAZ5.
- Q13 (open part) Does permanently purging a cemetery archive count as hard-kill (treated as yes, sudo required), and should headless RESTORE need sudo like full mode (today owner only, no sudo)?
- Q17 A new agent created with a soft-deleted agent's name adopts the old folder. Refuse the name, adopt, or start clean?
- Q19 A session name and an agent name can be the same string (alpha's second session and an agent alpha_1). Today the exact agent name wins. Forbid names ending in _digits, resolve by ownership, or accept?

## LIVE interpretations — keep or overrule
- Q1  A chair may not change the title of a MANAGER or an ASSISTANT in its team.
- Q2  The MANAGER cannot be seated as a team's chair.
- Q4  In headless mode an agent MANAGER no longer supplies the governance password to set a chair (mirrors full mode).
- Q14 A resurrected agent gets a new id and does NOT get equivalent tokens re-issued.
- NEW  Creating an agent skips token revocation for the id it just minted (0cea6c6a7); every other title change fails closed on an unreadable token store.

## Rules and scope
- Q3  R4.3 says the MANAGER is in no team; R4.1 and the team registry exempt the MANAGER from single-team membership. Which holds?
- Q5  May a chair unblock, wake or hibernate a MANAGER listed in its team?
- Q6  May a chair appoint a team member as ORCHESTRATOR when the slot is empty?
- Q7  May an ORCHESTRATOR edit a TRDD assigned to its own chief of staff?
- Q11 May a MANAGER or chair answer another agent's pending prompt with free text, or only with the prompt's own options?

## Design choices
- Q9  A cross-host execution refused after both managers approved is stored as "rejected". Keep, or add a distinct "failed" status?
- Q10 Read a governance token's title and team live at authentication instead of trusting the stamp for up to an hour? Closes the demoted-MANAGER window; an unreadable teams file would then demote every caller until fixed.
- Q15 Five headless routes (creation helper sessions/chat, role-plugin listing) never run because a generic route answers first. Do you use them in headless?

## No answer needed
- Q12 The edit-tool limit is no longer blocking.

## Facts reported, not questions
- This host has no manager pointer set and no live agent carries a governance title.
- Two of three live teams name a chair (and members) absent from the registry — likely scenario litter. Nothing was modified.

## Added 2026-10-05T06:13+0200 — two more questions and one finding
- Q20 (DECIDE) In the API-only server mode there is no way to give the sudo confirmation. Changing an agent's program, program arguments or working directory, and transferring an agent, now require it there too — so they are unavailable in that mode. Keep that, or build a way to confirm in that mode? Interim: unavailable (6be2f982f).
- Q21 (DECIDE) Moving an agent to another host deletes it here with no cemetery copy. Interim: every agent caller is refused move mode (9cb25b142). Does your soft-delete ruling cover moves, so move stays yours alone — or may a MANAGER move agents once move archives to the cemetery first? Your answer changes nothing until that archive work is done.
- FINDING (read, not executed): agent transfer cannot succeed today. The service fetches the export from its own host with no credential and is refused in both server modes, and the transfer dialog sends no sudo confirmation. Authentication reached the export route on 2026-05-06. Repairing it means deciding how one host authenticates to another for the import step.
- DECISION I TOOK (overrule in one line): stage 1 of the bearer-token card (TRDD-EVO7T245) is not being built; the card itself calls it cosmetic while the token stays in the agent's environment. It waits for your ruling on stage 2.
