---
scenario: SCEN-025_kanban-with-github-project
related_report: reports/scenarios-runner/SCEN-025_2026-05-04T12-16-23Z.report.md
generated_at: 2026-05-04T12:16:23Z
verdict_summary: STUCK at setup — fixture infrastructure missing
total_proposals: 11
p0_count: 2
p1_count: 4
p2_count: 3
p3_count: 2
---

# SCEN-025 — 11th-HOUR Proposals

These proposals target the **fundamental scenario authoring + tooling gap**
that prevented SCEN-025 from running at all. The actual scenario test logic
(Kanban ↔ GitHub Project sync, R12 BLOCKED regression) has not been exercised
this run — once the fixture infrastructure is in place, a follow-up run will
exercise S003-S016 and likely produce its own findings.

The codebase already implements the GitHub Project sync feature (verified via
`grep`: `services/teams-service.ts` has `githubProject` field, `lib/github-project.ts`
exists, `components/sidebar/TeamListView.tsx` has the URL parser at lines 362-447,
`components/teams/TeamCreationWizard.tsx` has a "GitHub Project" wizard step,
team type has `kanbanConfig` field). So the test target is real — only the
fixture is missing.

---

## P0-PROPOSAL-001: Provision the SCEN-025 GitHub fixture infrastructure

**Priority rationale:** Without this, SCEN-025 cannot run, and the GitHub
Project sync feature has no integration-test coverage in the autonomous
batch. Every batch run silently produces SETUP_FAIL for SCEN-025.

**Problem:** The scenario references three resources that never existed:
1. GitHub repo `Emasoft/scen025-kanban-fixture`
2. GitHub Project named "SCEN-025 Fixture Board" with columns Backlog,
   Pending, In Progress, Review, Completed (5 columns)
3. Local clone at `tests/scenarios/fixtures/git/scen025-kanban-fixture/`
   with tag `scenario-start`

**Root cause:** Authoring oversight — the scenario was written assuming the
infrastructure would be created in advance, but no follow-up author task
ever did so. Compare SCEN-018: it has the same fixture pattern (GitHub
repos as fixtures), but its `setup-SCEN-018.sh` calls `fixture_github_repo`
which idempotently creates the repos via `fixture-helpers.sh`. SCEN-025
got the generic 6-line wrapper instead.

**Concrete fix (one-time prep, ~15 min for a human):**

```bash
# Step 1 — create the empty repo with a README + LICENSE
gh repo create Emasoft/scen025-kanban-fixture --public \
    --description "SCEN-025 scenario test fixture — safe to ignore" \
    --add-readme

# Step 2 — clone, tag scenario-start at the empty initial commit
git clone https://github.com/Emasoft/scen025-kanban-fixture.git /tmp/scen025-fix
cd /tmp/scen025-fix
git tag scenario-start
git push origin scenario-start

# Step 3 — copy into the fixture cache the runner expects
mkdir -p ~/ai-maestro/tests/scenarios/fixtures/git/
cp -r /tmp/scen025-fix ~/ai-maestro/tests/scenarios/fixtures/git/scen025-kanban-fixture

# Step 4 — create the GitHub Project board
gh project create --owner Emasoft --title "SCEN-025 Fixture Board"
# Note the project number returned (probably 2 since KANBAN-TEST is 1)

# Step 5 — configure the Status field options (5 columns)
PROJECT_NUM=<from step 4>
gh project field-list $PROJECT_NUM --owner Emasoft \
    --format json | jq -r '.fields[] | select(.name=="Status").id'
# Use the field ID to add options Backlog, Pending, In Progress, Review, Completed
# via the GraphQL ProjectV2SingleSelectField mutation — gh CLI does not
# expose option-add directly as of 2026-04, so use:
gh api graphql -f query='mutation($field: ID!, $option: String!) { ... }'
# (Full mutation text in P1 PROPOSAL-002.)

# Step 6 — link the project to the repo
gh project link $PROJECT_NUM --owner Emasoft --url https://github.com/Emasoft/scen025-kanban-fixture
```

**Verification command:**

```bash
gh repo view Emasoft/scen025-kanban-fixture --json name && \
gh project view <num> --owner Emasoft && \
git -C tests/scenarios/fixtures/git/scen025-kanban-fixture describe --tags --exact-match
# All 3 must succeed before re-running SCEN-025.
```

After this is done, **also update `setup-SCEN-025.sh`** to look like
`setup-SCEN-018.sh` so the GitHub side is auto-restored on every run. See
P1-PROPOSAL-002.

---

## P0-PROPOSAL-002: Update scenario frontmatter to embed the project number

**Priority rationale:** The scenario hardcodes `project number 1` in
S011, but if `Emasoft/scen025-kanban-fixture` is the second project on the
account, its number will be 2 (KANBAN-TEST is already #1). A new author
running fixture provisioning today would create project #2, then SCEN-025
S011 would silently link the wrong board.

**Problem:** Step S011 says "Type owner `Emasoft`, repo
`scen025-kanban-fixture`, project number `1`. Click 'Link GitHub Project'."
The number is hardcoded in the prose.

**Concrete fix:**

1. Make the project number a frontmatter variable:

```yaml
# Add to frontmatter
github_project_number: 1   # MUST match the actual project number on Emasoft's account
```

2. Update S011 action prose to reference `<github_project_number>` rather
   than the literal `1`.

3. After P0-PROPOSAL-001 prep, update this field to the real number.

**File to edit:** `tests/scenarios/SCEN-025_kanban-with-github-project.scen.md`

**Verification:** Re-running setup after fixture prep should not require
editing the scenario — only the frontmatter field — to match a different
project number.

---

## P1-PROPOSAL-001: Extend `fixture-helpers.sh` with `fixture_github_project_v2`

**Priority rationale:** The fixture-helpers library is the canonical home
for idempotent fixture provisioners. Right now it covers GitHub repos
(`fixture_github_repo`) but not Project boards. As more scenarios start
exercising kanban ↔ GitHub Project sync, the helper will be reused.

**Problem:** Provisioning a GitHub Project v2 with specific columns
requires GraphQL — `gh project create` only sets the title; column
options on the Status field require `ProjectV2SingleSelectField` GraphQL
mutations. Every new scenario that needs this writes the same boilerplate.

**Concrete fix:** Add a function to `tests/scenarios/scripts/fixture-helpers.sh`:

```bash
# Usage: fixture_github_project_v2 <owner> <title> [column1,column2,...]
#
# Idempotent: looks up an existing project with the given title; if absent,
# creates it and configures the Status field options. Returns the project
# number on stdout.
fixture_github_project_v2() {
    local owner="${1:?fixture_github_project_v2: missing owner}"
    local title="${2:?fixture_github_project_v2: missing title}"
    local columns="${3:-Backlog,Pending,In Progress,Review,Completed}"
    need gh

    local existing
    existing=$(gh project list --owner "$owner" --format json \
        | jq -r --arg t "$title" '.projects[] | select(.title==$t) | .number' \
        | head -1)

    if [ -n "$existing" ]; then
        log "project '$title' already exists (number $existing)"
        echo "$existing"
        return 0
    fi

    log "creating project '$title' under $owner"
    local out
    out=$(gh project create --owner "$owner" --title "$title" --format json)
    local num
    num=$(echo "$out" | jq -r '.number')
    local proj_id
    proj_id=$(echo "$out" | jq -r '.id')

    # Configure Status field — get its ID
    local status_field_id
    status_field_id=$(gh project field-list "$num" --owner "$owner" --format json \
        | jq -r '.fields[] | select(.name=="Status") | .id')

    # GitHub default Status options are Todo, In Progress, Done. Replace with the
    # requested list. As of 2026-04 gh CLI does not expose option mutation,
    # so use the GraphQL endpoint.
    local mutation_query='
mutation($input: UpdateProjectV2SingleSelectFieldInput!) {
  updateProjectV2SingleSelectField(input: $input) {
    projectV2Field { ... on ProjectV2SingleSelectField { id } }
  }
}'
    # Build options JSON from the column list
    local options_json
    options_json=$(echo "$columns" | tr ',' '\n' | jq -R -s -c '
        split("\n") | map(select(length > 0))
        | map({name: ., color: "GRAY", description: ""})')
    gh api graphql -f query="$mutation_query" \
        --field "input[fieldId]=$status_field_id" \
        --field "input[name]=Status" \
        --raw-field "input[singleSelectOptions]=$options_json" >/dev/null

    log "project $num configured with columns: $columns"
    echo "$num"
}
```

**File to edit:** `tests/scenarios/scripts/fixture-helpers.sh` (insert between
`fixture_github_repo_delete` and `_fixture_apply_buggy_python`).

**Verification:**
```bash
source tests/scenarios/scripts/fixture-helpers.sh
fixture_github_project_v2 Emasoft "SCEN-025 Fixture Board"
# Should print a number on stdout, no errors.
gh project field-list <number> --owner Emasoft --format json \
    | jq '.fields[] | select(.name=="Status") | .options[].name'
# Should print the 5 column names.
```

---

## P1-PROPOSAL-002: Rewrite `setup-SCEN-025.sh` in the SCEN-018 style

**Priority rationale:** Once the helper from P1-PROPOSAL-001 exists, the
setup script can stop relying on "scenario author prepares this in advance"
and become self-healing across runs. Every new SCEN-025 run idempotently
re-creates the repo + project board if they have been deleted (e.g. by
manual cleanup between batch runs).

**Problem:** Current setup is 6 lines:
```bash
exec "$(dirname "$0")/scenario-setup.sh" 025 "$@"
```
That hands fixture preparation back to the human author. The actual code
that should provision the GitHub side is missing.

**Concrete fix:** Rewrite `tests/scenarios/scripts/setup-SCEN-025.sh`:

```bash
#!/usr/bin/env bash
# SCEN-025 setup — Kanban with GitHub Project sync.
#
# Step 1: shared rewipe-list/fixtures (from scenario frontmatter).
# Step 2: SCEN-025 custom extras — provision GitHub repo + Project board,
#         configure Status field columns, link them, prepare the local clone.

set -eu
SCRIPTS_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Step 1: shared backups + fixture checks
"$SCRIPTS_DIR/scenario-setup.sh" 025 "$@" || true   # may complain about
                                                     # missing local clone — we
                                                     # bootstrap it below

# Step 2: SCEN-025-specific extras.
# shellcheck source=fixture-helpers.sh
source "$SCRIPTS_DIR/fixture-helpers.sh"
log "=== SCEN-025 custom extras ==="

# 2a. Provision the empty fixture repo (idempotent).
fixture_github_repo "Emasoft/scen025-kanban-fixture" empty

# 2b. Ensure local clone exists with scenario-start tag.
FIXTURE_LOCAL="$PROJECT_ROOT/tests/scenarios/fixtures/git/scen025-kanban-fixture"
if [ ! -d "$FIXTURE_LOCAL/.git" ]; then
    log "cloning fixture into $FIXTURE_LOCAL"
    git clone --quiet "https://github.com/Emasoft/scen025-kanban-fixture.git" "$FIXTURE_LOCAL"
fi
if ! git -C "$FIXTURE_LOCAL" rev-parse --verify scenario-start >/dev/null 2>&1; then
    log "tagging scenario-start in $FIXTURE_LOCAL"
    git -C "$FIXTURE_LOCAL" tag scenario-start
    git -C "$FIXTURE_LOCAL" push origin scenario-start
fi
git -C "$FIXTURE_LOCAL" reset --hard scenario-start
git -C "$FIXTURE_LOCAL" clean -fdx

# 2c. Provision the Project board.
PROJECT_NUM=$(fixture_github_project_v2 Emasoft "SCEN-025 Fixture Board")
log "fixture Project board is number $PROJECT_NUM"
echo "$PROJECT_NUM" > "$STATE_DIR/scen025-project-number"

# 2d. Link the Project to the repo (idempotent — gh project link errors on
#     duplicate are ignored).
gh project link "$PROJECT_NUM" --owner Emasoft \
    --url "https://github.com/Emasoft/scen025-kanban-fixture" 2>/dev/null || true

# 2e. Kill stale tmux sessions + orphan agents from prior runs.
fixture_kill_tmux_by_prefix "scen025-"
fixture_kill_tmux_by_prefix "cos-scen025-"
fixture_delete_agents_by_prefix "scen025-"

log "=== SCEN-025 setup complete (project=$PROJECT_NUM) ==="
```

The runner reads `tests/scenarios/state/scen025-project-number` to know
the dynamic project number to feed into S011 (replaces the hardcoded `1`).

**File to edit:** `tests/scenarios/scripts/setup-SCEN-025.sh` (rewrite).

**Verification:** First run after fix should print `=== SCEN-025 setup
complete (project=N) ===` and exit 0. Re-run on the same machine should be
idempotent (no new repos, same project number).

---

## P1-PROPOSAL-003: Add a "fixture-prep" subsection to scenarios that need pre-prepared GitHub state

**Priority rationale:** The scenario rule says "scenario author prepares
this in advance" but doesn't provide a recipe — neither the original author
nor a future maintainer has guidance on how. Embedding the recipe in the
scenario file removes that friction.

**Problem:** A scenario reader who hits SETUP_FAIL today has no easy path
to recovery. They have to read `scenario-setup.sh` to find the rule, then
read `fixture-helpers.sh` to find available helpers, then write missing
helpers themselves.

**Concrete fix:** After the frontmatter and before "## Phase 0", add a
section like:

```markdown
## Fixture Prep (one-time, before first run)

This scenario depends on the following GitHub fixtures. They are NOT
auto-created by the runner; the scenario author or a maintainer prepares
them once, and `setup-SCEN-025.sh` (after P1-PROPOSAL-002) refreshes them
on every run.

### Prereq 1 — GitHub repo
- Name: `Emasoft/scen025-kanban-fixture`
- Visibility: public
- Description: "SCEN-025 scenario test fixture — safe to ignore"
- Initial state: README + LICENSE only
- Tag: `scenario-start` at the initial commit

### Prereq 2 — GitHub Project
- Owner: `Emasoft`
- Title: `SCEN-025 Fixture Board`
- Visibility: private (no need to make it public)
- Status field options (5 columns, replacing the GitHub default 3):
  Backlog, Pending, In Progress, Review, Completed
- Linked to Prereq 1 (so the Project picks up issues from the repo)

### One-time provisioning script

A maintainer can paste these commands once. The setup script then keeps
them in sync.

```bash
# (full script from P0-PROPOSAL-001 above)
```
```

**File to edit:** `tests/scenarios/SCEN-025_kanban-with-github-project.scen.md`
(insert between line 70 — frontmatter close — and the `## Phase 0` heading).

**Verification:** A new author who reads SCEN-025 top-down should be able
to provision and run it without grepping `scripts/`.

---

## P1-PROPOSAL-004: Add SCEN-025-style infrastructure check to the orchestrator pre-batch sweep

**Priority rationale:** Today the orchestrator only knows a scenario is
broken AFTER it tries to run setup. A pre-batch sweep that validates
fixture infrastructure could mark scenarios SETUP_FAIL up front so the
batch produces only verdicts on scenarios that can run.

**Problem:** When SCEN-025 sits 25 scenarios deep into a batch, the cron
fires its slot, runs setup, and blows ~30 sec on backup-then-fail. That
slot could have been used to run SCEN-026.

**Concrete fix:** Before transitioning `phase=master_setup → phase=running`
in the batch state machine, run a fast pre-flight check for each scenario:

```bash
preflight_scenario() {
    local nnn="$1"
    local scen_file=$(ls "tests/scenarios/SCEN-${nnn}_"*.scen.md | head -1)
    # parse_list git-fixtures
    while IFS= read -r url; do
        [ -z "$url" ] && continue
        local repo_name=$(basename "$url" .git)
        local local_path="tests/scenarios/fixtures/git/$repo_name"
        if [ ! -d "$local_path/.git" ]; then
            echo "PREFLIGHT_FAIL SCEN-$nnn — $url not cloned"
            return 1
        fi
    done <<< "$(parse_list git-fixtures)"
    # parse_list dir-fixtures similarly
    return 0
}
```

Mark `phase=preflight_skipped` for any scenario whose preflight fails so
the cron skips them and runs the rest of the batch. The preflight log goes
into the consolidated proposals file as a single batch summary.

**File to edit:** `.claude/skills/run-scenarios-batch/run-scenarios-batch.md`
or whatever script implements the batch state machine.

**Verification:** When a fixture is broken, the next batch reports
"SCEN-NNN PREFLIGHT_SKIPPED — git-fixture not cloned" instead of consuming
a cron slot for the failure.

---

## P2-PROPOSAL-001: Test the GitHub Project sync feature with a UNIT test, not a UI scenario

**Priority rationale:** A UI scenario for round-trip GitHub Project sync
is fragile — it depends on GitHub API rate limits, token scopes, fixture
account state, network timing. Unit tests against `lib/github-project.ts`
with a mocked `gh` CLI would give faster, more reliable feedback.

**Problem:** SCEN-025 needs ~30 seconds of real network round-trips per
step. A unit test could exercise the same logic in <1 sec without leaving
state behind on a real GitHub Project.

**Concrete fix:** Create `__tests__/lib/github-project.test.ts` (or wherever
project tests live) covering:
- `linkProject` validates owner/repo/number presence
- `createTask` calls `gh project item-add` with correct args
- `updateStatus` translates kanban column → Status field option
- `closeIssue` calls `gh issue close` and clears the project card

Mock the `gh` binary via `vitest.mock` or a stub binary in `tests/fixtures/bin/gh`.

The UI scenario then becomes a single smoke test: "can the user navigate
to the Link form and submit it?" — without exercising the round-trip end-
to-end. Round-trip is unit-tested.

**File to create:** `__tests__/lib/github-project.test.ts`

**Verification:** `yarn test` includes the new tests, all pass, takes
<5 sec.

---

## P2-PROPOSAL-002: Auto-detect existing GitHub Project by repo binding

**Priority rationale:** Today the scenario hardcodes `project number 1`
which is fragile (a fresh GitHub account has no projects, an established
account has many). The dashboard could query `gh api repos/<owner>/<repo>
/projects` and offer the linked Project as the default.

**Problem:** Step S011 has the user type `owner / repo / project number`
into 3 fields. A user who already linked a Project to their repo via
GitHub's web UI now has to find the number manually.

**Concrete fix:** In the team's "Link GitHub Project" form
(`components/sidebar/TeamListView.tsx` lines 519-553), after the user
enters `owner/repo`, fetch `gh project list --owner <owner>` server-side
and show a dropdown of existing projects (not just a free-text number
field).

```tsx
// pseudocode
const [projectOptions, setProjectOptions] = useState<ProjectOption[]>([])
useEffect(() => {
  if (owner && repo) {
    fetch(`/api/teams/<id>/github-project/list-options?owner=${owner}&repo=${repo}`)
      .then(r => r.json())
      .then(setProjectOptions)
  }
}, [owner, repo])
```

**File to edit:** `components/sidebar/TeamListView.tsx` (link form),
`app/api/teams/[id]/github-project/list-options/route.ts` (new — proxy
gh CLI on server-side).

**Verification:** Linking a Project no longer requires the user to know the
number. SCEN-025 step S011 simplifies to "select 'SCEN-025 Fixture Board'
from the dropdown".

---

## P2-PROPOSAL-003: Cleanup script should reset the GitHub Project board, not delete issues

**Priority rationale:** Step S020 of SCEN-025 calls `gh issue delete --yes`
which is destructive (issue numbers are not reusable on GitHub). If the
fixture repo accumulates issue gaps after every run, the issue history
becomes harder to read.

**Problem:** Per SCEN-025 line 233, cleanup runs:
```bash
gh issue list ... | xargs -I {} gh issue delete {} --repo Emasoft/scen025-kanban-fixture --yes
```

Issues 1, 2, 3 get permanently deleted. Next run creates 4. After 100 runs
the issue numbers jump 1→401.

**Concrete fix:** Use issue close + label instead of delete:
```bash
gh issue list --state open --repo Emasoft/scen025-kanban-fixture \
    --search "SCEN-025" --json number --jq '.[].number' \
    | xargs -I {} gh issue close {} --repo Emasoft/scen025-kanban-fixture
gh project item-list 1 --owner Emasoft --format json \
    | jq -r '.items[] | select(.content.title | test("SCEN-025")) | .id' \
    | xargs -I {} gh project item-archive 1 --owner Emasoft --id {}
```

**File to edit:** `tests/scenarios/SCEN-025_kanban-with-github-project.scen.md`
S020 action prose.

**Verification:** Re-running SCEN-025 doesn't produce ever-growing issue
numbers. The fixture board's history shows clear "test runs" archived but
not deleted.

---

## P3-PROPOSAL-001: Document the "scenario authoring fixture-prep is mandatory" rule prominently

**Priority rationale:** The 14-rule SCENARIOS_TESTS_RULES.md says fixture
preparation is the author's job, but it's buried in Rule 7 and the
fixture-fields subsection. A new author writing a SCEN-NNN with
`git-fixtures: [...]` may not realize they need a separate provisioning
step.

**Concrete fix:** Add a top-of-file callout to SCENARIOS_TESTS_RULES.md:

```markdown
> **CRITICAL — Read before authoring any new scenario:** if your scenario
> needs git fixtures (`git-fixtures` frontmatter field) or GitHub Projects,
> you MUST commit the provisioning recipe (either in a Fixture Prep section
> in the scenario file, or in a per-scenario setup script that calls
> `fixture_github_repo` / `fixture_github_project_v2`). The `setup-SCEN-NNN.sh`
> wrapper is NOT a provisioner. Skipping this step results in
> SETUP_FAIL on every batch run, exactly like SCEN-025 (2026-05-04).
```

**File to edit:** `tests/scenarios/SCENARIOS_TESTS_RULES.md` (top, after
the title).

---

## P3-PROPOSAL-002: Mark SCEN-025 deferred in the autonomous batch state until fixtures are ready

**Priority rationale:** Until P0-PROPOSAL-001 lands, every batch run will
SETUP_FAIL on SCEN-025. Marking it `deferred` in the batch's
`scenario_list` keeps the cron from wasting slots.

**Concrete fix:** In `tests/scenarios/state/autonomous-batch-state.json`,
change:
```json
"SCEN-025": { "status": "in_progress", ... }
```
to
```json
"SCEN-025": { "status": "deferred", "deferred_reason": "fixture infrastructure missing — see SCEN-025_2026-05-04T12-16-23Z.report.md", ... }
```

**File to edit:** `tests/scenarios/state/autonomous-batch-state.json`.

**Verification:** Next cron fire skips SCEN-025 (and SCEN-018) cleanly.

---

## Summary

This run produced ZERO scenario verdicts because the underlying fixture
infrastructure was never created. The fix is one-time provisioning work
(P0-PROPOSAL-001) plus a setup-script rewrite (P1-PROPOSAL-002) plus a
new helper (P1-PROPOSAL-001). All other proposals are quality-of-life
improvements for the next batch.

The codebase already supports the GitHub Project sync feature — only the
test fixtures are missing. After P0-PROPOSAL-001 lands, a follow-up
SCEN-025 run will exercise the round-trip and is likely to find its own
real bugs in `lib/github-project.ts` or the team-meeting kanban UI.
