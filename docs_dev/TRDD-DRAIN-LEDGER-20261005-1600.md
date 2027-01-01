# Ledger entry 2026-10-05 ~16:00 (continues docs_dev/TRDD-DRAIN-LEDGER.md)

HEAD after this entry: card commit following eabbe65c8. Nothing pushed, built or deployed.
Landed since the 14:30 entry: ccd8c10d1 portfolio store strict; 8162ae19e g06-g07 test mock; d24147c8e deleteSession resolution test; eabbe65c8 portfolio route message.
Closed: QSB64KKQ, DEL16Q96. Open: A50RC5G8, XTDMQO68, 8E6XMDEX, BZW1QAZ5, TCDIVXPS (2 boxes, one waits on VR4OPNVI q16), RB72KQI2, EVO7T245; L1DWSSOZ and 35VKIGTC wait on the user; VR4OPNVI holds 18 questions.
In flight: two lean workers — cross-host refusal notification to the peer (services/cross-host-governance-service.ts) and a read-only detector for a team whose chair or orchestrator is not a live agent (lib/fleet-liveness-watchdog.ts).
Next small items from reports/triage/…XTDMQO68-A50RC5G8-triage.md: A8 (status on DeleteAgentResult), X2 (orchestrator must be a member in updateTeam). Large: X9/X10, X11, A6.
Known reds: 10 integration tests predating the session; boot test needs a build.
Scratch worktrees /tmp/aim-wt-{b,c,d,e,f,purge} and /tmp/bis-wt-49f411162 still registered: forced removal is gated by the git safety guard, not overridden.
Main-agent decision awaiting the user: creation fails closed on an unreadable AID token store (8E6XMDEX).
