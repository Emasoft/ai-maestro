# TRDD-2PFVKO7P deploy, 2026-10-02
- Rust build (scripts/build-jsonl-reader.sh): exit 0, binary mtime Oct 2 20:44 (was May 6), 1603680 bytes. Rebuilt again by yarn build.
- Binary proof: `cargo test --release fable_5_native` ok (context_limit_for_model claude-fable-5-1 == 1_000_000, fable-6 == 200_000); `strings` shows fable-5 in binary. The binary has no CLI mode to print a limit (stdin JSON protocol, context_at only), so no live transcript run.
- yarn build (with-node.sh): exit 0, 1249s, log /tmp/aim-build.txt.
- Bundle proof: .next/server has `/(?:sonnet|opus|fable)-5(?![0-9])/` and `--system-prompt-file ${n}`; old `--system-prompt "$(cat` 0 files. opus41/fable5/opus5 price table is in .next/static/chunks/5666.*.js (client-side, token-cost.ts used by components only; 0 in .next/server is expected).
- pm2 restart: exit 0, status online, unstable_restarts 0, "Ready on 127.0.0.1:23000" 21:08:16, SECURITY/Startup lines clean. Err log logs/pm2-error.log shows only statusline-ingest noise since boot.
- HTTP poll: FAILED to get 200 in ~16 min. Port listens (lsof), but connections time out (curl 000), occasional 401. Host load average 134-157 (alcore, skill-scanner, python, claude plugin list), not the server. Not a deploy fault; effect check not run live.
- Effect check: no read-only route confirmed. Value computed at services/sessions-browser/local-context-breakdown.ts:1167 (contextLimitForModel), lib/context-limits.ts.
