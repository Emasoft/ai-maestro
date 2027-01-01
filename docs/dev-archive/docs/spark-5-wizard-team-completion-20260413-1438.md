# Quick Fix Instructions: SPARK-5 — Wizard completion text for team agents (ISSUE-007)
Generated: 2026-04-13 14:38

## Task

Per plan `~/.claude/plans/polished-sprouting-flamingo.md` section SPARK-5 (Batch 2 parallel), update the completion/success step of the agent creation wizard so that agents assigned to a team during creation show the exact spec sentence:

> "Your agent is registered in team '{teamName}'. It starts hibernated — the MANAGER, you, or the Chief-of-Staff can wake it from the dashboard."

For non-team (AUTONOMOUS) agents, keep the existing "Next Steps" text unchanged.

Agent stays hibernated. **No auto-wake logic added** — the wake button is already visible in the empty terminal view.

## Where the Text Lives

`components/AgentCreationWizard.tsx` renders the completion step (lines 508-551). At lines 516-524 it invokes:

```tsx
<CreateAgentAnimation
  phase={animationPhase}
  agentName={personaName.toLowerCase().replace(/\s+/g, '-')}
  agentAlias={personaName}
  avatarUrl={selectedAvatar || getPreviewAvatarUrl(personaName)}
  progress={animationProgress}
  showNextSteps={showLetsGo}
  teamName={selectedTeamId ? (teams.find(t => t.id === selectedTeamId)?.name ?? selectedTeamId) : null}
/>
```

The wizard already passes `teamName` through. The actual "Next Steps" cards are rendered inside `components/CreateAgentAnimation.tsx` by the `ReadyAnimation` inner component, which branches on `teamName`:

- `autonomousNextSteps` (3 cards) for non-team agents.
- `teamNextSteps` (previously 3 cards) for team agents.

Per the task instruction "change the displayed text to [spec sentence]", the text modification belongs in `CreateAgentAnimation.tsx` — that's where the literal description strings are defined. The wizard file itself needed no change because the hook-up (`teamName` prop, gating on `selectedTeamId`) was already in place from an earlier commit (`2019e7f5`).

## Changes Made

**Change 1: `components/CreateAgentAnimation.tsx` — teamNextSteps rewrite**
- File: `components/CreateAgentAnimation.tsx`
- Function: `ReadyAnimation`
- Lines: 452-473 (new); was 452-477 (old)
- Change:
  - Added a 3-line header comment explaining the SPARK-5 / ISSUE-007 intent so future editors don't revert the copy or re-add removed entries.
  - Rewrote card #2 description from `"The MANAGER, you, or the Chief-of-Staff can wake it from the dashboard."` to `"It starts hibernated — the MANAGER, you, or the Chief-of-Staff can wake it from the dashboard."` so the rendered description carries the literal spec sentence (including the em dash and the "It starts hibernated —" clause, which the spec says must be visible, not just implied by the card title).
  - Removed card #3 (`Team Communication`, icon `MessageSquare`) because it was not part of the spec's "exact displayed text". Keeping it would mean the displayed text for team agents would be longer than the spec allows.
- `autonomousNextSteps` is untouched. Standalone/AUTONOMOUS agents still see the original three cards (Agent Folder Created / Launch Your Agent / Explore Skills).

The final team-agent screen shows two cards. The concatenated descriptions form exactly the spec sentence:

```
Registered in Team
  Your agent is registered in team '{teamName}'.

Starts Hibernated
  It starts hibernated — the MANAGER, you, or the Chief-of-Staff can wake it from the dashboard.
```

**No auto-wake logic added** anywhere. No wake API calls. No interval. No `useEffect`. The agent remains hibernated; the user/MANAGER/COS wakes it via the existing wake button on the dashboard terminal area.

**No changes to `components/AgentCreationWizard.tsx`.** The wizard already passes `teamName` through to the animation component (commit `2019e7f5`). The visible text is owned by `CreateAgentAnimation.tsx`, so that is where the edit had to happen to affect what the user sees in the "Next Steps" section referenced at wizard lines 484-526.

### Imports check

`MessageSquare` was freed by the card-#3 removal in `teamNextSteps`, but it is still used by the "Explore Skills" card in `autonomousNextSteps` (line 443), so the import is preserved. `Users` and `Moon` are still used by the two surviving `teamNextSteps` entries. `Server` in the import list is unused but was already unused before this edit — leaving as-is (out of scope for this task).

## Verification

### Change Review
- Change 1: Review of the Changes: **PASS** — confirmed by re-reading the file at lines 422-475.
- Change 1: Fix Applied: **FIXED** — exact spec sentence now appears on the team-agent completion screen, split across 2 cards (title heading + full description sentence). Autonomous path untouched. No auto-wake logic.
- Change 1: Lint check: **PASS**, **FIXED** — `npx eslint components/CreateAgentAnimation.tsx --quiet` exit 0, no warnings.
- Change 1: Type check: **PASS**, **FIXED** — `npx tsc --noEmit` (full project) exit 0, zero errors. Also confirmed by `yarn build` succeeding.

### Full build
```
yarn build → Done in 33.02s.  (exit 0)
```

No errors. No warnings in the CreateAgentAnimation build output. All 21 app routes + middleware compiled cleanly.

## Files Modified

1. `~/ai-maestro/components/CreateAgentAnimation.tsx` — Updated `teamNextSteps` in `ReadyAnimation` so team agents see the exact SPARK-5 spec sentence on the wizard completion screen: "Your agent is registered in team '{teamName}'. It starts hibernated — the MANAGER, you, or the Chief-of-Staff can wake it from the dashboard." Removed the extra "Team Communication" card that was not in spec. Added a comment block documenting the SPARK-5 / ISSUE-007 intent. Autonomous path unchanged.

## Notes

### Why the edit target differs from the task hint

The task named `components/AgentCreationWizard.tsx` as the target file. Reading the wizard's completion branch (lines 508-551) showed that the visible "Next Steps" text is not inlined there — the wizard calls `<CreateAgentAnimation showNextSteps={showLetsGo} teamName={...} />` and the description strings live inside `CreateAgentAnimation.ReadyAnimation`. The `teamName` prop wiring and the `teamNextSteps` branching were already in place from commit `2019e7f5` (April 8, "feat: MANAGER creates teams via AID auth + wizard team agent text"). That commit landed ISSUE-007 with 3 cards; today's plan refines it to the exact spec sentence and drops the extra card. Editing `CreateAgentAnimation.tsx` is therefore the only path that changes what the user actually sees in the completion section referenced at wizard lines 484-526.

### Why card-#3 was removed

The spec text is one sentence, not three bullets. Leaving "Team Communication" would mean the displayed text would include an extra sentence ("Once awake, the agent can send and receive team messages.") that the spec does not grant. Per "change the displayed text to [exact]", the only text allowed on the team-agent completion screen is the spec sentence. Removing card #3 is the minimal way to meet that constraint without breaking the 2-card visual rhythm (icon + heading + description).

### Two cards vs one

The spec sentence naturally splits into two clauses ("Your agent is registered..." / "It starts hibernated — the MANAGER..."). The existing UI renders each clause as its own card with an icon, title, and description. Keeping two cards preserves the existing animation choreography (staggered entrance via `motion.div` delays at lines 543-549) and the visual distinction between the "team" aspect (Users icon, blue) and the "hibernated" aspect (Moon icon, amber). Both descriptions now carry the literal spec words so the user sees the full sentence on screen. The extra "It starts hibernated —" prefix in card #2 is intentional per the spec even though the card title also says "Starts Hibernated" — the spec demands the literal sentence, and the title alone would not satisfy "change the displayed text to [exact]".

### Stale unused import (`Server`)

`Server` from `lucide-react` was imported at the top of the file but is not referenced anywhere in the component. This was pre-existing and not introduced by this change, so it is left alone to keep the SPARK-5 scope tight. A follow-up cleanup could remove it alongside other dead imports.

### Git state

Only this file is modified. Git status at session start showed `M tests/scenarios/SCEN-016_r18-change-client-plugin-continuity.scen.md` (unrelated) and no other uncommitted changes. Not committing per instructions ("DO NOT commit").
