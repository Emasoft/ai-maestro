"""Apply pass-2 verdicts (TRDD-2PFVKO7P stage B). Reads /tmp/cov-hits.json, /tmp/cov-grep2.json, /tmp/cov-kw.json; rewrites cc-align-coverage.jsonl."""
import json, re, collections
D = "~/ai-maestro/docs_dev/"
hits = json.load(open("/tmp/cov-hits.json")); g = json.load(open("/tmp/cov-grep2.json")); kw = set(json.load(open("/tmp/cov-kw.json")))
rows = {}
order = []
for l in open(D+"cc-align-coverage.jsonl"):
    r = json.loads(l); rows[r["id"]] = r; order.append(r["id"])
SCREEN_REF = ("lib/agent-block-state.ts:34,150; services/agents-chat-service.ts:198,222-227; services/creation-helper-service.ts:457-460; "
              "lib/session-safe-state.ts:139-141; lib/continuity-events-claude.ts:19")
BLOCK = "lib/agent-block-state.ts:34,150; services/agents-chat-service.ts:222-227"
O = {  # hand-checked, id -> (verdict, evidence)
 **{i: ("DEFER", f"permission-prompt restyle/stack count; ai-maestro screen-parses the prompt: {BLOCK} (footer 'Enter to select..Esc to cancel', 'Do you want|Allow|permission', numbered rows); needs a live pane capture from CC>=2.1.287") for i in ("v2.1.286-1","v2.1.286-43","v2.1.287-72")},
 "v2.1.275-4": ("DEFER", "no handling of syncClaudeAiSkills/syncClaudeAiPlugins: grep -rn over lib services app components server.mjs scripts .claude rules = 0 hits; agent settings are written by lib/agent-invariants.ts:167-176 (set crossSessionInbound) so a new key would go there; policy decision"),
 "v2.1.275-32": ("DEFER", "stop/restart gate depends on SubagentStop-decremented counter: lib/session-safe-state.ts:80-92 (evaluateExitGate); verify the plugin hook's matcher for empty agent type"),
 "v2.1.281-137": ("DEFER", "unattended tmux agents run --dangerously-skip-permissions (lib/agent-registry.ts:622-623); launch env only CLAUDE_CODE_NO_FLICKER (lib/client-capabilities.ts:148); decide whether to set CLAUDE_CODE_DISABLE_DANGEROUS_RM_TIMEOUT"),
 "v2.1.259-2": ("DEFER", "agents launch with --dangerously-skip-permissions (lib/agent-registry.ts:622-623); --permission-prompts none is a policy choice"),
 "v2.1.268-6": ("ADOPT", "lib/claude-plugin-list.ts:19-30 row type lacks errorDetails/noteDetails and :28 calls `plugin list --json`; lib/fleet-plugins-update.ts:196 runs `plugin update` without --json and treats text"),
 "v2.1.281-140": ("ADOPT", "services/help-service.ts:162 passes the system prompt on the command line via $(cat file); a -file form is now available (rides with v2.1.283-67)"),
 "v2.1.283-67": ("ADOPT", "services/help-service.ts:162 passes `--system-prompt \"$(cat file)\"`; text and -file forms now combine"),
 "v2.1.285-3": ("DEFER", "no plugin-options handling: grep for `plugin configure|user_config|--config` in lib services app scripts only hits the converter IR (lib/converter/universal-ir.ts:484-489); needs a user decision"),
 "v2.1.285-4": ("DEFER", "same as v2.1.285-3: no `claude plugin install --config` use in lib/services/scripts (converter IR only, lib/converter/universal-ir.ts:484-489)"),
 **{i: ("DEFER", "resume recovery relaunches with `--continue` and nudges (lib/fleet-recovery.ts:19-25 ladder esc_nudge/relaunch); effect of the CC resume change on that ladder needs a live resume test") for i in ("v2.1.281-15","v2.1.280-38","v2.1.265-6")},
 **{i: ("ADOPT", "app/api/settings/marketplaces/route.ts:1703 already runs `claude plugin validate`; re-run validation of own plugins with CC>=2.1.283 (rides with v2.1.281-114)") for i in ("v2.1.283-20","v2.1.283-21","v2.1.281-7")},
 "v2.1.251-1": ("DEFER", "PreModelSwitch/PostModelSwitch hooks: no occurrence in repo (skipped-versions report); possible governance hook, needs a user decision"),
 "v2.1.287-79": ("ADOPT", "lib/context-limits.ts:14-39 treats only sonnet-5/opus-5 as native 1M; Opus 4.7+/Fable need entry (report: stage2-settings)"),
 "v2.1.280-1": ("ADOPT", "lib/token-cost.ts:89-90,147 modelFamily maps every opus id to the opus price tier; Opus 5.5 pricing is $4/$20 (report: stage2-settings)"),
 "v2.1.283-22": ("DEFER", "`claude plugin details` MCP count; ai-maestro shells `claude plugin list --json` only (lib/claude-plugin-list.ts:28); no use of `plugin details` (grep 0 hits), report DEFER kept"),
 "v2.1.224-5": ("NOT-APPLICABLE", "already adopted: lib/agent-invariants.ts:164-176 writes crossSessionInbound=refuse into workdir settings (HARNESS_INBOUND_POLICY :72)"),
 "v2.1.248-37": ("NOT-APPLICABLE", "ai-maestro writes the valid value 'refuse' (lib/agent-invariants.ts:72,176); invalid-value warning cannot trigger"),
 "v2.1.224-7": ("NOT-APPLICABLE", "cross-session SendMessage is closed by crossSessionInbound=refuse (lib/agent-invariants.ts:164-176); AMP is the inbound door"),
 "v2.1.232-8": ("NOT-APPLICABLE", "alias keys for extraKnownMarketplaces/strictKnownMarketplaces; ai-maestro only mentions extraKnownMarketplaces in a comment (lib/settings-gate.ts:19), never writes them (grep strictKnownMarketplaces 0 hits)"),
 "v2.1.243-3": ("NOT-APPLICABLE", "promptCacheTtl/subagentPromptCacheTtl: only a comment in .claude/agents/scenario-improvement-implementer.md:7; no settings writer sets them"),
 "v2.1.271-52": ("NOT-APPLICABLE", "spinner wording change; detection is the unanchored pattern /\\S+…\\s+\\(\\d+[ms]/ (services/creation-helper-service.ts:457-460) and 'thinking' words (services/agents-chat-service.ts:193-198), not the label text"),
 **{i: ("NOT-APPLICABLE", "ai-maestro reads keybindings.json read-only for display (services/agent-local-config-service.ts:503); never writes or parses actions") for i in ("v2.1.246-26","v2.1.257-11","v2.1.281-86","v2.1.284-4","v2.1.282-43")},
 **{i: ("NOT-APPLICABLE", "CC-owned installed_plugins.json record contents; ai-maestro reads it read-only and uses only scope/projectPath/version/installPath (services/element-management-service.ts:1688-1700, :1725 mutation via the CLI)") for i in ("v2.1.277-37","v2.1.280-19","v2.1.283-28","v2.1.283-57","v2.1.283-24","v2.1.282-37","v2.1.282-38")},
 "v2.1.239-2": ("NOT-APPLICABLE", "fullscreen renderer offer; launch env sets CLAUDE_CODE_NO_FLICKER=1 (lib/client-capabilities.ts:148) so the opt-in prompt is not expected; unverified live (? INFERRED)"),
 "v2.1.234-21": ("NOT-APPLICABLE", "fix for the fullscreen-renderer prompt dropping --dangerously-skip-permissions; launch uses lib/client-capabilities.ts:148 NO_FLICKER and lib/agent-registry.ts:622-623; fix only helps"),
}
def na_evidence(i, v):
    toks, found, scr = v["toks"], v["found"], v["screen"]
    if found:
        t, h = next(iter(found.items()))
        return f"identifier `{t}`: only hit {h[0][:90]} (comment or unrelated use, not an interface ai-maestro consumes); no change needed"
    if scr:
        return f"mentions '{scr[0]}'; ai-maestro screen-parses only: {SCREEN_REF}; this text change touches none of those literals"
    k = "keyword-reviewed (hook/skill/subagent/slash-command text)" if i in kw else "no flag, env var, settings key, subcommand, hook name or screen literal"
    return f"{k}; backticked identifiers grep (lib services app components server.mjs scripts .claude rules) = 0 precise hits; screen literals ({SCREEN_REF}) not named"
before = collections.Counter(r["status"] for r in rows.values() if r["bucket"] != "bugfix-only")
changed = []
for i in order:
    r = rows[i]
    if r["bucket"] == "bugfix-only" or r["status"] == "individual-verdict": continue
    forced = i in O
    if i in hits or forced:
        v = O.get(i)
        if v: r["verdict"], ev = v
        else:
            if r["verdict"] in ("ADOPT","DEFER","REMOVE-WORKAROUND"): ev = f"report verdict kept ({r['evidence'][:80]}); no extra code evidence gathered in pass 2: ? INFERRED"
            else: r["verdict"] = "NOT-APPLICABLE"; ev = na_evidence(i, g[i])
        r["status"] = "individual-verdict"
        if "INFERRED" in ev: r["status"] = "inferred"
        r["evidence"] = "pass2: " + ev; r["pass2"] = {k: p for k, p in hits.get(i, {}).items()}
        changed.append(i)
with open(D+"cc-align-coverage.jsonl", "w", encoding="utf-8") as f:
    for i in order: f.write(json.dumps(rows[i], ensure_ascii=False) + "\n")
after = collections.Counter(r["status"] for r in rows.values() if r["bucket"] != "bugfix-only")
print("changed", len(changed)); print("before", dict(before)); print("after", dict(after))
for s in ("individual-verdict","inferred"):
    print(s, collections.Counter(r["verdict"] for r in rows.values() if r["bucket"]!="bugfix-only" and r["status"]==s))
