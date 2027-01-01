# Verification of janitor's 3 remaining self-audit findings

Read-only, first-hand verification against the ai-maestro-janitor repo
(`~/Code/AI-MAESTRO-JANITOR/ai-maestro-janitor`, remote
`Emasoft/ai-maestro-janitor`, branch `main`, clean tree) and the installed cache
(`~/.claude/plugins/cache/ai-maestro-plugins/ai-maestro-janitor/3.3.26/`, newest cached version).
Also addresses a mid-task hub message carrying peer hypotheses — those are marked "peer claim"
below and verified independently, never taken on trust.

Source location of the three finding labels: they are the exact filename stems of three of the
janitor's own self-audit reports in `reports/plugin-self-audit/`:
- `20260816_171018+0200-memory-scope-leak.md`
- `20260816_175034+0200-bugs-pass2-deep.md`
- `20260816_180654+0200-baseline-applier-gate6.md`

---

## 1. `memory-scope-leak` — CONFIRMED (true today, and a deliberate/measured tradeoff, not an
   oversight)

**Original claim** (report `20260816_171018+0200-memory-scope-leak.md`, restated in the TRDD
ledger `design/tasks/TRDD-20260818_201424+0200-UWBXNJ76-...md`): the PROJECT-scope memory
privacy detector misses (a) a bare hostname with no dotted suffix, and (b) a high-entropy id
shorter than 24 chars.

**Verdict: CONFIRMED**, both halves, read against current code:

- `scripts/lib/private_path_patterns.py:232-233` (exact command:
  `grep -n "_LOCAL_HOSTNAME = re.compile" scripts/lib/private_path_patterns.py` then read
  233):
  ```
  232: _LOCAL_HOSTNAME = re.compile(
  233:     r"(?<![\w.@])[A-Za-z0-9][A-Za-z0-9\-]*\.(?:local|lan|internal|intranet|corp|home)\b(?!\()"
  ```
  Requires a dotted suffix from a fixed list. A bare hostname (`emasofts-mac-mini`, no suffix)
  never matches. Confirmed by reading the pattern directly — no positive-control needed, the
  regex is unambiguous.

- `scripts/detectors/memory-scope-leak.py:96` (exact line, verified with `sed -n '96p'`):
  ```
  96: _ENTROPY_MIN_LEN = 24
  ```
  A candidate token shorter than 24 chars is never even tokenized (`_TOKEN_RE` is built from
  this constant). Confirmed verbatim.

**Citation rot, confirmed** (peer claim, verified): the older citation
`private_path_patterns.py:215` — used in both the janitor's TRDD `UWBXNJ76` body and (by
inheritance) the hub's earlier table — now lands on a **comment line**, not the regex:
```
215: # hyphens). The allow predicate drops reserved names. A leading boundary
```
The regex has drifted to line 233 (18 lines of comment were inserted above it between the
citation being written and now). This is a real, reportable instance of citation rot, and it is
still present in the janitor's OWN currently-open TRDD (`UWBXNJ76`), not just in ai-maestro's
ledger — i.e. it was never re-pointed at the source.

**This is not an unnoticed defect — it is a documented, deliberate design decision, already
partially acted on:**
- Janitor TRDD `UWBXNJ76` (`column: testing`, `implementation-commits: [07bf1d16]`) ran a live
  3-scope measurement and made two explicit calls:
  - **Hostname gap**: widened the suffix set from `local|lan` to
    `local|lan|internal|intranet|corp|home` (this IS commit 07bf1d16, matches the code read
    above) — but bare suffixless hostnames stay **explicitly out of scope**: "matching any
    hyphenated token is the FP minefield the card itself flags." The in-code comment
    (`private_path_patterns.py:222-227`) restates the same rationale and cites `UWBXNJ76` by
    name.
  - **Entropy gap**: measured a floor sweep (24→20→16) across all 3 memory scopes and found
    **zero new convictions** at any lower floor on the live corpus, while noting a lower floor
    is known-dangerous in general (short base64/git-hash-shaped false positives) — verdict
    recorded in the card itself as "**MEASURED REFUSAL, keep `_ENTROPY_MIN_LEN = 24`**."
- So: the finding is TRUE as a description of current behavior, and the project's own response
  was a considered accept/partial-fix, not an unaddressed bug. Reporting it as a flat "confirmed
  defect, needs fixing" without this context overstates it.

---

## 2. `baseline-applier-gate6` — CONFIRMED FIXED in code; unattended firing DIRECTLY OBSERVED
   (peer's caveat REFUTED by first-hand log evidence)

**Original claim** (report `20260816_180654+0200-baseline-applier-gate6.md`, per the TRDD
ledger): gate 6 (`baselines_present`) only checked ruleset NAMES, so a baseline could be
CREATED once and never MAINTAINED — content could drift silently and the short-circuit was
silent (no log line on the no-op path).

**Verdict on "is the fix in code": CONFIRMED, both sub-claims.**

- Fix commit `4d0888fa` ("feat(branch-protection): gate 6 verifies CONTENT, not just names
  (TRDD-DD0M4QL7)") — verified an ancestor of current `main` (`git merge-base --is-ancestor
  4d0888fa HEAD` → yes).
- `scripts/guard/branch_protection_apply.py:148-186` (current, read in full): gate 6 now calls
  `bpl.baselines_present(slug)` **and then** `bpl.baselines_content_current(slug,
  default_branch, plugin_root)`; a content mismatch falls THROUGH to gate 7 + apply instead of
  short-circuiting. The silent no-op is also fixed: the converged branch now emits
  `state.log_line("branch-protection-apply", f"converged: all 3 baseline rulesets present and
  content-current on {slug}")` instead of a bare `return 0`.
- Same code, byte-identical, confirmed present in the **installed 3.3.26 cache**
  (`~/.claude/plugins/cache/ai-maestro-plugins/ai-maestro-janitor/3.3.26/scripts/guard/branch_protection_apply.py:148,163`)
  — this is the version actually loaded by sessions on this machine.

**Verdict on "did the repair ever fire unattended": CONFIRMED — directly observed, first-hand,
in 3 independent repos.** This directly refutes the peer's caveat that the observed
content-current state was produced by the hub manually applying payloads via `gh api`, not by
the janitor's own automated repair.

Evidence (read from each repo's own `.janitor/logs/branch-protection-apply.log`, sequential
lines, unedited):

```
# Emasoft/ai-maestro-janitor  (.janitor session s:d30bf250)
[2026-08-20T08:21:53+0200] [s:d30bf250] content drift on Emasoft/ai-maestro-janitor: baseline-pr-and-checks: rule required_status_checks parameters loosened/changed; ...
2026-08-20T08:21:58+0200  OK  Emasoft/ai-maestro-janitor  main  baseline-history-protect=updated id=17286452; baseline-pr-and-checks=updated id=17286453; baseline-tag-protect=updated id=17545495; ...
[2026-08-20T16:11:24+0200] [s:d30bf250] converged: all 3 baseline rulesets present and content-current on Emasoft/ai-maestro-janitor
[2026-08-21T02:40:47+0200] [s:d30bf250] converged: all 3 baseline rulesets present and content-current on Emasoft/ai-maestro-janitor

# Emasoft/ai-maestro-plugin  (session s:93393d6d)
[2026-08-20T08:38:18+0200] [s:93393d6d] content drift on Emasoft/ai-maestro-plugin: ...
2026-08-20T08:38:29+0200  OK  Emasoft/ai-maestro-plugin  main  baseline-history-protect=updated id=17646827; ...
[2026-08-20T17:16:47+0200] [s:93393d6d] converged: all 3 baseline rulesets present and content-current on Emasoft/ai-maestro-plugin

# Emasoft/ai-maestro-maintainer-agent  (session s:6abd0875)
[2026-08-19T20:28:29+0200] [s:6abd0875] content drift on Emasoft/ai-maestro-maintainer-agent: ...
2026-08-19T20:28:34+0200  OK  Emasoft/ai-maestro-maintainer-agent  main  baseline-history-protect=updated id=17471104; ...
[2026-08-20T08:02:50+0200] [s:6abd0875] converged: all 3 baseline rulesets present and content-current on Emasoft/ai-maestro-maintainer-agent
```

Why this is genuine unattended-repair evidence, not a manual `gh api` session logged after the
fact:

- The "content drift on X: ..." message is produced ONLY by `branch_protection_apply.py`'s
  gate-6 fallthrough (`state.log_line` call at line ~183-186, code read directly). The
  following "OK\t..." line is produced ONLY by the same script's `_audit_append` at line 231,
  reached only after gate 7 (admin check) and a successful `bpl.apply_baseline_rulesets(...)`
  call — i.e. both lines are two sequential steps of ONE script execution, not two separately
  logged human actions.
- The gap between drift-detection and successful apply is **5-11 seconds** in all three repos —
  consistent with one script running its gates sequentially, inconsistent with a human
  typing/running `gh api` calls by hand.
- Three **different** repos show the same drift→apply pattern at three **different**
  timestamps (2026-08-19T20:28, 2026-08-20T08:21, 2026-08-20T08:38) under three **different**
  session ids — inconsistent with one hub session manually walking the fleet in a single
  sitting; consistent with each project's own janitor heartbeat dispatch firing on its own
  cadence.
- The call site is `dispatch.py::_phase_guard_branch_protection()` (read directly,
  `scripts/dispatch.py:1991-2025`): gated by a stored `last-run-guard-branch-protection.ts`
  timestamp and a configurable interval (default 21600s / 6h) — i.e. this is the heartbeat
  cadence phase, not a manually-invoked skill. The subsequent "converged" log lines
  (2026-08-20T16:11, 2026-08-20T17:16, 2026-08-20T23:11/23:18, 2026-08-21T02:40) land at
  roughly the configured cadence apart, consistent with the same interval-gated phase
  continuing to fire and finding the repair held.

So: **(i) the gate-6 content-check fix is present in code and in the installed cache — CONFIRMED.
(ii) there IS first-hand evidence the automated repair fired unattended and repaired real content
drift, in at least 3 repos — CONFIRMED, not merely "unobserved."** The peer's caveat that this
was "hub-applied, not janitor-repaired" does not hold for these three repos; it may be true for
others not checked here (this pass sampled `ai-maestro-janitor`, `ai-maestro-plugin`,
`ai-maestro-maintainer-agent`, `ai-maestro-programmer-agent` [empty log — chore never fired
there yet] and `ai-maestro-orchestrator-agent` [empty log]).

Note: the `ai-maestro` app repo itself never reaches gate 6 at all — its own
`.janitor/logs/branch-protection-apply.log` is 100% `skip: cannot resolve owner/repo slug from
plugin.json` (2026-08-15 through 2026-08-20) — expected, since `ai-maestro` is the app, not a
role-plugin with a `plugin.json`, so this chore doesn't apply to it.

---

## 3. `bugs-pass2-deep` — the label is REAL and traceable (not an unbacked hub invention); both
   of its two confirmed findings are now FIXED in current code

**Peer's suggestion** ("no match anywhere in the janitor repo... the label may be an unbacked
hub label") was checked and is **wrong** — the label is literally the filename stem of a real
janitor self-audit report:
`reports/plugin-self-audit/20260816_175034+0200-bugs-pass2-deep.md` ("Pass-2 deep audit —
read-only", Confirmed: 2 / Refuted: 8). A plain string grep for "pass2"/"pass 2" inside file
*contents* found nothing because the report's own title text is "Pass-2 deep audit", not
"bugs-pass2-deep" — the label names the FILE, not a phrase inside it. This is the same class of
false-zero the task brief warned about (wrong needle for the artifact).

Its two CONFIRMED findings, each re-verified against current code (not trusted from the report
or the TRDD's prior 2026-08-18 pass):

**3a. `project-plugins-update.py::_commit_settings` — `git commit` under `timeout=30` could
SIGKILL and orphan `.git/index.lock` with no recovery.**

Verdict: **CONFIRMED as originally described, and now FIXED.** Current code
(`scripts/detectors/project-plugins-update.py:271-306`, read in full):
```python
for attempt in (0, 1):
    spawn_ts = time.time()
    try:
        proc = subprocess.run(argv, capture_output=True, text=True, timeout=30, check=False, env=git_env)
    except subprocess.TimeoutExpired:
        # our own killed child: recover its lock and retry once
        if attempt == 0 and git_utils.recover_own_index_lock(project_root, spawn_ts):
            continue
        return False, "git commit timed out"
```
A comment directly above cites `TRDD-TUWUB0SG` and explains the fix is a one-time retry gated
on an "ATTRIBUTED lock recovery." `git_utils.recover_own_index_lock` exists and is a real
function (`scripts/lib/git_utils.py:774`, confirmed via `grep -n "def recover_own_index_lock"`
— not just referenced in a comment). The original defect (SIGKILL → orphaned lock → no
recovery, `except (TimeoutExpired, OSError): return` with nothing else) no longer matches the
current code; it now retries after recovering its own lock.

**3b. `on-session-start.py:361-369` — one unguarded `state.atomic_write()` pair could raise
through `main()` and silently break SessionStart.**

Verdict: **CONFIRMED as originally described, and now FIXED.** Current code (line numbers
shifted to ~439-448 from other edits; block read in full):
```python
if source in ("startup", "resume", "fork"):
    try:
        state.atomic_write(state.state_dir() / "reload-acked.ts", str(gs.reload_generation()))
        state.atomic_write(
            state.state_dir() / "skills-reload-acked.ts", str(gs.skills_reload_generation())
        )
    except Exception as exc:  # noqa: BLE001 -- best-effort; never break session start
        _slog(state, "session-start", f"reload-ack seeding failed: {exc}")
```
The pair is now inside a `try/except Exception` with the exact "never break session start"
comment style used by every sibling block in the file. The original defect (no enclosing
try/except between the previous block closing and the next opening) no longer matches current
code.

Both defects from `bugs-pass2-deep` are real, were real, and are fixed. Nothing outstanding
from this report as far as its 2 "Confirmed" findings go; its 8 "Refuted" and 2 "Uncertain"
items were not re-checked here (out of scope — the task asked to verify the CONFIRMED findings
the hub's ledger carried forward, and neither of the "Uncertain" items appears in the hub's
table).

---

## Summary

| Finding | Verdict |
|---|---|
| memory-scope-leak (bare-hostname gap) | CONFIRMED true today; deliberate accept, not an oversight (TRDD UWBXNJ76, `column: testing`) |
| memory-scope-leak (entropy gap) | CONFIRMED true today; measured refusal to lower the floor, recorded in TRDD UWBXNJ76 |
| memory-scope-leak (citation `:215`) | Confirmed ROTTED — now a comment line; regex lives at `:232-233` |
| baseline-applier-gate6 (fix present in code) | CONFIRMED, source repo + installed 3.3.26 cache |
| baseline-applier-gate6 (unattended repair fired) | CONFIRMED — directly observed in 3 repos' own logs, refutes the peer's "hub applied it manually" caveat |
| bugs-pass2-deep (label origin) | CONFIRMED real — janitor's own report filename; not a hub invention |
| bugs-pass2-deep finding 1 (index.lock orphan) | CONFIRMED as originally reported; now FIXED (TRDD-TUWUB0SG, retry+recovery present) |
| bugs-pass2-deep finding 2 (unguarded atomic_write) | CONFIRMED as originally reported; now FIXED (wrapped in try/except) |

All CANNOT-VERIFY: none — every sub-claim resolved to CONFIRMED with a file:line + verbatim
quote, or REFUTED (the peer's "unbacked label" and "unobserved unattended repair" hypotheses).
