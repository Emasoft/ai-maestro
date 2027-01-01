# pillar-cli-e2e — recorded verdict + neuter proof

Commit under test: 8f6f7f398 (+ the test-24 positive control added on top).

## Baseline verdict (the artifact commit 8f6f7f39 did not record)

    Test Files  1 passed (1)
         Tests  30 passed (30)   exit 0   0 skipped

All four CLIs resolved on PATH, so no `describe.skipIf` fired:
  trddgrep  ~/.local/bin/trddgrep
  prrdgrep  ~/.local/bin/prrdgrep
  specgrep  ~/.local/bin/specgrep
  memgrep   ~/.cargo/bin/memgrep

## Neuter 1 — launcher spawns a nonexistent binary (`cmd + "-NOPE"`)

`cliAvailable()` calls spawnSync directly, NOT run(), so the skipIf gates stay
open and the neuter is isolated to the launcher.

PREDICTED BEFORE THE RUN: 27 fail / 3 survive (#28, #29, #30).
ACTUAL:                   28 fail / 2 survive (#24, #29).

Wrong in both directions. #28 (absence assertion) and #30 (refusal assertion)
are stronger than predicted and DID fail. #24 survived, unpredicted.

### Finding: test 24 was vacuous

    it('24 · does NOT find a bullet-form clause (pins the parser contract)')
      expect(r.out).not.toContain('DUM-01');   // <- the ONLY assertion

No exit-code check and no positive control, so empty output satisfies it: the
test passed while specgrep never ran. This is the recorded absence-assertion
trap (lessons-verification, the queryByRole entry) reproduced verbatim.

FIX: assert `r.code === 0` and `r.out` contains DUM-10 in the SAME run, so the
contract assertion is reached only when the parser demonstrably ran.

### Non-finding: test 29

`29 · never touches the developer real ~/.aimaestro state dir` is a CONTAINMENT
control. It is supposed to hold whether or not the CLIs ran; its inertness under
the neuter is correct, not vacuous.

## Post-fix proof

  normal: 30 passed (30), exit 0
  neuter: 29 failed | 1 passed (30)  -- sole survivor #29, as designed

Launcher restored byte-identically after each neuter (`git diff` = 0 lines);
the only surviving change is the 7-line additive test-24 control.

## Neuter 2 — corpus identity (the DECISIVE one for Step 1)

run() rewrites the value after `--design-dir` to a different, structurally
valid but EMPTY corpus. Step 1 changes which directory the CLI resolves, so a
test that survives this is blind to corpus identity and cannot baseline it.

PREDICTED: 24 fail / 6 survive (11, 13, 27, 28, 29, 30)
ACTUAL:    26 fail / 4 survive (27, 28, 29, 30)

11 and 13 are corpus-sensitive after all. Each survivor is structurally
explained, none is vacuous:
  27, 28 — memgrep takes a POSITIONAL dir; a --design-dir swap cannot reach it
  29     — the containment control, correctly inert
  30     — asserts a refusal OUTSIDE the checkout; the decoy is also outside

VERDICT: 26 of 30 tests are corpus-identity sensitive. This suite IS a valid
baseline for the Step-1 resolver refactor — a wrong-corpus resolution reddens
26 tests rather than passing silently.

Binary provenance (the review's most urgent finding, REFUTED): the three
installed pillar CLIs are ONE shared shim (1 distinct sha) that launches the
repo's per-tool script entry point through tsx against live repo TypeScript.
It is a launcher, not a bundle, so no installer re-run is required and the
baseline was already measured with the refactored sources in the tree.

## Neuter 3 — STABLE decoy (corrects neuter 2's experiment)

A review caught that neuter 2 minted a FRESH decoy per run() call, so a lifecycle
test wrote to decoy-1 and read from decoy-2. It therefore proved sensitivity to an
INCONSISTENT resolver, not to a wrong-but-consistent one — which is the likelier
Step-1 bug shape (a wrong join, a wrong scope constant, one bad branch).

Neuter 3 hoists the decoy to module scope: created ONCE, reused for every
--design-dir rewrite, so writes and reads are self-consistent in the wrong corpus.

REVIEW PREDICTED: most of 01-10 survive.
I PREDICTED:      >= 10 survive.
ACTUAL:           26 fail / 4 survive (13, 27, 28, 29).

BOTH PREDICTIONS REFUTED. The suite is sensitive to a consistent wrong resolver
too, because findCardFile() verifies on the FILESYSTEM rather than through CLI
output — self-consistency through the CLI does not save the lifecycle tests.

The survivor set DIFFERS from neuter 2's (13,27,28,29 vs 27,28,29,30), so the two
neuters are not redundant: 30 is consistency-sensitive, 13 is not.

VERDICT STANDS, now on the right evidence: this suite is a valid baseline for the
Step-1 resolver refactor.

## Corrections to earlier claims in this report

- "the shim is a launcher not a bundle" was asserted from the shim's FIRST branch,
  which is dead: ~/.local/scripts does not exist, so every invocation takes the
  `elif` and uses a RECORDED root. Now measured: that file records
  ~/ai-maestro, i.e. this checkout. Conclusion unchanged,
  evidence replaced.
- I told a review fork "test 30 survived BOTH neuters". FALSE — neuter 1's
  survivors were 24 and 29 only. The fork reasoned correctly from my bad premise
  to a wrong conclusion (that test 30 asserts not.toBe(0)); it asserts toBe(2)
  plus a specific message. A review is only as good as the measurements handed to
  it.

## Still open on this file, deliberately NOT done now

- one non-specific exit assertion (line 221, `not.toBe(0)`) that collapses the
  1-vs-2 trichotomy
- no containment assertion over <repo>/design/ — test 29 watches ~/.aimaestro,
  but the pillar CLIs write to design/ corpora, so 657 live project cards are
  unguarded against exactly the wrong-scope bug Step 1 might introduce
- fixture line-order dependency in mkSpecCorpus enforced only by a comment
- whether "first-match-only parser" is even representable in the spec parser
  (the traversal claim in test 24's comment is unverified against the parser)
