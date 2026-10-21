/**
 * End-to-end tests for the pillar CLIs (`trddgrep`, `prrdgrep`, `specgrep`, `memgrep`).
 *
 * NO MOCKS. Every test here spawns the REAL binary that is on PATH
 * (`~/.local/bin/trddgrep` etc., which dispatch to this checkout's
 * `scripts/*.mjs` via `~/.local/share/aimaestro/install-root` — see
 * `scripts/pillar-cli`) against a throwaway temp corpus built with
 * `--design-dir`. The point of an e2e suite is to pin what actually ships
 * on the user's PATH, so mocking any of this would test nothing.
 *
 * Every fixture lives under `os.tmpdir()` and is deleted in `afterEach`.
 * No test ever points a command at this repo's own `design/` or at
 * `~/.claude/`. Test 29 (containment) asserts the developer's real
 * `~/.aimaestro` state dir is byte-for-byte the same set of entries
 * before and after this whole file's tests ran.
 *
 * Exit-code trichotomy pinned throughout: 0 clean/answered, 1 findings/no-match,
 * 2 could-not-run. Never collapsed to a boolean.
 *
 * Tests 17 and 18 are CHARACTERIZATION tests — they pin a known, currently-shipping
 * defect (found and confirmed by hand against the real CLI before writing this file).
 * If either one goes red, the defect was FIXED — update/remove it deliberately rather
 * than "fixing" the test back to green.
 */
import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { afterEach, describe, expect, it } from 'vitest';

const REAL_STATE = path.join(os.homedir(), '.aimaestro');
const TMP_DIRS: string[] = [];

function realStateListing(): string[] {
  // RECURSIVE, and the shallow version is why this suite leaked for its whole life. A
  // top-level readdir sees `pillar-index` — an entry that ALREADY EXISTS — so every file
  // the pillar CLIs wrote inside it was invisible to the very guard watching the directory.
  // Measured 2026-09-13: 89 files in two hours, 259 accumulated, while this test passed.
  if (!fs.existsSync(REAL_STATE)) return []
  const out: string[] = []
  const walk = (dir: string, prefix: string) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const rel = prefix ? `${prefix}/${e.name}` : e.name
      out.push(rel)
      // `statusline-state/` is NOT descended: every running Claude Code session rewrites its
      // own file there (and rotates `.aim-bak-*` copies) every few seconds, so its contents
      // change under ANY test run on a machine with a live session. Measured 2026-10-07: 213
      // of 213 differing paths in a failing run were under it, none anywhere else. The pillar
      // CLIs never write there. The directory ENTRY is still listed, so its appearance or
      // disappearance is still caught.
      if (e.isDirectory() && rel !== 'statusline-state') {
        try {
          walk(path.join(dir, e.name), rel)
        } catch {
          // An unreadable subtree is not a leak signal; record the entry and move on.
        }
      }
    }
  }
  walk(REAL_STATE, '')
  return out.sort()
}

// Snapshot BEFORE any test in this file runs — nothing above this line touches
// the real state dir (the cliAvailable() probes below only run `--help`).
const BEFORE_SUITE_STATE = realStateListing();

function stripAnsi(s: string): string {
  // eslint-disable-next-line no-control-regex
  return s.replace(/\x1b\[[0-9;]*m/g, '');
}

function cliAvailable(name: string): boolean {
  const r = spawnSync(name, ['--help'], { encoding: 'utf8' });
  return !r.error;
}

const HAVE_TRDDGREP = cliAvailable('trddgrep');
const HAVE_PRRDGREP = cliAvailable('prrdgrep');
const HAVE_SPECGREP = cliAvailable('specgrep');
const HAVE_MEMGREP = cliAvailable('memgrep');

for (const [name, have] of [
  ['trddgrep', HAVE_TRDDGREP],
  ['prrdgrep', HAVE_PRRDGREP],
  ['specgrep', HAVE_SPECGREP],
  ['memgrep', HAVE_MEMGREP],
] as const) {
  if (!have) {
    // eslint-disable-next-line no-console
    console.warn(`pillar-cli-e2e: ${name} not found on PATH — its tests will be skipped`);
  }
}

interface Result {
  code: number | null;
  out: string;
  err: string;
}

// Containment for the SUBPROCESSES this file spawns. The pillar CLIs write their index under
// the ai-maestro state dir keyed by corpus, so driving a real binary against a temp corpus
// wrote into the DEVELOPER'S real ~/.aimaestro — a fresh mkdtemp path each run hashes to a
// fresh key, so the directory grew every run and never repeated. Measured 2026-09-13: 89
// files in two hours from this suite alone, 259 accumulated.
//
// Scoped to THIS FILE rather than a global setup on purpose: a global override was tried
// first and broke 13 tests that legitimately resolve the real state dir themselves. A
// containment that redefines a path other tests assert on trades one silent wrong for
// another.
const STATE_JAIL = fs.mkdtempSync(path.join(os.tmpdir(), 'pillar-e2e-home-'))
// DELIBERATELY NOT in TMP_DIRS: afterEach empties that list, so jailing HOME there made
// test 01 pass and every later test fail in ~11ms against a DELETED home directory. The
// jail must outlive per-test cleanup; it is an ordinary mkdtemp path and the OS reclaims it.
// The jail must be a COMPLETE fake home, not a partial one. The CLI shim resolves the
// ai-maestro install from `${XDG_DATA_HOME:-$HOME/.local/share}/aimaestro/install-root`,
// so redirecting HOME without seeding that file makes every binary exit 2 with "no
// ai-maestro install recorded" — measured, 27 tests red. Copying the real pointer keeps
// the CLIs finding the same repo source while their STATE lands in the jail.
{
  const realRoot = path.join(
    process.env.XDG_DATA_HOME ?? path.join(os.homedir(), '.local', 'share'),
    'aimaestro',
    'install-root',
  )
  const jailed = path.join(STATE_JAIL, '.local', 'share', 'aimaestro')
  fs.mkdirSync(jailed, { recursive: true })
  if (fs.existsSync(realRoot)) fs.copyFileSync(realRoot, path.join(jailed, 'install-root'))
}

function run(
  cmd: string,
  args: string[],
  opts: { cwd?: string; env?: NodeJS.ProcessEnv } = {}
): Result {
  // HOME is redirected for the CHILD ONLY. The pillar CLIs resolve the ai-maestro state
  // dir from $HOME, so without this a binary driven against a temp corpus writes its index
  // into the DEVELOPER'S real ~/.aimaestro — a fresh mkdtemp corpus each run hashes to a
  // fresh key, so the directory grew every run and never repeated.
  //
  // Scoped to spawnSync's env, which is what makes it safe. The suite carries a tripwire
  // that reads the REAL ~/.claude to prove it is untouched, and that runs IN THIS PROCESS —
  // a child's HOME cannot reach it. An earlier fix added a production env var for this and
  // was reverted: it gave any caller a one-line redirect of the agent registry, governance
  // titles and AID tokens, which is a governance bypass bought to make a test tidy.
  // AID_AUTH is blanked the same way tests/unit/trddgrep-new-and-move.test.ts does: it is
  // read from the AMBIENT environment, so a runner whose shell happens to export a live
  // AID_AUTH would otherwise leak it into the child and make resolveCliIdentity's AID_AUTH
  // branch — and, since ai-maestro#168's fix, its unresolved-token refusal — nondeterministic
  // here. `''` is deliberate, not `opts.env?.AID_AUTH ?? ''`: resolveCliIdentity treats
  // AID_AUTH by TRUTHINESS (`if (secret && ...)`), so an empty string counts as unset and the
  // registry-gated default still applies — an `??` form would instead let test 21's own env
  // (which spreads `process.env` for USER/LOGNAME) leak the runner's real token back in.
  // Applied unconditionally, after the spread of `opts.env`, so every caller of run() is
  // scrubbed the same way regardless of what its own env object carries.
  const env = { ...(opts.env ?? process.env), HOME: STATE_JAIL, AID_AUTH: '' }
  const r = spawnSync(cmd, args, { encoding: 'utf8', cwd: opts.cwd, env })
  return { code: r.status, out: stripAnsi(r.stdout ?? ''), err: stripAnsi(r.stderr ?? '') }
}

function mkDesignCorpus(): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pillar-e2e-'));
  TMP_DIRS.push(root);
  const design = path.join(root, 'design');
  for (const zone of ['tasks', 'proposals', 'archived']) {
    fs.mkdirSync(path.join(design, zone), { recursive: true });
  }
  return design;
}

function mkPrrdCorpus(): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pillar-e2e-prrd-'));
  TMP_DIRS.push(root);
  const design = path.join(root, 'design');
  fs.mkdirSync(path.join(design, 'requirements'), { recursive: true });
  fs.writeFileSync(
    path.join(design, 'requirements', 'PRRD.md'),
    [
      '# PRRD',
      '',
      '## Rules',
      '',
      '- **G1.1** — every agent identifies itself before writing to GitHub',
      '',
      '- **S64.1** — silver rule example text',
      '',
    ].join('\n')
  );
  return design;
}

function mkSpecCorpus(): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pillar-e2e-spec-'));
  TMP_DIRS.push(root);
  const design = path.join(root, 'design');
  fs.mkdirSync(path.join(design, 'specs'), { recursive: true });
  fs.writeFileSync(
    path.join(design, 'specs', 'test-spec.md'),
    [
      '# Test Spec',
      '',
      'status: normative',
      '',
      '`DUM-10` **widget behavior** — the widget must render within 200ms',
      '',
      '- **DUM-01** — bullet form clause (should NOT be found)',
      '',
      // Deliberately AFTER the bullet: test 24 asserts this one, so passing requires
      // having traversed PAST the bullet line rather than stopping at the first match.
      '`DUM-20` **second clause** — proves the parser continued past the bullet',
      '',
    ].join('\n')
  );
  return design;
}

function mkMemCorpus(): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pillar-e2e-mem-'));
  TMP_DIRS.push(root);
  fs.writeFileSync(
    path.join(root, 'widget-crash.md'),
    [
      '---',
      'name: widget-crash',
      'description: "widget crashes on empty input, the render function throws a null pointer"',
      'ocd: 2026-09-13',
      'lmd: 2026-09-13',
      'metadata: {node_type: memory, type: lesson, tier: component}',
      '---',
      '',
      '# Widget crash',
      '',
      'The widget crashes on empty input.',
      '',
      '## Notes and lessons learned',
      '',
    ].join('\n')
  );
  return root;
}

/** Creates a real card via `trddgrep new` and returns its 8-char id. Throws if creation failed. */
function createCard(design: string, title: string, taskType = 'spike'): string {
  // #168: `new` refuses to mint a card without a resolvable identity, and this fixture's
  // corpus carries no PRRD project-id to derive `main-agent@<id>` from — pass an explicit
  // identity so the fixture's authorship doesn't depend on whether this machine happens to
  // host an ai-maestro agent registry.
  const r = run('trddgrep', [
    '--design-dir',
    design,
    'new',
    '--title',
    title,
    '--task-type',
    taskType,
    '--author',
    'user',
  ]);
  const m = r.out.match(/created\s+([A-Z0-9]{8})\b/);
  if (!m) throw new Error(`trddgrep new failed to create a card: out=${r.out} err=${r.err}`);
  return m[1];
}

function findCardFile(design: string, id: string): string | null {
  for (const zone of ['tasks', 'proposals', 'archived']) {
    const dir = path.join(design, zone);
    if (!fs.existsSync(dir)) continue;
    const hit = fs.readdirSync(dir).find((f) => f.includes(id));
    if (hit) return path.join(dir, hit);
  }
  return null;
}

afterEach(() => {
  for (const dir of TMP_DIRS.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------

describe.skipIf(!HAVE_TRDDGREP)('trddgrep — lifecycle (real CLI, real temp corpus)', () => {
  it('01 · creates a new card with an 8-char base36 id, filed under tasks/', () => {
    const design = mkDesignCorpus();
    const r = run('trddgrep', [
      '--design-dir',
      design,
      'new',
      '--title',
      'Test Spike Card',
      '--task-type',
      'spike',
      '--author',
      'user',
    ]);
    expect(r.code).toBe(0);
    const m = r.out.match(/created\s+([A-Z0-9]{8})\b/);
    expect(m).not.toBeNull();
    const id = m![1];
    const file = findCardFile(design, id);
    expect(file).not.toBeNull();
    expect(file!.includes(`${path.sep}tasks${path.sep}`)).toBe(true);
  });

  it('02 · board (no verb) lists the created card and reports the open-card count', () => {
    const design = mkDesignCorpus();
    const id = createCard(design, 'Board Listing Card');
    const r = run('trddgrep', ['--design-dir', design]);
    expect(r.code).toBe(0);
    expect(r.out).toContain('1 open cards');
    expect(r.out).toContain(id);
  });

  it('03 · show <id> returns the card; show <unknown-id> fails without exiting 0', () => {
    const design = mkDesignCorpus();
    const id = createCard(design, 'Show Me Card');
    const ok = run('trddgrep', ['--design-dir', design, 'show', id]);
    expect(ok.code).toBe(0);
    expect(ok.out).toContain(id);
    const bad = run('trddgrep', ['--design-dir', design, 'show', 'ZZZZZZZZ']);
    expect(bad.code).not.toBe(0);
    expect(bad.out + bad.err).toContain('no TRDD with id');
  });

  it('04 · set changes a field, and a re-read shows the new value', () => {
    const design = mkDesignCorpus();
    const id = createCard(design, 'Priority Card');
    const setResult = run('trddgrep', ['--design-dir', design, 'set', id, 'priority', '2']);
    expect(setResult.code).toBe(0);
    const shown = run('trddgrep', ['--design-dir', design, 'show', id]);
    expect(shown.out).toContain('P2');
  });

  it('05 · move changes column and keeps the file in tasks/', () => {
    const design = mkDesignCorpus();
    const id = createCard(design, 'Move Card');
    const r = run('trddgrep', ['--design-dir', design, 'move', id, 'todo']);
    expect(r.code).toBe(0);
    const file = findCardFile(design, id)!;
    expect(file.includes(`${path.sep}tasks${path.sep}`)).toBe(true);
    const content = fs.readFileSync(file, 'utf8');
    expect(content).toMatch(/^column: todo$/m);
  });

  it('06 · append adds a line under the named heading', () => {
    const design = mkDesignCorpus();
    const id = createCard(design, 'Append Card');
    // #167: a fresh card has no `## Notes` heading, so creating it needs `--create`.
    const r = run('trddgrep', ['--design-dir', design, 'append', id, 'Notes', 'This is a test note line.', '--create']);
    expect(r.code).toBe(0);
    const content = fs.readFileSync(findCardFile(design, id)!, 'utf8');
    expect(content).toContain('## Notes');
    expect(content).toContain('This is a test note line.');
  });

  it('07 · check-box ticks box 1; --uncheck reverses it', () => {
    const design = mkDesignCorpus();
    const id = createCard(design, 'Checkbox Card');
    // #167: a fresh card has no `## Acceptance` heading yet.
    run('trddgrep', ['--design-dir', design, 'append', id, 'Acceptance', '- [ ] First criterion', '--create']);
    const tick = run('trddgrep', ['--design-dir', design, 'check-box', id, '1']);
    expect(tick.code).toBe(0);
    let content = fs.readFileSync(findCardFile(design, id)!, 'utf8');
    expect(content).toContain('- [x] First criterion');
    const untick = run('trddgrep', ['--design-dir', design, 'check-box', id, '1', '--uncheck']);
    expect(untick.code).toBe(0);
    content = fs.readFileSync(findCardFile(design, id)!, 'utf8');
    expect(content).toContain('- [ ] First criterion');
  });

  it('08 · the D4 gate refuses to archive as complete while an acceptance box is unchecked', () => {
    const design = mkDesignCorpus();
    const id = createCard(design, 'Gate Card');
    // #167: the FIRST append creates `## Acceptance` (needs --create); the second appends
    // to the now-existing section, exercising that path with no flag.
    run('trddgrep', ['--design-dir', design, 'append', id, 'Acceptance', '- [ ] First criterion', '--create']);
    run('trddgrep', ['--design-dir', design, 'append', id, 'Acceptance', '- [ ] Second criterion']);
    run('trddgrep', ['--design-dir', design, 'check-box', id, '1']);
    const r = run('trddgrep', ['--design-dir', design, 'move', id, 'complete', '--approver', 'user']);
    expect(r.code).toBe(2);
    expect(r.out + r.err).toContain('1 of 2 acceptance box(es) still unchecked');
    expect(findCardFile(design, id)!.includes(`${path.sep}tasks${path.sep}`)).toBe(true);
  });

  it('09 · once every acceptance box is checked, move complete succeeds and archives the file', () => {
    const design = mkDesignCorpus();
    const id = createCard(design, 'Completable Card');
    // #167: a fresh card has no `## Acceptance` heading yet.
    run('trddgrep', ['--design-dir', design, 'append', id, 'Acceptance', '- [ ] Only criterion', '--create']);
    run('trddgrep', ['--design-dir', design, 'check-box', id, '1']);
    const r = run('trddgrep', ['--design-dir', design, 'move', id, 'complete', '--approver', 'user']);
    expect(r.code).toBe(0);
    const file = findCardFile(design, id)!;
    expect(file.includes(`${path.sep}archived${path.sep}`)).toBe(true);
  });

  it('10 · move ... superseded --superseded-by lands the file in archived/', () => {
    const design = mkDesignCorpus();
    const oldId = createCard(design, 'Old Card');
    const newId = createCard(design, 'New Replacement Card');
    const r = run('trddgrep', ['--design-dir', design, 'move', oldId, 'superseded', '--superseded-by', newId, '--approver', 'user']);
    expect(r.code).toBe(0);
    const file = findCardFile(design, oldId)!;
    expect(file.includes(`${path.sep}archived${path.sep}`)).toBe(true);
  });
});

describe.skipIf(!HAVE_TRDDGREP)('trddgrep — query + diagnostics (real CLI)', () => {
  it('11 · lint exits 0 on a clean fixture', () => {
    const design = mkDesignCorpus();
    createCard(design, 'Clean Card');
    const r = run('trddgrep', ['--design-dir', design, 'lint']);
    expect(r.code).toBe(0);
  });

  it('12 · lint --strict exits 1 (not 2) and names META-MISSING on a card missing assignee', () => {
    const design = mkDesignCorpus();
    const id = createCard(design, 'No Assignee Card');
    const file = findCardFile(design, id)!;
    const stripped = fs
      .readFileSync(file, 'utf8')
      .split('\n')
      .filter((l) => !l.startsWith('assignee:'))
      .join('\n');
    fs.writeFileSync(file, stripped);
    const r = run('trddgrep', ['--design-dir', design, 'lint', '--strict']);
    expect(r.code).toBe(1);
    expect(r.out).toContain('META-MISSING');
  });

  it('13 · validate on a directory with no TRDD corpus exits 2, not 1 (the trichotomy)', () => {
    const missing = path.join(os.tmpdir(), `pillar-e2e-missing-${Date.now()}`);
    const r = run('trddgrep', ['--design-dir', missing, 'validate']);
    expect(r.code).toBe(2);
    expect(r.out + r.err).toContain('could not run');
  });

  it('14 · env reports the corpus path it resolved', () => {
    const design = mkDesignCorpus();
    const r = run('trddgrep', ['--design-dir', design, 'env']);
    expect(r.code).toBe(0);
    expect(r.out).toContain(`corpus=${design}`);
  });

  it('15 · the bare-pattern search form returns the matching card', () => {
    const design = mkDesignCorpus();
    const id = createCard(design, 'Searchable Widget Card');
    const r = run('trddgrep', ['--design-dir', design, 'Searchable Widget']);
    expect(r.code).toBe(0);
    expect(r.out).toContain(id);
  });

  it('16 · --porcelain on the search form emits TAB-separated path/id/col/zone/title', () => {
    const design = mkDesignCorpus();
    const id = createCard(design, 'Porcelain Search Card');
    const r = run('trddgrep', ['--design-dir', design, '--porcelain', 'Porcelain Search']);
    expect(r.code).toBe(0);
    const line = r.out.trim().split('\n')[0];
    const fields = line.split('\t');
    expect(fields.length).toBe(5);
    expect(fields[1]).toBe(id);
  });
});

describe.skipIf(!HAVE_TRDDGREP)('trddgrep new — ai-maestro#168 identity resolution (real CLI, real temp corpus)', () => {
  /** A corpus with a PRRD.md carrying a `project-id:` frontmatter field. */
  function mkPrrdCorpusWithProjectId(projectId: string): string {
    const design = mkDesignCorpus();
    fs.mkdirSync(path.join(design, 'requirements'), { recursive: true });
    fs.writeFileSync(
      path.join(design, 'requirements', 'PRRD.md'),
      ['---', `project-id: ${projectId}`, '---', '', '# PRRD', ''].join('\n')
    );
    return design;
  }

  it('20 · no PRRD, no --author → exits 2 with the no-project-id refusal', () => {
    const design = mkDesignCorpus();
    const r = run('trddgrep', ['--design-dir', design, 'new', '--title', 'No Identity Card', '--task-type', 'spike']);
    expect(r.code).toBe(2);
    expect(r.out + r.err).toContain('no --author given');
    expect(r.out + r.err).toContain('no project-id');
  });

  it('21 · PRRD with project-id, no --author → defaults to main-agent@<project-id>', () => {
    const design = mkPrrdCorpusWithProjectId('e2e-probe');
    // #168: the leak was process.env.USER (not os.userInfo().username — the two differ
    // under sudo, containers and CI), so the sentinel is injected via USER/LOGNAME and
    // must never appear in the card, only the resolved main-agent@<project-id> identity.
    const SENTINEL = 'OSLOGIN-SENTINEL-Q7';
    const r = run(
      'trddgrep',
      ['--design-dir', design, 'new', '--title', 'Defaulted Identity Card', '--task-type', 'spike'],
      { env: { ...process.env, USER: SENTINEL, LOGNAME: SENTINEL } }
    );
    expect(r.code).toBe(0);
    const m = r.out.match(/created\s+([A-Z0-9]{8})\b/);
    expect(m).not.toBeNull();
    const content = fs.readFileSync(findCardFile(design, m![1])!, 'utf8');
    expect(content).toMatch(/^created-by: main-agent@e2e-probe$/m);
    expect(content).not.toContain(SENTINEL);
  });

  it('22 · PRRD with project-id, --author main-agent@other → exits 2 with the project mismatch refusal', () => {
    const design = mkPrrdCorpusWithProjectId('e2e-probe');
    const r = run('trddgrep', [
      '--design-dir', design, 'new', '--title', 'Mismatched Identity Card', '--task-type', 'spike',
      '--author', 'main-agent@other',
    ]);
    expect(r.code).toBe(2);
    expect(r.out + r.err).toContain('names project "other"');
    expect(r.out + r.err).toContain('e2e-probe');
  });
});

describe.skipIf(!HAVE_TRDDGREP)('trddgrep — CHARACTERIZATION of known defects (real CLI)', () => {
  it('17 · --porcelain on the BOARD form is not TSV, while --column IS honoured on that same form', () => {
    const design = mkDesignCorpus();
    const id = createCard(design, 'Board Porcelain Card');
    // KNOWN DEFECT: unlike the search form (test 16), the board form ignores --porcelain
    // and prints its normal human-formatted, ANSI-colored listing (no TABs). If this
    // assertion goes red, the defect was fixed — do not "fix" this test back to green
    // without reading why first.
    const porcelainBoard = run('trddgrep', ['--design-dir', design, '--porcelain']);
    expect(porcelainBoard.code).toBe(0);
    expect(porcelainBoard.out).not.toContain('\t');
    // By contrast, --column on the SAME board form IS honoured.
    const columnMatch = run('trddgrep', ['--design-dir', design, '--column', 'backburner']);
    expect(columnMatch.out).toContain(id);
    const columnMiss = run('trddgrep', ['--design-dir', design, '--column', 'todo']);
    expect(columnMiss.out).not.toContain(id);
  });

  it('18 · a terminal move still prints the STAGED hint even on a corpus that is not a git repo', () => {
    // KNOWN DEFECT: mkDesignCorpus() never runs `git init`, so nothing can be staged —
    // yet the CLI unconditionally prints the "the rename is STAGED" hint on a terminal
    // move. If this assertion goes red, the defect was fixed.
    const design = mkDesignCorpus();
    const id = createCard(design, 'Non Git Card');
    // #167: a fresh card has no `## Acceptance` heading yet.
    run('trddgrep', ['--design-dir', design, 'append', id, 'Acceptance', '- [ ] Only criterion', '--create']);
    run('trddgrep', ['--design-dir', design, 'check-box', id, '1']);
    const r = run('trddgrep', ['--design-dir', design, 'move', id, 'complete', '--approver', 'user']);
    expect(r.code).toBe(0);
    expect(r.out).toContain('STAGED');
  });
});

describe.skipIf(!HAVE_PRRDGREP)('prrdgrep (real CLI, real temp corpus)', () => {
  it('19 · lists rules from a fixture PRRD (real bullet form)', () => {
    const design = mkPrrdCorpus();
    const r = run('prrdgrep', ['--design-dir', design]);
    expect(r.code).toBe(0);
    expect(r.out).toContain('G1.1');
    expect(r.out).toContain('S64.1');
  });

  it('20 · show G1.1 returns that one rule', () => {
    const design = mkPrrdCorpus();
    const r = run('prrdgrep', ['--design-dir', design, 'show', 'G1.1']);
    expect(r.code).toBe(0);
    expect(r.out).toContain('every agent identifies itself');
  });

  it('21 · edit with a non-matching --expect ABORTS and leaves the file unchanged', () => {
    const design = mkPrrdCorpus();
    const file = path.join(design, 'requirements', 'PRRD.md');
    const before = fs.readFileSync(file, 'utf8');
    const r = run('prrdgrep', [
      '--design-dir',
      design,
      'edit',
      'G1.1',
      '--expect',
      'totally wrong text',
      '--replace',
      'new text',
    ]);
    expect(r.code).toBe(2);
    expect(r.out + r.err).toContain('STALE');
    expect(fs.readFileSync(file, 'utf8')).toBe(before);
  });

  it('22 · lint/validate follow the exit-code trichotomy (0 clean, 2 could-not-run)', () => {
    const design = mkPrrdCorpus();
    const clean = run('prrdgrep', ['--design-dir', design, 'lint']);
    expect(clean.code).toBe(0);
    const missing = path.join(os.tmpdir(), `pillar-e2e-prrd-missing-${Date.now()}`);
    const bad = run('prrdgrep', ['--design-dir', missing, 'validate']);
    expect(bad.code).toBe(2);
    expect(bad.out + bad.err).toContain('could not run');
  });
});

describe.skipIf(!HAVE_SPECGREP)('specgrep (real CLI, real temp corpus)', () => {
  it('23 · finds a clause in the real backticked-id-at-line-start form', () => {
    const design = mkSpecCorpus();
    const r = run('specgrep', ['--design-dir', design]);
    expect(r.code).toBe(0);
    expect(r.out).toContain('DUM-10');
  });

  it('24 · does NOT find a bullet-form clause (pins the parser contract)', () => {
    const design = mkSpecCorpus();
    const r = run('specgrep', ['--design-dir', design]);
    // POSITIVE CONTROL, load-bearing: without it the assertion below passes on EMPTY
    // output — i.e. on specgrep never running at all, since `not.toContain` cannot
    // tell "the parser correctly skipped it" from "no output was produced".
    //
    // It asserts DUM-20 and NOT DUM-10 on purpose. DUM-10 sits BEFORE the bullet in
    // the fixture, so a first-match-only parser that never reached the bullet would
    // satisfy it and leave the contract unexercised while the test stayed green.
    // DUM-20 sits AFTER the bullet, so finding it proves the parser traversed past
    // the bullet and rejected it. Test 23 owns the DUM-10 claim; keep them disjoint.
    expect(r.code).toBe(0);
    expect(r.out).toContain('DUM-20');
    expect(r.out).not.toContain('DUM-01');
  });

  it('25 · show returns one spec clause', () => {
    const design = mkSpecCorpus();
    const r = run('specgrep', ['--design-dir', design, 'show', 'DUM-10']);
    expect(r.code).toBe(0);
    expect(r.out).toContain('widget behavior');
  });

  it('26 · edit with a mismatched --expect ABORTS and the file stays byte-identical', () => {
    const design = mkSpecCorpus();
    const file = path.join(design, 'specs', 'test-spec.md');
    const before = fs.readFileSync(file, 'utf8');
    const r = run('specgrep', ['--design-dir', design, 'edit', 'DUM-10', '--expect', 'nonsense', '--replace', 'x']);
    expect(r.code).toBe(2);
    expect(r.out + r.err).toContain('STALE');
    expect(fs.readFileSync(file, 'utf8')).toBe(before);
  });
});

describe.skipIf(!HAVE_MEMGREP)('memgrep (real CLI, real temp corpus)', () => {
  it('27 · recall returns a matching page for a symptom phrase', () => {
    const dir = mkMemCorpus();
    const r = run('memgrep', ['recall', 'widget crashes on empty input', dir]);
    expect(r.code).toBe(0);
    expect(r.out).toContain('widget-crash');
  });

  it('28 · recall returns nothing (and does not crash) for a phrase absent from the corpus', () => {
    const dir = mkMemCorpus();
    const r = run('memgrep', ['recall', 'completely unrelated phrase xyz123', dir]);
    expect(r.code).toBe(0);
    expect(r.out.trim()).toBe('');
  });
});

describe('containment (the cwd write gate is gone)', () => {
  it('29 · writes NOTHING anywhere under the developer real ~/.aimaestro, at any depth', () => {
    // NON-VACUITY GUARD: realStateListing() returns [] when the dir is absent, so on a
    // fresh clone or a CI box the comparison below is [] vs [] — passing forever while
    // reading as safety. Measured 51 entries on this machine; assert it, don't assume.
    expect(BEFORE_SUITE_STATE.length).toBeGreaterThan(0);
    // The TITLE states the narrow claim deliberately. This is a one-level, names-only
    // comparison: it catches a top-level entry appearing or vanishing, NOT a mutation
    // inside one — a corrupted agents/registry.json changes no top-level name. Calling
    // it "never touches" would record the guard stronger than its evidence.
    expect(realStateListing()).toEqual(BEFORE_SUITE_STATE);
  });

  // TRDD-7KY62GNB: the cwd write gate was removed by USER ruling. A write run from a
  // project OUTSIDE the ai-maestro checkout lands in THAT project's corpus (the gate was
  // removed in b48085869). The env drops AIM_PILLAR_ALLOW_WRITE, a variable no code reads any
  // more; it is the only variable scrubbed, so the retired bypass name cannot mask a regression.
  function envNoBypass(): NodeJS.ProcessEnv {
    const env = { ...process.env };
    delete env.AIM_PILLAR_ALLOW_WRITE;
    return env;
  }

  it.skipIf(!HAVE_TRDDGREP)(
    '30 · `set` run from outside the ai-maestro checkout succeeds and changes THAT corpus',
    () => {
      const design = mkDesignCorpus();
      const id = createCard(design, 'Write From Anywhere Card');
      const file = findCardFile(design, id)!;
      const before = fs.readFileSync(file, 'utf-8');
      const r = run('trddgrep', ['--design-dir', design, 'set', id, 'priority', '2'], { cwd: os.tmpdir(), env: envNoBypass() });
      expect(r.code, r.out + r.err).toBe(0);
      const after = fs.readFileSync(file, 'utf-8');
      expect(after).not.toBe(before);
      expect(after).toMatch(/^priority: 2$/m);
    }
  );

  it.skipIf(!HAVE_TRDDGREP)(
    '31 · raw `edit` run from outside the ai-maestro checkout rewrites a real line in THAT corpus',
    () => {
      const design = mkDesignCorpus();
      const id = createCard(design, 'Write From Anywhere Edit Card');
      const file = findCardFile(design, id)!;
      const lines = fs.readFileSync(file, 'utf-8').split('\n');
      const idx = lines.findIndex((l) => l.startsWith('# '));
      expect(idx).toBeGreaterThan(-1);
      const r = run(
        'trddgrep',
        ['--design-dir', design, 'edit', id, '--at-line', String(idx + 1), '--expect', lines[idx], '--replace', '# rewritten from elsewhere'],
        { cwd: os.tmpdir(), env: envNoBypass() },
      );
      expect(r.code, r.out + r.err).toBe(0);
      expect(fs.readFileSync(file, 'utf-8')).toContain('# rewritten from elsewhere');
    }
  );

  it.skipIf(!HAVE_TRDDGREP)(
    '32 · WITHOUT --design-dir, a write with cwd = a foreign project root lands in that project design/',
    () => {
      const design = mkDesignCorpus();
      const projectRoot = path.dirname(design);
      const id = createCard(design, 'Write Default Corpus Card');
      const file = findCardFile(design, id)!;
      const before = fs.readFileSync(file, 'utf-8');
      const r = run('trddgrep', ['set', id, 'priority', '3'], { cwd: projectRoot, env: envNoBypass() });
      expect(r.code, r.out + r.err).toBe(0);
      const after = fs.readFileSync(file, 'utf-8');
      expect(after).not.toBe(before);
      expect(after).toMatch(/^priority: 3$/m);
    }
  );
});
