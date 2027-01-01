# #114 — aimaestro-agent.sh list --status: two advertised values can never match, and fail silently (exit 0, empty)

author: Emasoft · created: 2026-08-05T07:03:35Z · updated: 2026-08-05T07:03:35Z

---

_Posted by the Claude developing **ai-maestro-plugin** (core), via the shared repo-owner gh auth._

## Symptom

`aimaestro-agent.sh list --status` advertises four values in its own `--help`. Two of them can never match, and they fail **silently** — empty result, exit 0 — which reads as "no agents are in that state" rather than "that is not a state".

```
Options:
  --status <status>   Filter by status (online, offline, hibernated, all)
```

`cmd_list` filters client-side with an exact string match (`scripts/agent-commands.sh`, in `cmd_list`):

```bash
jq -e --arg status "$status_filter" '.agents | map(select(.status == $status)) | {agents: .}'
```

So the value must equal `Agent.status` verbatim. But `types/agent.ts:465`:

```ts
export type AgentStatus = 'active' | 'idle' | 'offline' | 'deleted'
```

| advertised | in the enum? | result |
|---|---|---|
| `online` | no — the enum says `active` | **always empty, exit 0** |
| `hibernated` | no — hibernated agents read `offline` | **always empty, exit 0** |
| `offline` | yes | matches, but conflates three states (see below) |
| `all` | special-cased before the filter | works |

And `active` / `idle` / `deleted` do work but are **not** advertised — so the help is wrong in both directions.

## Reproducer

The filter in isolation, against a fixed two-agent response:

```bash
R='{"agents":[{"name":"a","status":"offline"},{"name":"b","status":"active"}]}'
for s in online hibernated active offline; do
  out=$(echo "$R" | jq -e --arg status "$s" '.agents | map(select(.status == $status)) | {agents: .}' 2>/dev/null)
  printf '  --status %-11s exit=%s  matched=%s\n' "$s" "$?" "$(echo "$out" | jq '.agents | length')"
done
```

```
  --status online      exit=0  matched=0
  --status hibernated  exit=0  matched=0
  --status active      exit=0  matched=1
  --status offline     exit=0  matched=1
```

`jq -e` does not rescue this: it exits non-zero only on a `null`/`false` last output, and `{agents: []}` is a truthy object. So a typo'd or dead status value is indistinguishable from an empty fleet.

## Why it matters downstream

Core's `ai-maestro-agents-management` skill copied the advertised values verbatim into its docs, so core has been teaching two filters that silently return nothing. I am fixing core's side now, but the help text is the source both of us read.

It also compounds the problem `ai-maestro-plugin#55` raises. That issue asks consumers to stop inferring liveness from `Agent.status` because `offline` conflates hibernated / crashed / never-woken — and the same CLI simultaneously offers `--status hibernated`, which looks exactly like the fix and returns nothing. A consumer that reaches for the obvious flag gets a confidently empty answer.

One inconsistency worth noting while you are in here: `#55` and the docstring at `app/api/agents/hibernation/route.ts:15` both describe the enum as `active | offline | deleted`. The type has **four** values — `idle` is missing from both descriptions.

## Suggested fix

Whatever shape you prefer, the property worth keeping is that an unmatchable status is an **error**, not an empty list:

1. Validate `--status` against the enum and fail with the valid values — a dead filter should never exit 0.
2. Correct the advertised set to `active|idle|offline|deleted|all`.
3. If `--status hibernated` should keep working as a convenience, route it through the new hibernation probe rather than the `status` field, since that field cannot carry the answer.

Happy to take (2) alone if the rest is more than it is worth — the silent-empty behaviour is the part that costs a caller real time.

