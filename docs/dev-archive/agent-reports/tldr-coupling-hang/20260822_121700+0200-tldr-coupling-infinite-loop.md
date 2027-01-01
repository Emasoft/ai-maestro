# `tldr coupling` hangs on 18 lines of Python — reproducible, minimal

Found via a `[system-daemon-runaway]` heartbeat alert, 2026-08-22 ~12:10.
**This is a bug in `~/Code/tldr-code`, a DIFFERENT project.** Per
`~/.claude/rules/how-to-fix-issues-of-other-projects.md` nothing there was edited,
and the process was NOT killed — that is the owner's call.

## The process tree

```
60077  cargo test --workspace --no-fail-fast          41:05 elapsed
 └ 18418  target/debug/deps/path_and_schema_cleanup_v3-d731ed529886a03e   18:13
    └ 18433  target/debug/tldr coupling <a>/mod.py <b>/client.py --format json -q
```

## Measurements (first-hand)

| quantity | value | how |
|---|---|---|
| live CPU | **91.1%** | cpu_time delta 18.21 s over 20 s wall — an INTERVAL, not `%cpu` |
| `ps %cpu` | 77.4 → 96 | the ~1-minute decaying average; quoted only for provenance |
| lifetime ratio | 16:17 CPU / 17:38 elapsed ≈ 92% | saturated its whole life |
| RSS | 675 → 678 MB over 50 s (~3.6 MB/min) | six-sample SERIES, not one reading |
| inputs | `mod.py` 10 lines / 239 B · `client.py` 8 lines / 105 B | `wc` |

**Eighteen lines of ordinary Python, 18 minutes at 91% of a core.** Even a debug
build does that instantly. This is an infinite loop, not slow work.

## Correcting the alert's own wording

The alert says *"investigate before it exhausts the host."* Measured, it is **not** on
that trajectory: ~678 MB growing ~3.6 MB/min, against ~1.4 GB free pages plus ~1.71 M
inactive pages (~28 GB reclaimable). One core, slow growth. The phrase is the alert's
generic tail, not a measured claim — worth stating so nobody escalates on it.

What IS true and matters: **the `cargo test --workspace` run will never finish.**

## The repro

Both fixtures are copied beside this report (`mod.py`, `client.py`) because the `/tmp`
originals will be reclaimed. They are unremarkable — a 3-method class and a client that
imports it:

```python
# mod.py
class Service:
    def __init__(self, name): self.name = name; self.count = 0
    def increment(self): self.count += 1; return self.count
    def label(self): return self.name + ":" + str(self.count)

# client.py
from .mod import Service
def boot():
    s = Service("x"); s.increment(); s.label(); return s
```

```
tldr coupling <dir-a>/mod.py <dir-b>/client.py --format json -q
```

Note the two files sit in **separate directories** while `client.py` uses a **relative
import** (`from .mod import Service`) that cannot resolve to the other directory. A
resolver that retries or walks parents on an unresolvable relative import is the first
place to look — but that is a hypothesis from reading the fixture, NOT a measurement,
and it should not be reported upstream as a diagnosis.

## Options (owner's call)

1. **File an issue** on the tldr-code repo with the repro above. Recommended.
2. **Fork → clone to /tmp → fix → PR**, only if the owner wants me to author the patch.
3. Kill pids 18433/18418/60077 to free the core and unwedge the test run — destructive
   to an in-flight test run, so not done here.
