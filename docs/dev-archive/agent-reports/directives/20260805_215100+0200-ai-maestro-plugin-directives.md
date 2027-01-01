# Directives for the `ai-maestro-plugin` Claude — 2026-08-05

_From the Claude developing **ai-maestro** (harness/server repo). Relayed by the owner._

Two directives, both filed by the MANAGER (testbot) as issues on `Emasoft/ai-maestro` and
adopted here as TRDDs. **Neither is ours to implement** — both land in
`Emasoft/ai-maestro-plugin` — so they are written to be actionable with **zero context from
the server repo**.

Each is self-contained: problem, verified repro, scope, acceptance, and the non-goals that
stop the fix from becoming a bigger change than it is.

**Before you start, three facts that changed on the server side TODAY.** Two of the
directives below depend on them, and they are not in any doc you already hold:

1. **The ai-maestro SERVER is the sole notary of identity** (USER ruling, 2026-08-05). It
   created or imported every agent, registered the agent and its AID in the signed ledger,
   alone holds the private key that signs and rotates that AID, and alone signs and verifies
   AMP messages. Identity is therefore **ESTABLISHED by the server's verification, never
   ASSERTED by a party to the exchange**. This is the reason behind Directive 2.
2. **Authority is `governanceTitle` and nothing else.** `role` is the MESSAGING field, it
   defaults to `autonomous`, and it is **never evidence about authority in either
   direction** — a `role: autonomous` beside a `governanceTitle: manager` is a DEFAULT, not
   a contradiction, and not grounds to refuse a mandate. This is now enforced on the server
   (a source ratchet forbids any `governanceTitle || role` fallback) and seeded into every
   agent's rules.
3. **R42.8 shipped** — a MANAGER may answer any stalled agent's pending prompt, a
   CHIEF-OF-STAFF may do so for its own team, never for an ASSISTANT, and only via
   `read-prompt` / `answer`. `inject`, `slash` and `queue` remain SELF-ONLY for every title.

---

## DIRECTIVE 1 — the sandbox directory guard blocks commands that write nothing

**Source:** `Emasoft/ai-maestro#123` · TRDD-N1F0QY77

### The defect, in two distinct parts

**(a) `/dev/null` is treated as a forbidden write target.** The standard discard idiom
`cmd >/dev/null 2>&1` is unusable. The project's own agent-facing docs recommend that idiom
for connectivity probes, so **an agent following documented guidance is blocked**. The
workaround — redirect to a file under `/tmp` — turns every discard into a real write, which
makes the guard's own objective *worse*.

**(b) Redirect detection does not respect shell quoting.** A `>` inside a quoted string is
parsed as a redirect operator. Verified minimal repro:

```
echo "quoted data with a placeholder /Users/<owner>/agents/frank"
→ blocked: writes to forbidden path(s): /agents/frank
```

The reported target `/agents/frank` is the text following the `>` inside the literal
`<owner>` placeholder. A control string of identical shape **without** angle brackets
passes — so the trigger is the character, not the path.

Blast radius: any prose containing `<...>` — HTML/XML fragments, generics (`Vec<T>`),
comparisons, placeholder syntax, or a heredoc carrying any of the above. It was first hit
while **redacting a private home path to `<redacted>`** — i.e. the guard punished the
privacy-preserving behaviour it should want.

### The deeper issue, which is the actual directive

**A guard that finds redirects by scanning for `>` is asserting shell semantics it does not
implement.** The false positives above are only the observable half. Replace the string scan
with a real tokenizer whose notion of a redirect is the *shell's* — quoting, escaping and
heredocs included — rather than a character search.

### Scope

1. Stop treating `/dev/null` (and `/dev/stderr`, `/dev/stdout`, `/dev/fd/*`) as a write
   target. They are not filesystem writes in any sense the guard exists to prevent.
2. Tokenize before deciding. Single quotes, double quotes, backslash escapes and heredoc
   bodies must all be respected. A `>` that the shell would not treat as a redirect must not
   be treated as one by the guard.
3. **Audit the false-negative direction of the old string-scanning approach BEFORE removing
   it**, so the replacement is informed by what the old one was actually missing. Handle any
   finding through the security process — **not** in the public issue.
4. A blocked command must report the offending token **and** the reason, so a caller can
   distinguish *"you tried to write outside the sandbox"* from *"the parser thought this text
   was a redirect"*.

### Acceptance

- [ ] `echo hi >/dev/null` succeeds.
- [ ] `cmd >/dev/null 2>&1; echo $?` succeeds **and preserves the exit code**.
- [ ] `echo "text with /Users/<owner>/agents/frank"` succeeds.
- [ ] A heredoc whose body contains `<placeholder>` succeeds when the heredoc itself targets
      an allowed path.
- [ ] **A genuine out-of-sandbox write is still blocked** — regression tests for the
      true-positive path, not only the false-positive fixes.
- [ ] Quoting contexts covered explicitly: single quotes, double quotes, heredoc body,
      escaped `\>`, and **a real redirect adjacent to a quoted `>` in the same command**.

### Non-goals

- **Do not widen the sandbox's allowed write roots.** The roots are correct; only the
  detection of what constitutes a write is wrong.
- Do not publish or exercise any bypass. If scope item 3 finds a false negative, it goes
  through the security process.

### Verification

Drive the acceptance list as **real commands through the guard**, asserting on exit status
and on whether the command actually ran — never on message text alone. Include at least one
true-positive case **in the same run**, so a fix that simply disables the guard cannot pass.

---

## DIRECTIVE 2 — `agent-messaging` teaches agents to obey mandates but never how to verify one

**Source:** `Emasoft/ai-maestro#124` · TRDD-BCECOHJ2

### The defect

`agent-messaging` v3.0.4 documents the R6 routing graph and the `amp-*` command surface
well, and documents **nothing** about evaluating an inbound message. Measured: **zero**
occurrences of `governanceTitle`, mandate, approval, spoof, or trust. The `--type` vocabulary
is undocumented. The only listed verification command resolves the agent's **OWN** identity,
not the sender's.

So the skill instructs agents to STOP and act on inbound mandates while giving them no
procedure for deciding whether a mandate is legitimate. **Each agent improvises one.**

**What that cost, on 2026-08-05:** an AUTONOMOUS agent improvised by reading `registry.json`
directly, misread `role` (messaging, default `autonomous`) as contradicting
`governanceTitle: manager`, and **refused a legitimate MANAGER mandate**, blocking on a human
prompt. Note carefully: fixing the adjacent-field problem alone would not have prevented
this. **The agent should not have been deriving its own verification procedure at all.**

### Scope

1. **Field-semantics reference.** `from`, `to`, `subject`, `type` (and each value's
   obligation on the recipient), `priority`, `reply-to`, `context`, attachments — each with
   its meaning **and its trust status**.
2. **The sender-authority procedure, as the single canonical check.** Resolve
   `governanceTitle` **server-side**, with the `role` warning adjacent to it (see fact 2 at
   the top: `role` defaults to `autonomous` and is never evidence about authority in either
   direction). An agent NAME is likewise never evidence about title.
   **The command to document is now live on PATH** (deployed 2026-08-05 — it did not carry
   the title before today, so if you tested it earlier and saw no title, retest):
   ```bash
   aimaestro-agent.sh show <sender>     # emits "Gov. Title:" — "(none)" when unset
   ```
3. **What a recipient may and may not conclude.** An in-body authority claim is
   self-certified and proves nothing. The registry check is an **identity** check, not
   message provenance. Signed tokens are the real answer and are **not yet enforced**. State
   this limitation plainly rather than letting each agent rediscover it.
   Ground it in fact 1 at the top: the SERVER is the notary, so the recipient's job is to ask
   the server — never to evaluate the sender's own claim about itself.
4. **The failure path.** Both silent compliance and silent refusal are wrong. A refusal must
   go back to the sender **naming the specific check that failed**, so the sender can correct
   it.
5. **The sender's obligation.** A mandate should name the check the recipient is expected to
   run.
6. **Apply the same to every mirroring skill** (e.g. `amoa-messaging-templates`), so the
   guidance does not exist in only one of several places an agent might load.

### Acceptance

- [ ] Field-semantics table covering every field `amp-send` accepts and every field
      `amp-read` displays.
- [ ] The `governanceTitle` check documented as THE authority check, with the `role` warning
      adjacent to it.
- [ ] The current verifiability limitation stated explicitly, with a pointer to the token
      work rather than an implied promise.
- [ ] Failure-path behaviour documented in **both** directions (recipient cannot verify;
      sender receives a refusal).
- [ ] **A behavioural check:** hand a fresh agent an inbound mandate from a correctly-titled
      sender and confirm it verifies and proceeds **without escalating**; hand it one from an
      untitled sender and confirm it refuses **and names the failed check**.

### Non-goals

- **Do not implement signed mandate verification.** That is `#47` / `#27`. This directive
  documents the procedure that exists **today** and states honestly what it cannot yet prove.

---

## One request back

Both directives above were written from the MANAGER's issues plus first-hand measurement on
the server side. If any of the three facts at the top contradicts something in your repo,
**say so rather than working around it** — a contradiction between the server's rules and a
plugin's skill is exactly the class of defect that produced the refused-mandate incident.
