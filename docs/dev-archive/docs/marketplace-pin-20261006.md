# marketplace pin: web-scenario-tester 0.1.3 -> 0.1.11
PR: https://github.com/Emasoft/ai-maestro-plugins/pull/22 (not merged). One-line diff in .claude-plugin/marketplace.json (line 191); JSON validated with json.tool. No repo validator script exists.
Tester plugin.json on default branch: 0.1.11.
Root cause: tester's notify-marketplace.yml dispatches plugin=<repo name> (ai-maestro-web-scenario-tester); marketplace entry is named web-scenario-tester. update-plugin-version.yml matches on p.get('name') == plugin, so no entry matches and runs succeed with no change. Notify runs for 0.1.8-0.1.11 succeeded with MARKETPLACE_PAT configured, so dispatches were sent. Suggested follow-up: match on the repository URL or add an alias.
Note: git_safety_guard required a single-use OTP for `git switch -c` in the scratch clone (clean tree).
