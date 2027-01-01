# External-reference staleness sweep — 2026-08-22T15:18+0200

**Result: CLEAN. 13 referenced PRs/issues checked, 6 are CLOSED, and ZERO cards are stalled on
one.** Every card citing a closed reference either carries its own dated correction already or
never treated the reference as a blocker.

This contradicts the prior expectation and that is why it is written down. The standing heuristic
in `~/.claude/rules/lessons-verification.md` records a stale-blocker hit rate of **4 in 5** on a
parked-card sample. On THIS population it is **0 in 6**. A heuristic learned on one sample is not
a property of the corpus, and re-running the measurement is what tells them apart.

## What was checked

Extracted every unique full GitHub PR/issue URL cited by an open card, then queried live state:

| ref | state | cards citing it | disposition |
|---|---|---|---|
| `ai-maestro-janitor#137` | CLOSED | `AQTGAY60` (todo) | already carries **"⚠ SUPERSEDED 2026-07-30 — no longer blocked, and the gate is built"** |
| `ai-maestro#102` | CLOSED | `AQTGAY60` (todo), `0GCIMQ9F` (todo) | same correction; `0GCIMQ9F` cites, does not gate |
| `ai-maestro#35` | CLOSED | `903B7A20` (todo), `47A35BA2` (design) | `903B7A20` records the closure itself in its G4 box; `47A35BA2` carries no blocking language |
| `ai-maestro-janitor#167` | CLOSED | `35VKIGTC` (backburner) | backburner is a deliberate park, not a stall |
| `ai-maestro-janitor#76` | CLOSED | `K2WJH7RF` (human_review) | no blocking language; owner-gated for a different reason |
| `ai-maestro#99` | CLOSED | `ZKQ38TSG` (backburner) | deliberate park |

Still OPEN (no action implied): `maintainer-agent#27`, `web-scenario-tester#3`, `ai-maestro#47`,
`#64`, `#76`, `#79`, `#95`.

## Population — stated so a "clean" result means something

A clean sweep is only as good as the set it swept, and this method has a known blind spot: it is
keyed on **full URLs**, so a bare `#132`-style citation in prose is invisible to it. Measured
rather than assumed:

| set | count |
|---|---|
| open cards (`design/tasks/` + `design/proposals/`) | **163** |
| …with a NON-EMPTY `external-refs:` | 96 |
| …WITHOUT it | 67 |
| of those 67, citing a full GitHub PR/issue URL in prose | **2** |
| unique PR/issue refs extracted and checked | **13** |

So the field-keyed blind spot is **small on this corpus** — 2 cards, both caught because the
extraction reads the whole file, not just frontmatter. What remains genuinely unseen is bare
`#N` prose citations, which are deliberately NOT swept: `#N` matches ordinary text and resolves in
nearly every repo, so filing off it manufactures false positives. A bare number is not a citation
you can check without reading the sentence around it.

## Reproduce

```bash
grep -ho 'https://github\.com/[A-Za-z0-9_.-]*/[A-Za-z0-9_.-]*/\(pull\|issues\)/[0-9]*' \
  design/tasks/*.md design/proposals/*.md | sed 's#https://github.com/##' | sort -u
# then per ref:  gh issue view <n> --repo <owner/repo> --json state
```

Record the command, never the table — a PR or issue state carries a silent timestamp and this
page is stale the moment someone closes one of the seven still open.
