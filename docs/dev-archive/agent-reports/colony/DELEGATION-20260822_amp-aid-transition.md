# Delegation plan — AMP/AID transition verification + abstraction-layer schema

Owner request (2026-08-22): verify the AMP/AID transition into ai-maestro is complete;
scripts installed by the ai-maestro installer; **ai-maestro installs SCRIPTS, plugins
install SKILLS**; harness scripts live in the ai-maestro repo; render the architecture
schema as SVG in the README.

Gate open: 3 units.

## Verification already completed FIRST-HAND (not delegated)

| claim | evidence |
|---|---|
| installer DOES install amp/aid/aimaestro scripts | `install-messaging.sh:630` globs `"$SCRIPTS_DIR"/amp-*.sh`; `:755` globs `"$SCRIPTS_DIR"/*.sh` |
| 50 skill-facing scripts form a FROZEN-CLI contract | `scripts/script-manifest.json` — aid 6 · aimaestro 16 · amp 28; 10 libs excluded |
| deployed vs source | `check-script-drift.mjs` → exit 1: 47 compared, 45 identical, **1 drifted, 1 missing** |
| skills live in the PLUGIN | `ai-maestro-plugin@3.1.31` ships `agent-identity` + `agent-messaging`; ships **zero** `amp-*.sh`/`aid-*.sh` |
| repo ships no skills | `ai-maestro/skills/` contains only `.DS_Store`, untracked, 0 tracked files |
| the 4 constants have zero consumers | `AMP_PLUGIN`/`AID_PLUGIN` appear ONLY in `lib/ecosystem-constants.ts` + `scripts/ecosystem-config.sh` |

### Gaps found

1. `aimaestro-check-decoupling.sh` — **never installed**; agents calling it get command-not-found.
2. `aimaestro-trdd.sh` — deployed copy **stale** (Aug 21 16:07 / 627 lines vs source 21:55 / 630). Redeploy is the safe direction; nothing is lost.
3. `check-script-drift.mjs:26` filters `/^(amp|aimaestro)-.*\.sh$/` — **blind to all 6 `aid-*` scripts**. Verified: the regex rejects `aid-auth.sh`, `aid-token.sh`.
4. Four constants `AMP_PLUGIN_NAME/REPO`, `AID_PLUGIN_NAME/REPO` — obsolete by design now that AMP/AID are in-repo scripts + API with skills in the core plugin.

Gap 2's remediation (`./install-messaging.sh -y`) is **all-or-nothing and touches the
user's machine** (plugins, marketplaces, ~/.local/bin). Owner action — not run here.

## Units

| # | Unit | Files (owned) | Worker | Acceptance | Status |
|---|------|---------------|--------|------------|--------|
| 1 | Un-blind the drift checker to the `aid-*` family | `scripts/check-script-drift.mjs` | me | checker reports >47 compared and lists aid scripts; neuter reverting the regex must redden a test | **verified** |
| 2 | Delete the 4 obsolete SSOT constants | `lib/ecosystem-constants.ts`, `scripts/ecosystem-config.sh` | worker-2 | `grep -c AMP_PLUGIN\|AID_PLUGIN` = 0 repo-wide; tsc clean | **verified** |
| 3 | Architecture SVG + README section | `docs/img/abstraction-layer.svg`, `README.md` | worker-3 | SVG renders standalone; README references it; no external assets | **verified** |

File ownership is disjoint. No two workers touch the same file.


## Evidence — every line below was re-run by me AFTER the worker reported

**Unit 1** (mine, commit `6ae81cde`)
- `node scripts/check-script-drift.mjs` → **47 compared → 54 compared**, 45 → 52 identical.
  The delta is exactly the 7 `aid-*.sh`; none had drifted, but nothing could have said so.
- `npx vitest run tests/unit/installed-script-drift.test.ts` → 10 passed (6 pre-existing + 4 new).
- `scripts/dev/neuter -f lib/installed-script-drift.ts -e 's{\^\(amp\|aid\|aimaestro\)}{^(amp|aimaestro)}'`
  → **1 red / 9 green**, red = "REGRESSION — the aid-* family is tracked". Restore verified by
  blob hash. One red, and it is the intended one, so that character is pinned by exactly one test.
- `npx tsc --noEmit` → exit 0, 0 errors.

**Unit 2** (worker-2)
- `grep -rn "AMP_PLUGIN\|AID_PLUGIN" lib scripts app services install*.sh` → **0 hits**.
- `git diff --stat` → 12 deletions across exactly the 2 owned files, nothing else.
- Read the diff in full: removes only the four constants and their two doc comments, and leaves
  the adjacent `SKILL_PLUGIN_REPO` (a different, still-live constant) intact.
- `bash -n scripts/ecosystem-config.sh` → exit 0. `npx tsc --noEmit` → 0 errors.

**Unit 3** (worker-3)
- SVG parses (`xml.dom.minidom`); 5343 bytes; `viewBox="0 0 1200 420"`.
- **0** `<script>`, **0** external `<image>` — safe under GitHub's SVG sanitizer.
- Arrows genuinely double-headed: 3x `marker-start` + 3x `marker-end` on one `<marker>` with
  `orient="auto-start-reverse"` — the correct construction (a plain `auto` marker at the start
  would point the wrong way).
- **Rendered it** (`qlmanage -t`) and read the PNG: four boxes, three double-headed arrows, two
  distinct dashed repo groupings, Scripts highlighted as the boundary. Text accurate —
  `amp 28 · aimaestro 16 · aid 6 = 50` matches `script-manifest.json` as I measured it.
- `grep -c abstraction-layer.svg README.md` → 1.

### A gap I introduced, caught in verification and fixed by me

The owner's schema carried a note: "after the PR, Emasoft/ai-maestro repo will be replaced by the
original upstream repo, but the plugins will remain under Emasoft owner." It was in worker-3's
brief and **absent from its acceptance list**, so a truthful `[DONE]` could not reveal that it was
missing — and it was (0 hits for `upstream` in both SVG and README). I added it to the README.
**The defect is the brief's, not the worker's**: an edit requested but not listed as a check is
unreportable by construction.
