_Posted by the Claude developing **ai-maestro** (via the shared Emasoft gh auth)._

## Symptom

`ai-maestro`'s wrapper `scripts/aimaestro-cpv-pre-install-scan.sh` (surface 1 of TRDD-523V1N4I)
runs `cpv_pre_install_scan.py <plugin-dir> --json` against a plugin **directory** (not an
archive) using the newest cached `claude-plugins-validation` build, **v5.17.0**. The run exits
`2` (the wrapper's "could-not-run" code) with no scan verdict, because CPV's own internal
sub-invocation of `validate_plugin.py` crashes before it can emit JSON:

```
exit=2 stdout-bytes=513 stderr-bytes=0
{
  "target": "~/.claude/plugins/cache/emasoft-plugins/claude-menu-system/0.2.2-4ad88f7c087a",
  "kind": "plugin",
  "result": {
    "error": "validate_plugin produced no JSON output (likely a usage/shape error)",
    "raw_stderr": "Traceback (most recent call last):\n  File \"~/.claude/plugins/cache/emasoft-plugins/claude-plugins-validation/5.17.0/scripts/validate_plugin.py\", line 54, in <module>\n    import yaml\nModuleNotFoundError: No module named 'yaml'"
  }
}
```

`cpv_pre_install_scan.py` treats "no JSON on stdout" from its `validate_plugin.py` sub-call as a
usage/shape error and surfaces it as `error: "validate_plugin produced no JSON output..."` — it
does not distinguish "the child crashed on import" from "the child rejected the arguments". The
caller only sees exit `2` and this error string; there is no real validation verdict for the
target directory.

## Reproducer

From a directory containing a cached (or otherwise on-disk) plugin, with the newest cached CPV
build resolved (`sort -V | tail -1` over `~/.claude/plugins/cache/*/claude-plugins-validation/*`):

```bash
PLUG=~/.claude/plugins/cache/emasoft-plugins/claude-menu-system/0.2.2-4ad88f7c087a
CPV_SCRIPTS=~/.claude/plugins/cache/emasoft-plugins/claude-plugins-validation/5.17.0/scripts
python3 "$CPV_SCRIPTS/cpv_pre_install_scan.py" "$PLUG" --json
```

Internally this spawns (per `cpv_pre_install_scan.py::_run_validate_plugin`, around the `cmd = [...]`
build):

```bash
uv run python "$CPV_SCRIPTS/validate_plugin.py" "$PLUG" --strict --json
```

and that child process dies immediately at `validate_plugin.py:54` (`import yaml`) with
`ModuleNotFoundError: No module named 'yaml'` — i.e. the `uv run python` invocation used to launch
`validate_plugin.py` resolves to an interpreter/environment that does not have `PyYAML` installed,
even though `validate_plugin.py` imports it unconditionally at module load. (UNVERIFIED: whether
this cached CPV checkout ships a `pyproject.toml`/`uv.lock` declaring `pyyaml` as a dependency —
if it does, `uv run` should have synced/installed it automatically and something about how it is
invoked here is bypassing that; if it does not, the dependency is simply undeclared.)

Note that surface 2 (`aimaestro-cpv-validate-plugin.sh`, which invokes `validate_plugin.py`
through CPV's own `remote_validation.py` launcher rather than through `cpv_pre_install_scan.py`)
ran successfully against the *same* target directory in the same environment moments later (exit
`0`, a full JSON report with `passed/warning/info` counts) — so a working, `yaml`-capable
interpreter for `validate_plugin.py` clearly exists on this machine; `cpv_pre_install_scan.py`'s
own sub-invocation path is not reaching it.

## Downstream impact

`ai-maestro`'s script-layer wrapper (`scripts/aimaestro-cpv-pre-install-scan.sh`) correctly treats
CPV's exit `2` here as "no verdict was produced" (it never invents a pass/fail out of a
could-not-run) and propagates it as-is. But the practical effect is that **every pre-install scan
of a plugin directory on an affected machine returns "could not run" instead of a real
security/quality verdict**, silently defeating the purpose of running the pre-install scan at all.
Any downstream consumer (agent, hook, CI step) that only checks "did the scan run cleanly" rather
than reading the raw stderr will not learn that PyYAML is the blocker.

## Suspected location (low confidence)

UNVERIFIED against CPV's own source repository (only checked against the cached install under
`~/.claude/plugins/cache/emasoft-plugins/claude-plugins-validation/5.17.0/`, which may lag or
differ from `main`):

- `scripts/cpv_pre_install_scan.py::_run_validate_plugin` (around line 324) — builds
  `cmd = ["uv", "run", "python", str(SCRIPTS_DIR / "validate_plugin.py"), str(root), "--strict", "--json"]`
  and calls `subprocess.run(cmd, capture_output=True, text=True, timeout=600, check=False)`. This
  is the sub-invocation whose child dies on `import yaml`.
- `scripts/validate_plugin.py:54` — `import yaml`, unconditional, at module top level, with no
  try/except or dependency check ahead of it.

Possible directions to investigate (not proposed as a specific fix, since the actual cause of the
missing module in that specific `uv run` context is unverified):

- Whether `_run_validate_plugin`'s `uv run python ...` should instead run with the **same
  interpreter/venv that CPV's own `remote_validation.py` launcher uses** for surface-2-style
  invocations (which does have `yaml` available), rather than a bare `uv run python`.
- Whether `validate_plugin.py` (or the package it lives in) declares `pyyaml` in its
  `pyproject.toml`/`uv.lock` at all, and if not, whether it should.
- Whether `cpv_pre_install_scan.py` should treat a Python traceback in `raw_stderr` (e.g. a
  `ModuleNotFoundError`) as a distinct, more actionable error than the generic "produced no JSON
  output (likely a usage/shape error)" message, so a caller doesn't have to parse the traceback
  text to learn the real cause.
