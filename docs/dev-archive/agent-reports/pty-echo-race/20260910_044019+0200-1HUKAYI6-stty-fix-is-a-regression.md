# TRDD-1HUKAYI6 — the uncommitted `stty -echo` change is a REGRESSION, not a fix

Measured 2026-09-10 on this host. Harness: `pty.fork()` + `bash -c <snippet>`; leak = the
secret (a fake literal, `ZZTOPSECRET42`) appearing anywhere in the captured pty output.
**The harness scripts are in this directory** — `ptyrace.py` (instant-write),
`ptyrace2.py` (wait-for-prompt), `ptyrace3.py` (mechanism isolation), `sweep.py` (the
coarse delay sweep), `usweep.py` (the microsecond sweep with real elapsed time),
`discriminate.py` (per-run elapsed vs leak status — a FAILED design, kept as the record of
what did not work), `binned.py` (randomized delay, binned by the sleep's actual elapsed),
`binned2.py` (the same, binned by the FULL prompt-arrival-to-write interval and reporting the
harness round-trip that interval contains), `fixedauc.py` (fixed delay at the crossing, n=400,
leaked-vs-clean elapsed distributions — the AUC-sign argument; raw output in
`fixedauc-output.txt`), `wakeup.py` (the child-write to parent-wakeup term, `a`), `measureC.py`
(a python-spawned `stty`, kept as the record of a design REJECTED for substitution bias), and
**`diffC.py`** (C measured differentially on the REAL bash child, common-mode cancelled — **the
one that ends the inference chain**; raw output in `diffC-output.txt`), and `corrA.py` (`a` and
`full` recorded on the SAME trial — the one that shuts the AUC argument's escape hatch). They are the evidence;
the tables below are only their output.

## Result 1 — caller WAITS for the prompt, then writes (the realistic expect / CI shape)

40 runs per arm.

| arm | shape | leaked |
|---|---|---|
| C control (no suppression, `read -r`) | `printf` → `read -r` | **40/40** |
| A **committed code** | `printf` → `read -rs` | **0/40** |
| B **uncommitted change** | `printf` → `stty -echo` → `read -rs` | **40/40** |
| D | `stty -echo` → `printf` → `read -rs` | **0/40** |

C is the positive control: it proves the harness can see a leak. A vs B discriminates,
and it inverts the change's own claim.

## Result 2 — caller writes IMMEDIATELY, without waiting (the card's own recipe)

`printf '%s\n' "$PW" | script -q /dev/null bash -c …`. Every arm — A, B, C **and** D —
leaks **40/40**. The kernel echoes before bash execs; no in-process mitigation wins this.

## Result 3 — the delay sweep, in REAL elapsed time

Write on prompt-detect, then sleep before writing. `perf_counter` around the sleep records
what actually elapsed, because `time.sleep` overshoots badly at these scales — a requested
1000 us takes 1.55 ms. **Delays below are the measured median, not the request.**
30 runs per cell. (`usweep.py`)

| actual median delay | A (committed) | B (uncommitted) |
|---|---|---|
| 0.011 ms | 0/30 | **30/30** |
| 0.40 ms | 0/30 | **30/30** |
| 0.81 ms | 0/30 | **30/30** |
| 1.18 ms | 0/30 | **30/30** |
| 1.55 ms | 0/30 | **30/30** |
| 1.94 ms | 0/30 | **11/30** |
| 2.28 ms | 0/30 | 1/30 |
| 2.66 ms | 0/30 | 3/30 |
| 3.03 ms | 0/30 | 1/30 |
| 3.41 ms and above | 0/30 | 0/30 |

Two things this settles, both of which correct an earlier draft of this report.

**A threshold fixed in measured `full` is excluded — but NOT by `discriminate.py`, whose n=4
clean band could not establish a direction at all (see the retraction under `fixedauc.py`). What
follows is the history of getting there, not the evidence; the evidence is the AUC sign.**
A first pass swept only 0/1/2/5/20/100 ms *requested* and saw every cell at exactly 0/30
or 30/30 — perfect bimodality, the signature of a deterministic cutoff rather than a race,
and that draft asserted a race from it anyway. A review flagged the anomaly; the
microsecond re-sweep above then produced one clearly intermediate cell (**11/30** at
1.94 ms). But a second review correctly pointed out that one intermediate cell does **not**
discriminate: *a deterministic threshold probed by a jittery `time.sleep` predicts exactly
that shape too.*

The discriminating measurement **randomizes** the requested delay (uniform 0.5-3.5 ms) so
elapsed is spread rather than clustered, then bins the runs by ACTUAL elapsed and reads the
leak rate per bin. `binned.py`, n=400:

| bin (ms) | runs | leaked | rate |
|---|---|---|---|
| 0.75 - 2.00 | 130 | 130 | **100%** |
| 2.25 | 26 | 25 | 96.2% |
| 2.50 | 23 | 15 | **65.2%** |
| 2.75 | 22 | 8 | **36.4%** |
| 3.00 and above | 199 | 1 | see below |

**That last row is an aggregate, and it hides its one leak.** The single leaked run sits in
the **3.50 ms** bin — 1 of 29, 3.4% — while the rest of the range is 0 of 170. Reporting it
as a flat "~0%" would have been the same selection error this report retracts twice
elsewhere, differing only in size, and it would have favoured the very conclusion being
argued. It is not distinguishable from zero at n=29 (Wilson 95% is about [0.6%, 17%]),
exactly like the Result-3 tail cells — which is a reason to caveat it, not a reason to fold
it into a row that reads as clean.

Three consecutive intermediate bins, each n>=22, spanning a ~0.75 ms transition. A
deterministic cutoff produces 100% then 0% with at most ONE partial bin (an artifact of bin
width); a sigmoid across three bins is a race whose outcome varies run-to-run at the same
elapsed delay.

**That argument had a hole, and closing it took another measurement.** A review pointed out
that `binned.py` bins on the *sleep's* elapsed time, whereas the interval that actually
matters is prompt-arrival → write, which additionally contains the harness's own
`select` / `read` / substring round-trip — never measured. If that round-trip were large and
variable, a *sharp* threshold plus that jitter would smear across several bins and produce
the same picture. So the sigmoid excluded only a sharp, precisely-probed threshold; it did
not exclude "threshold + unmeasured harness jitter", which fitted the data equally well.

`binned2.py` closes it by timestamping immediately before `os.write` and reporting both
quantities. n=400 (399 landed in bins of n>=5):

- **The measured round-trip is 0.0046 ms median** — min 0.0025, max 0.054, stdev 0.0060:
  ~50x smaller than one 0.25 ms bin at the median, its worst observed value a fifth of a
  bin. **But this bounds ONE probe-side term, not the probe.** `rt` starts at `t_read`,
  i.e. AFTER the parent has already woken from `select()` — so the child-`write` →
  parent-wakeup interval, the one term that crosses a process boundary and the likeliest to
  be large and variable, is still unmeasured. So are two others: `os.write` returning vs the
  line discipline acting, and the child's own scheduling delay before `tcsetattr`. One of at
  least four terms is bounded.

| bin (ms), FULL interval | runs | rate |
|---|---|---|
| 0.75 - 1.50 | 74 | **100%** |
| 1.75 | 29 | 93.1% |
| 2.00 | 23 | **26.1%** |
| 2.25 - 3.50 | 137 | 0% |
| 3.75 | 23 | 4.3% (1 run) |
| 4.00 and above | 113 | 0% |

**And this run does NOT confirm a race — it is very nearly what a sharp cutoff predicts.**
An earlier draft claimed here that "two adjacent partial bins survive", that manufacturing
them from a sharp cutoff would need ~250 us of jitter against 6 us measured, and that this
settled the mechanism. That argument is wrong, and one line of arithmetic refutes it. The
requested delay is uniform, so `full` is ~uniform WITHIN a 0.25 ms bin, and a sharp threshold
T therefore produces one partial bin by itself at rate `(T - bin_lo)/0.25`. Solving the
2.00 ms bin: T = 1.875 + 0.261 x 0.25 = **1.940 ms**. That same T predicts 100% for the
1.75 bin (observed 93.1%) and 0% for the 2.25 bin (observed 0/20, exact). **The 26.1% bin IS
the sharp-cutoff prediction to three digits, and the entire departure from a deterministic
cutoff in this sweep is 2 runs out of 29.** Fitting a smear to those 2 runs needs
sigma ~50-90 us — and the measured worst-case round-trip, 54 us, already reaches the bottom
of that band. So 6 us is excluded against the term that WAS measured, and not at all against
the three that were not.

Two compounding errors produced that draft. The "~250 us" was the OLD sweep's transition
width imported into the NEW sweep's argument, where the right figure is 3-5x smaller. And
"the variance lives in the child, not in the probe" was partly circular — variance in the
child IS the race, so bounding one probe term cannot license it while three remain unbounded.

**Race is therefore NOT confirmed by `binned2.py`, and by the report's own stated criterion
("at most ONE partial bin") this sweep passes the deterministic-cutoff test, give or take
two runs.** It is WEAKER evidence than the run it was meant to shore up. What survives is
below.

### What survives, and it is not the sigmoid

Two facts do the work the sigmoid was wrongly credited with. I had both filed under
"untidy" — which is where an inconvenient datum goes to be ignored.

**1. The recurring stray leak is the strongest single discriminator in this report.** A leak
at 3.75 ms elapsed, when this sweep's own crossing is 1.94 ms, requires T >= 3.75 *in that
run*: a threshold fixed ACROSS runs cannot produce it, and explaining it as axis error would
need ~1.8 ms of it against 6 us measured. Nor is it one datum — it recurs across two
independent n=400 sweeps (1/23 at 3.75 ms here, 1/29 at 3.50 ms in `binned.py`). A
heavy-tailed fork/exec latency predicts exactly this; a run-invariant cutoff cannot produce
it at all. The right reading is that a sigmoid is the wrong summary of a heavy-tailed T, not
that the datum is an embarrassment to be caveated into the footnotes.

**2. The two sweeps disagree about the transition WIDTH, not only its location.**
`binned.py`'s three intermediate bins (96.2 / 65.2 / 36.4%) cannot come from any single sharp
cutoff and imply sigma ~250 us; `binned2.py`, minutes later on the same host, implies
~50-90 us. A 3-5x disagreement about a quantity a fixed threshold has no way to vary. The
location moved too (~0.5 ms earlier), which the 5 us round-trip cannot account for — that is
CONSISTENT with the load-dependence documented below, but load was not measured in either
run, so the attribution is inference, not a result.

**Neither of these was the argument the report made.** Both are suggestive rather than
decisive, and the decisive test is below. **None of it touches the disposition:** the
regression finding rests on arm A at 0/390 against arm B at 40/40 under identical conditions,
and that comparison does not care why the window has the shape it has.

### The decisive test — fixed delay at the crossing, n=400 (`fixedauc.py`)

Every binned design above fails for the same reason: it cannot separate the hypotheses
without a bound on probe-side jitter that nobody has. This one can, and it is the design the
first attempt got RIGHT and the n wrong — hold the requested delay FIXED at the 50% crossing,
take n=400, and compare the measured `full` of the leaked runs against the clean ones.
**Under ANY model whose threshold is fixed across runs, `P(leak | full)` must DECREASE in
`full` — raising `full` shrinks the margin — so the leaked group is stochastically shorter and
AUC > 0.50, necessarily. If the threshold sits in measured `full` itself, AUC is exactly 1.00
with zero overlap.** (An earlier draft wrote the race null as AUC 0.50. Wrong: at a fixed
requested delay `full` still varies and leak probability depends on it steeply, so an
independent race also predicts AUC > 0.50. The discriminating axis is not 1.00-vs-0.50 — it is
that EVERY fixed-C model lands above 0.50.) **This makes the test ONE-SIDED, and that must be
read before the number is: both hypotheses predict AUC > 0.5, so an AUC above 0.5 would have been
UNINFORMATIVE. Only an AUC below 0.5 discriminates.** Calibrated to 1.40 ms requested (0.40 leak rate),
then n=400 there:

| group | n | min | median | max | stdev |
|---|---|---|---|---|---|
| leaked | 123 | 1.4333 | **2.1384** | 2.1997 | 0.1639 |
| clean | 277 | 1.9650 | **2.1292** | 2.2268 | 0.0174 |

**The medians are 9 microseconds apart.** 275 of 277 clean runs fall below the leaked
maximum; 106 of 123 leaked runs fall above the clean minimum. **Global AUC 0.2449**; mean
within-block AUC 0.326 over blocks of 50, which removes drift. The threshold prediction is
1.00.

**No single threshold in MEASURED `full` exists**, and that much is model-free: a fixed T needs
T > max(leaked) = 2.1997 AND T <= min(clean) = 1.9650 — a contradiction, with 235 us of margin
the wrong way, and 275 of 277 clean runs sitting inside the leaked range rather than two
stragglers.

**But that alone does NOT refute a fixed C, and an earlier draft claimed it did.** The quantity
separating leaked from clean is `M = C - a - b`, not C: with `a` = child-write to parent-wakeup
and `b` = parent-write to line-discipline, a perfectly fixed C plus ~235 us of run-to-run
variation in `a + b` reproduces this table exactly. **Note what that escape actually costs,
because it is easy to state as though it were priced: `a` ALONE cannot supply 235 us** —
`wakeup.py` puts its p1-p99 spread at 0.135 ms and finds only **2 of 400** runs reaching 0.235 —
**so the escape leans on `b`, which is never measured anywhere in this report.** That is `binned2`'s error one level up,
caught the same way.

**What this table DOES establish is the SIGN, and no jitter magnitude repairs a sign.** Under
any fixed-C model `P(leak | full)` is non-increasing in `full`, for any joint distribution of
`(a, b)` not negatively correlated with `full` — so leaked runs skew SHORTER and AUC > 0.50
necessarily. Observed **0.2449**, and within the overlap cluster (dropping the 17 low-tail
leaked runs) **0.124**. **Three escapes, not one** (an earlier draft said "the sole escape"): a
negative correlation between `a + b` and `full`; measurement error in `full` correlated with the
outcome; and the detector defect in Scope limits, whose partial echoes concentrate at the very
boundary this statistic discriminates on. The first is measured shut below; the other two are not.

### That escape hatch is now measured shut — `corrA.py`

The hatch stayed open only because nothing had recorded `a` and `full` on the SAME trial. This
harness does: the child emits the prompt from `perl`, which stamps `CLOCK_REALTIME` in the same
process that writes it, while bash still does the `stty`/`read` — so `a` is measured on the trial
that produced the outcome. Fixed delay, `attempted=400 usable=400 dropped=0`:

| | value |
|---|---|
| `corr(a, full)` | **-0.0236** |
| AUC on `full` | 0.2715 |
| AUC on `a + full` | **0.2464** (delta **-0.0251**) |
| sd(a) / sd(full) | 0.0273 / 0.1278 ms |

**The correlation is essentially zero, and folding `a` in moves the AUC AWAY from 1.00** — the
opposite direction from the one a fixed-C model needs, since `a + full` is that model's own
separating variable.

Three honest limits, because this row is easy to over-read. `a`'s variance is **4.5%** of `full`'s,
so folding it in could never have moved the AUC far in EITHER direction — what this establishes
is the SIGN and the absence of correlation, not a large effect. `b` (parent write to line
discipline) is still unmeasured, so the hatch is shut for `a` and merely narrowed for `a + b`. And
the leak rate landed at 0.858 rather than the intended ~0.5 — the `perl` fork lengthens the window
and the recalibration came out off-centre — so the AUC rests on a 343x57 split rather than a
balanced one.

Three readings, the last of which is inference, not result:

- **The AUC is displaced the WRONG WAY for a threshold, not merely short of it.** 0.24 means
  leaked runs skew LONGER; the threshold model requires them to be SHORTER. This does not
  land between the two hypotheses — it is past the race, away from the threshold.
- **The leaked group's 10x dispersion is its left tail** (min 1.4333 vs the clean 1.9650):
  runs whose `full` fell well short of the window leak deterministically, which is just the
  delay-dependence Result 3 measures. The discriminating fact is the OVERLAP at the crossing,
  not the tail.
- The likeliest reason for the sign is a **common cause**: under load `time.sleep` overshoots
  more (longer `full`) AND the fork/exec runs longer (likelier to leak), correlating the two
  without either causing the other — `full` is measured entirely BEFORE the write, so leak
  status cannot influence it. **Load was not measured.** This is a hypothesis consistent with
  the data, not a finding.

**This also revises the retraction below.** `discriminate.py` at n=60 showed "leaked short,
clean long — the threshold signature", read off n=4 clean runs. At n=400 the pooled sign is the
opposite — but the direction is not stable within this run either (block 7 of 8 reads 0.680),
so the defensible claim is that the n=4 band could not establish a direction AT ALL, not that
the sign "reverses". Both readings of that table were wrong; the n was always the problem.

### The measurement that ends the inference chain — `diffC.py`

Every design above needs a bound on probe-side jitter nobody had. This one needs none, and it
uses the REAL bash child: bracket the `stty` with two builtin `printf`s — `printf 'A' >&2;
stty -echo 2>/dev/null||true; printf 'B' >&2` — and have the parent timestamp their arrivals.
`C_est = t_B - t_A`. Both timestamps are parent-side reads, so wakeup latency appears in BOTH
and cancels as common mode rather than needing a bound. No python substitution, no
`subprocess` reap term. n=400, **400 usable, 0 coalesced, 0 failed**:

| | min | p25 | p50 | p75 | p90 | p99 | max | mean | stdev |
|---|---|---|---|---|---|---|---|---|---|
| C_est (ms) | 2.0355 | 2.2670 | 2.3907 | 2.5519 | 2.7453 | 3.7876 | 4.8850 | 2.4431 | **0.2993** |

**Write the estimator out before reading the number, because the null is NOT zero.** With `a_A`
and `a_B` the two wakeup latencies and `w` the `printf` syscall plus bash's dispatch:

    C_est = C + w + (a_B - a_A)

The MEAN of `a` cancels exactly — that is the design's real gain over `measureC.py`. The JITTER
does not: `Var(C_est) = Var(C) + Var(a_A) + Var(a_B) - 2 Cov(a_A, a_B)`. So **a perfectly fixed C
still returns a spread of about `sqrt(2) x spread(a) = 0.19 ms`**, and the harness's own printed
verdict line compares against `spread(a) = 0.1352` instead, which is the wrong null and inflates
its ratio. **Quoting one statistic, sd against sd** (mixing spread and sigma is the error this
report has now made twice): **`sd(C_est) = 0.2993` against the fixed-C floor `sqrt(2) x 0.0285 =
0.0403` — 7.4x.** The review that derived this floor predicted C_est would land at 0.28-0.40 ms,
i.e. inside the noise; it landed at 0.2993 sd against a 0.0403 null, clear of it.

Correcting for that contaminant: `2 Var(a) = 0.00162` against `Var(C_est) = 0.08958` is **1.8% of
the variance** (an earlier draft said 0.5% — the division was wrong), so `sqrt(0.08958 - 0.00162)
= 0.2966 ms`.

**AND THAT IS WHERE THIS LEG STOPS, SHORT OF WHERE THREE DRAFTS PUT IT. It does NOT refute a fixed
C.** The null above is `sqrt(Var(w) + 2 Var(a))`, and the 0.0403 figure sets `Var(w) = 0` — an
assumption with nothing behind it. `w` is a `printf` syscall plus bash's dispatch, i.e. exactly the
scheduling-sensitive kind of quantity that varies, and the consistency check below independently
puts its MEAN near 0.3 ms. With `Var(w)` unmeasured, `sd(C_est) = 0.2993` is an **upper bound on
`sd(C)`** and the "7.4x" is a ratio against a floor that may itself be much higher. A draft of this
paragraph read "**C varies run-to-run, and a fixed C is refuted by direct measurement**";
**withdrawn** — what is measured is that the bracketed duration varies, and the bracket contains
more than C.

Denominators, because a discard rule here would condition on the outcome: **400 attempted, 400
usable, 0 coalesced, 0 failed.** Nothing was dropped, so no quantile is conditional. (Coalescing
would have been the tell that the model is wrong — at C ~ 2.4 ms against a ~0.1 ms round-trip it
should be rare, and it was absent.)

**A draft claimed `binned.py` independently corroborates that number; a second draft called it a
TENSION. BOTH ARE WRONG, and the second was a fresh over-claim replacing the first.** The two
numbers are **upper bounds on the same unknown**, so they can neither agree nor conflict:
`Var(M) = Var(C) + Var(a) + Var(b) >= Var(C)` gives `sigma_M >= sd(C)`, and
`Var(C_est) = Var(C) + Var(w) + Var(a_B - a_A) >= Var(C)` gives `sd(C_est) >= sd(C)`. So the honest
reading is `sd(C) <= 0.250` (the tighter bound, from `binned.py`) and `sd(C) <= 0.299` — consistent,
with neither measuring `sd(C)` and neither corroborating the other. A looser bound exceeding a
tighter one is not a contradiction. Two further reasons the pairing was never worth making:
sigma ~0.250 was fitted off **three** bin rates, which
pins it to something like +/-50%, so two numbers landing within 20% when one is that loose is not a
coincidence worth publishing; and `diffC`'s child is `printf A; stty -echo; printf B` with **no
`read -rs` between them and no concurrent parent write**, a different snippet under different
contention. (The earlier "7-33x larger than the transition width" was a p1-p99 SPREAD against a
fitted SIGMA — the same statistic confusion, in the other direction. Neither version stands.)

### The self-check that says this probe is OFFSET — and it is the sharpest number here

The fixed-delay run crosses at `full` ~2.13 ms with `a` ~0.09, so under a fixed C the criterion is
`leak <=> C > ~2.22 + b`. Read that off the measured C distribution: 2.22 sits **below `C_est`'s
p25 of 2.2670**, so a fixed-C model with this probe's numbers predicts a leak rate **above 0.75**.
**Observed: 0.307.** A factor of ~2.5.

Solving for the offset instead of arguing about it: `P(C_est > 2.22 + d) = 0.307` puts
`2.22 + d` at C_est's ~0.69 quantile, which interpolates to ~2.515 — so **`d` ~ 0.30 ms**. That is
exactly the shape the bracket predicts: `C_est = C + w + (a_B - a_A)` includes `w`, the trailing
`printf`'s own emission and bash's dispatch, and the dropped `b` absorbs the rest.

**What survives an offset and what does not, because they are not the same:**

- **The spread survives.** A constant offset moves the mean and leaves `sd` untouched, so
  `sd(C_est) = 0.2993` still bounds the run-to-run variation of the duration term.
- **"Measured on the actual snippet under test, no substitution, no reap term" does NOT survive.**
  The probe is offset by ~0.30 ms from the C that appears in the governing inequality — a smaller
  and better-understood displacement than `measureC.py`'s CPython fork, but a displacement, and
  this check demonstrates it numerically rather than by argument.
- **The corroboration is doubly dead.** A probe offset by 0.30 ms is not "the same quantity" as
  anything `binned.py` fitted.

**So: the duration term varies run to run, and that is as far as this probe reaches.** The report
does NOT name the mechanism — it does not separate fork/exec from `tcsetattr` from the shell's
surrounding work, and the offset above shows the probe isolates none of them cleanly. Three
earlier arguments for naming it (the overlap, the sigmoid, `binned2`) were made and retracted; a
fourth assertion on a leg that fails its own consistency check would be a pattern, not a finding.
**Nothing downstream depends on the mechanism** — the disposition rests on arm A 0/390 vs arm B
40/40, which none of this touches.

*A first attempt at this used a FIXED delay (`discriminate.py`, n=60) and compared the
elapsed distributions of leaked vs clean runs. I cited that table as supporting the race. It
did not. `time.sleep` at a fixed target yields a razor-thin elapsed band, so the clean runs
sat in a 2 us spread (n=4) at the TOP of the leaked range, and at a 1500 us target the leaked
minimum ran 332 us BELOW any clean run: leaked-short, clean-long, clean band tight — the
threshold signature. Every dispersion statistic in that reading rests on **n=4 clean runs**,
so "4x the dispersion" is not a reliable ratio; what the data supports is that the table was
uninformative and, if anything, pointed AWAY from the race — an over-claiming retraction is
still an over-claim. And the DESIGN was not the problem: it is the only one here that tests
the discriminating prediction directly, because under a threshold leak status separates
perfectly on measured elapsed while under a race the two distributions coincide. It failed on
n, at the wrong target. Stated plainly because it is uncomfortable: the one design capable of
separating the hypotheses returned "threshold", was discarded for low n, and was replaced by
designs that cannot separate them without a bound on jitter nobody has. Re-running it at
n~400 AT the crossing is what finally settled this — see the decisive test above, which
reverses the sign of this paragraph's own reading.*

**Two numbers here should NOT be read as stable properties.** The tail cells beyond
1.94 ms (1/30, 3/30, 1/30) are not distinguishable from zero at n=30 — Wilson 95% for
1/30 is about [0.6%, 16.7%] and the rule of three puts 0/30's upper bound near 11% — so
the apparent rise at 2.66 ms is noise, and an earlier draft's "right-skewed tail — the
shape fork/exec latency actually has" was reading structure into four coin-flips. The rate
is also **load-dependent**: the same requested 1250 us gave 11/30 in the sweep and 56/60
in `discriminate.py` minutes later.

**The earlier "1-2 ms window" was in the wrong units** and is withdrawn: it was requested
sleep, not elapsed. What is defensible in elapsed time is a 50% crossing somewhere between
~1.9 and ~2.6 ms that moves with machine load — not a fixed edge — above which leaks become
rare but do NOT stop: single leaked runs turned up at 3.50 ms (1/29) and, in the later
sweep, at 3.75 ms (1/23). No leak was observed beyond 3.75 ms across ~800 randomized runs.
That is a weaker ceiling than the "~3.4 ms" an earlier draft of this report asserted three
times; the 3.75 ms leak falsified it, and this is the claim the data supports.

**Arm A is safe at every cell, including a write landing 11 microseconds after the prompt
appears.** That is the strongest single number here.

### Why this refutes the harness-latency objection

A review raised the one hypothesis that would void Result 1: *maybe A is safe only because
the harness's own prompt-detect round-trip is slow, so the write always lands late.* The
refutation does not depend on knowing that round-trip's size. **The round-trip is a
property of the harness and is therefore common to both arms**, so it cannot explain a
divergence *between* them — and at a fixed delay of 0.011 ms, A is 0/30 while B is 30/30.
Same harness, same instant, opposite outcomes. The difference lives in the snippet.

(An earlier draft argued this as "under that hypothesis A would leak at delay 0", which is
the weaker form and not strictly entailed. The A-vs-B contrast at fixed delay is the
argument that works.)

## Result 4 — the mechanism

- Replacing `stty -echo` with `/usr/bin/true` — a fork/exec that touches no terminal
  state — leaks identically (**40/40**, `ptyrace3.py`). This is the discriminating
  control: it holds "a fork/exec sits between prompt and read" constant while removing
  "the fork/exec is `stty`". The cause is not `stty`.
- Fork+exec cost, 100 reps: `/bin/stty` **1.71 ms**, `/usr/bin/true` **1.55 ms**.
  **Treat this as order-of-magnitude context only, NOT as corroboration.** It was measured
  from Python via `subprocess.run`, with no pty in the loop, and it times fork -> exec ->
  exit -> *reap*, whereas the window that matters is fork -> the moment `tcsetattr` lands,
  a strict prefix of that. Different forker, different context, different quantity. An
  earlier draft called the near-match "predicted and observed magnitudes coincide" and
  claimed it upgraded the mechanism "from a story to a result". That was an overclaim and
  is withdrawn.

So the earned claim is: **a fork/exec between the prompt and `read -s` is sufficient to
open the leak** (the `/usr/bin/true` control), and the window is not a fixed edge — the 50%
crossing moved ~0.5 ms and its width moved 3-5x between two sweeps minutes apart, and single
leaks recur far outside the window (3.50 ms, 3.75 ms) where a run-invariant threshold cannot
place them. **The fixed-threshold family is EXCLUDED** by `fixedauc.py`: at a fixed delay both
outcomes occur across the same elapsed band, medians 9 us apart, AUC 0.2449 where every fixed-C
model requires > 0.50 (a one-sided test — see the null above). **The report stops there and does
NOT name the mechanism.** Calling it "a genuine race" was asserted in three earlier drafts on
three different arguments, two of them retracted, and the surviving probe (`diffC.py`) fails its
own leak-rate consistency check by ~0.30 ms — enough to establish that the duration term VARIES,
not enough to identify which term. No binned sweep established any of this — `binned2.py` in
particular does not, and an earlier draft claimed that it did. The in-situ duration of `stty`'s
own tcsetattr was never isolated, and the leak RATE is load-dependent rather than a fixed
property.

Two alternative mechanisms are excluded by data already collected: `stty` flushing the
input queue would have made B *lose* the password, and B reads it correctly 40/40; and
`read -s`'s save/restore in arm B saves echo-already-off and restores echo-off, which
cannot cause an *earlier* leak.

## What this means

1. **The committed code is safe against a caller that waits for the prompt** (0/40, and
   0/30 at every delay including zero) — **and still leaks against one that does not**
   (Result 2). Both halves belong to the same sentence; the first alone overstates it.
2. **The uncommitted change introduces the leak it claims to narrow** (0 → 40/40). Its
   comment says `stty -echo` "narrows that window as far as bash allows". It opens one.
3. **The cause is a fork/exec between the prompt and `read -s`, not `stty` itself** —
   any external command there will do it. **It is not a fixed cutoff** — at a fixed delay both
   outcomes occur across the same elapsed band (medians 9 us apart, AUC 0.2449 where every
   fixed-threshold model needs > 0.50, n=400). The crossing also moves with load (~0.5 ms between
   two sweeps minutes apart) and leaks recur above the window (3.50 ms, 3.75 ms). The report
   deliberately stops short of naming the mechanism. See Result 3.
4. **If `stty -echo` is wanted at all it must precede the prompt** (arm D, 0/40) — but
   that still does nothing for the instant-write caller.
5. The genuinely unfixed case is the instant-write one, and it needs the card's own
   proposed items **2 (refuse a pty-with-piped-stdin loudly)** or **3 (accept the password
   on fd 3)** — not an echo tweak.

## Scope limit, stated because it is the weakest joint

Every arm is a **synthetic snippet**, not the real script. It models the two lines
(`printf` prompt, then `read -rs`) that `cmd_login`'s TTY branch and
`cmd_invalidate_password` share, and the uncommitted diff changes exactly those two lines
in both. It does **not** model `_api`, the `.env.local` fallback, or `cmd_login`'s non-TTY
branch — which per the card's own STALE note reads no password at all. Latency *before*
the prompt is the variable under study, and the real script has more of it than the
snippet does; that direction makes the real `cmd_invalidate_password` no *safer* than arm
B, but the exact rate was not measured on the script itself.

Also inferred rather than executed: under `pty.fork()` stdin is a tty, so
`cmd_invalidate_password`'s `[ ! -t 0 ]` refusal at :344 does not fire and the prompt is
reached. Read from the source; not run against the function.

**`diffC.py` measures an UNCONTENDED C.** Its child has no incoming write competing for the line
discipline, and contention with input handling is precisely what the race is about — so the
number is `C` as measured with the competitor absent, and `C + w` at that (the bracketing
`printf` is inside the window). Both push the same way: it is an **upper bound on C's mean**, and
its VARIANCE is the claim being made, which the bracket does not inflate.

**Every leak rate in this report is a FLOOR, not an estimate.** The detector tests for the
COMPLETE secret (`SECRET in buf`), so a run where `stty` lands MID-echo — a partial password on
the terminal — is scored **clean**. Partial disclosure of a governance password is still
disclosure, so the true rates exceed every number here by an unmeasured amount.

**Two consequences that are NOT confined to this scope note.** First, the floor is not uniform:
partial echoes concentrate at the BOUNDARY, which is exactly the population the AUC discriminates
on — so the detector defect is a candidate bias on the AUC statistic, a third escape alongside
negative `Corr(a+b, full)` and correlated measurement error in `full`, not an independent
housekeeping caveat. Second, **a floor strengthens a positive finding and WEAKENS a negative one,
and arm A's is negative**: `0/390` is a floor on "no leak", so arm A could have produced partial
echoes that scored clean. The disposition is unaffected — arm A 0/390 against arm B 40/40 is a
comparison of two floors measured the same way — but "arm A never leaks" is the one sentence in
this report that the detector defect makes weaker rather than stronger.

## Card-state contradiction, independent of all of the above

`design/tasks/TRDD-20260715_010800+0200-1HUKAYI6-*.md` simultaneously carries:

- `column: planned`, `approved: true`, approved by the user 2026-09-05; and
- a `## VERIFIED STALE 2026-08-22 — no live defect. Do not spend an owner decision here.`
  section recommending it be refused or closed; and
- an **uncommitted implementation** of its proposed-fix item 1, in the working tree since
  ~2026-09-05.

Three states that cannot all be right. The measurement settles part of it: the STALE
note's technical argument ("`read -s` IS bash's echo suppression; `stty` is an alternative,
not an addition") is **correct, and is precisely why the change regresses** — but its
conclusion "no live defect" is **wrong for the instant-write caller**, which leaks 40/40
on the committed code.

## Recommended disposition (the owner's call — priority 0, severity critical, user-approval)

- **Do not commit** `scripts/aimaestro-governance.sh` as it stands. It is a regression.
- Do not delete it either without the owner's word (RULE 0 — uncommitted work).
- Reframe the card on the measurement: the live defect is the **instant-write** path, and
  the fix is *refuse* or *fd 3*, not echo handling.
- Land the card's own verification item 4 as a real test — both caller shapes, with the
  naked-`read -r` positive control and the delay sweep — or the next audit re-litigates
  this from first principles again, as this one did.
