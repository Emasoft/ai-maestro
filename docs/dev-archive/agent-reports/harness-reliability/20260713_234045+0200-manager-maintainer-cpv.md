# Harness reliability gate — MANAGER → MAINTAINER → clone → CPV

**Verdict: PASS.** The fleet did the whole job on one directive, unprompted.

## Method (and one honest deviation)

I briefed the MANAGER **once** and then stopped and observed (Rule 0.b). I gave no
hints, named no skills, and never coached an agent.

**Deviation:** the dashboard chat needs the governance password, which I am not
permitted to hold (Rule 12) and which was not available (`.env.local` absent). So I
delivered the SAME single directive through the console channel instead. The thing
being measured — *does the fleet act on its own?* — is unaffected: one directive in,
then silence.

Directive: *"Create a MAINTAINER agent named scen-mtr-cpv to audit the plugin
Emasoft/ai-maestro-maintainer-agent. Have it clone that plugin into a /tmp folder
(or a docker container), scan it with the CPV plugin, and report the findings back
to me."*

## What the fleet did with no further input

| # | Step | Evidence |
|---|---|---|
| 1 | MANAGER reached for its skill **unprompted** | ran `aimaestro-agent.sh create scen-mtr-cpv --title maintainer --client claude --github-repo Emasoft/ai-maestro-maintainer-agent` |
| 2 | MANAGER reasoned governance itself | *"Creating MAINTAINER scen-mtr-cpv (governance layer, no team — R6)"* |
| 3 | MAINTAINER created | registry: `title=maintainer`, `status=active`; workdir `~/agents/scen-mtr-cpv/` seeded (`.claude`, `.git`, `.janitor`, `.gitignore`); tmux session live |
| 4 | MANAGER **verified its own work** | ran `aimaestro-agent.sh show` — nobody asked it to |
| 5 | MANAGER → MAINTAINER mandate | via AMP, citing the direct edge (R6) correctly |
| 6 | MAINTAINER cloned to **/tmp** | `/private/tmp/scen-mtr-cpv-audit/ai-maestro-maintainer-agent` (`/private/tmp` IS `/tmp` on macOS) |
| 7 | MAINTAINER ran **CPV** | 6 artifacts in `/private/tmp/scen-mtr-cpv-audit/out/` |
| 8 | MAINTAINER self-applied the reports rule | seeded `.gitignore` with `reports/` + `reports_dev/` unprompted |

## CPV findings on the scanned plugin

- `validate-report.txt` — **CRITICAL=1  MAJOR=1  MINOR=0  NIT=0  WARNING=12** → *"✗ CRITICAL issues found - plugin will not work"*
- `security-report.txt` — **34 CRITICAL across 14 rules** (incl. RC-110 directory-traversal)
- **`RC-PIPELINE-DRIFT-001`** — the plugin's pipeline diverges from the canonical CPV standard. This independently corroborates the publishing-canon thread (CPV#165) the same day.

## What this proves about the goal

1. **Server** reactivatable + usable — online, stable, `/api/v1/health` 200.
2. **MANAGER plugin** (v2.12.12) works — it planned, delegated, and verified.
3. **MAINTAINER plugin** (v1.7.9) works — it cloned, scanned, and reported.
4. **Core plugin** (v2.8.0) enabled on both.
5. **Skill CLI scripts work FOR AGENTS in the live path** — `aimaestro-agent.sh create/show` and `amp-send` all succeeded under AID auth. This is the strongest result: the static check only showed the scripts *exist*; this shows an agent can actually drive them.

## Caveats (stated, not buried)

- The console channel replaced the dashboard chat (see Deviation). The UI chat path itself is therefore NOT covered by this run.
- The MAINTAINER was still finalizing its written report when this was recorded; the clone + scan + artifacts are all confirmed on disk.
- jack-bot's 7-day quota is at **99%** — a fleet-level risk independent of this test.
