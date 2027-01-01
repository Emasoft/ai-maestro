
============================================================
Plugin Validation Report
============================================================

Summary:
  CRITICAL: 0
  MAJOR:    0
  MINOR:    0
  NIT:      31
  WARNING:  76

Details:
  [NIT] ⚠ [skillaudit:code_execution SHELL_EXEC] (demoted, needs review) Shell command execution (bin/amw-sound-analyze.mjs):168
  [NIT] ⚠ [skillaudit:agent_manipulation A2A_CAPABILITY_ABUSE] (demoted, needs review) A2A capability escalation / abuse (agents/amw-slop-verifier-agent.md):298
  [NIT] ⚠ [skillaudit:filesystem PATH_TRAVERSAL] (demoted, needs review) Path traversal attack (agents/amw-legal-expert-agent.md):375
  [NIT] ⚠ [skillaudit:agent_manipulation A2A_CROSS_AGENT_INJECT] (demoted, needs review) Cross-agent prompt injection via A2A (skills/amw-text-visual-cheatsheets/SKILL.md):40
  [NIT] ⚠ [skillaudit:agent_manipulation A2A_CROSS_AGENT_INJECT] (demoted, needs review) Cross-agent prompt injection via A2A (skills/amw-react-promptify/SKILL.md):76
  [NIT] ⚠ [skillaudit:code_execution CMD_INJECTION] (demoted, needs review) Command injection (skills/amw-infographics/references/TECH-interactive-builder-mode.md):80
  [NIT] ⚠ [skillaudit:credential_reference CRED_ENV_SAFE] (demoted, needs review) Credential reference (documentation) (skills/amw-shadcn-ui/docs/registry/examples.mdx):526
  [NIT] ⚠ [skillaudit:credential_reference CRED_ENV_SAFE] (demoted, needs review) Credential reference (documentation) (skills/amw-shadcn-ui/docs/registry/registry-item-json.mdx):319
  [NIT] ⚠ [skillaudit:code_execution SHELL_EXEC] (demoted, needs review) Shell command execution (skills/amw-mermaid-render/references/TECH-auto-install-dependency.md):44
  [NIT] ⚠ [skillaudit:denial_of_service REGEX_DOS] (demoted, needs review) ReDoS / catastrophic regex (skills/amw-design-md-author/references/TECH-cjk-localization.md):80
  [NIT] ⚠ [skillaudit:filesystem PATH_TRAVERSAL] (demoted, needs review) Path traversal attack (skills/amw-design-md/references/TECH-91-shadow-and-elevation-extract.md):20
  [WARNING] Agent body is very long (6333 words, recommended: <2000) (agents/amw-motion-designer-agent.md)
  [WARNING] Agent body should include a role definition ('You are...' or a clear third-person identity statement) (agents/amw-motion-designer-agent.md)
  [WARNING] No <example> blocks found (recommended: at least 2 for trigger quality; not required) (agents/amw-motion-designer-agent.md)
  [WARNING] Agent body is very long (3063 words, recommended: <2000) (agents/amw-design-md-auditor-agent.md)
  [WARNING] Agent body should include a role definition ('You are...' or a clear third-person identity statement) (agents/amw-design-md-auditor-agent.md)
  [WARNING] No <example> blocks found (recommended: at least 2 for trigger quality; not required) (agents/amw-design-md-auditor-agent.md)
  [WARNING] Agent body is very long (6259 words, recommended: <2000) (agents/amw-email-designer-agent.md)
  [WARNING] Agent body should include a role definition ('You are...' or a clear third-person identity statement) (agents/amw-email-designer-agent.md)
  [WARNING] No <example> blocks found (recommended: at least 2 for trigger quality; not required) (agents/amw-email-designer-agent.md)
  [WARNING] Agent body is very long (6663 words, recommended: <2000) (agents/amw-brand-researcher-agent.md)
  [WARNING] Agent body should include a role definition ('You are...' or a clear third-person identity statement) (agents/amw-brand-researcher-agent.md)
  [WARNING] No <example> blocks found (recommended: at least 2 for trigger quality; not required) (agents/amw-brand-researcher-agent.md)
  [WARNING] Agent body is very long (6391 words, recommended: <2000) (agents/amw-multilanguage-copywriter-agent.md)
  [WARNING] No <example> blocks found (recommended: at least 2 for trigger quality; not required) (agents/amw-multilanguage-copywriter-agent.md)
  [WARNING] Agent body is very long (4382 words, recommended: <2000) (agents/amw-design-contract-validator-agent.md)
  [WARNING] No <example> blocks found (recommended: at least 2 for trigger quality; not required) (agents/amw-design-contract-validator-agent.md)
  [WARNING] Agent body is very long (4705 words, recommended: <2000) (agents/amw-accessibility-auditor-agent.md)
  [WARNING] No <example> blocks found (recommended: at least 2 for trigger quality; not required) (agents/amw-accessibility-auditor-agent.md)
  [WARNING] Agent body is very long (6480 words, recommended: <2000) (agents/amw-component-library-architect-agent.md)
  [WARNING] Agent body should include a role definition ('You are...' or a clear third-person identity statement) (agents/amw-component-library-architect-agent.md)
  [WARNING] No <example> blocks found (recommended: at least 2 for trigger quality; not required) (agents/amw-component-library-architect-agent.md)
  [WARNING] Agent body is very long (5658 words, recommended: <2000) (agents/amw-sound-designer-agent.md)
  [WARNING] Agent body should include a role definition ('You are...' or a clear third-person identity statement) (agents/amw-sound-designer-agent.md)
  [WARNING] No <example> blocks found (recommended: at least 2 for trigger quality; not required) (agents/amw-sound-designer-agent.md)
  [WARNING] Agent body is very long (7258 words, recommended: <2000) (agents/amw-asset-generator-agent.md)
  [WARNING] No <example> blocks found (recommended: at least 2 for trigger quality; not required) (agents/amw-asset-generator-agent.md)
  [WARNING] Agent body is very long (6580 words, recommended: <2000) (agents/amw-diagram-producer-agent.md)
  [WARNING] No <example> blocks found (recommended: at least 2 for trigger quality; not required) (agents/amw-diagram-producer-agent.md)
  [WARNING] Agent body is very long (4999 words, recommended: <2000) (agents/amw-slop-verifier-agent.md)
  [WARNING] Agent body should include a role definition ('You are...' or a clear third-person identity statement) (agents/amw-slop-verifier-agent.md)
  [WARNING] No <example> blocks found (recommended: at least 2 for trigger quality; not required) (agents/amw-slop-verifier-agent.md)
  [WARNING] Agent body is very long (9529 words, recommended: <2000) (agents/amw-infographic-builder-agent.md)
  [WARNING] Agent body should include a role definition ('You are...' or a clear third-person identity statement) (agents/amw-infographic-builder-agent.md)
  [WARNING] No <example> blocks found (recommended: at least 2 for trigger quality; not required) (agents/amw-infographic-builder-agent.md)
  [WARNING] Agent body is very long (4734 words, recommended: <2000) (agents/amw-user-research-analyst-agent.md)
  [WARNING] Agent body should include a role definition ('You are...' or a clear third-person identity statement) (agents/amw-user-research-analyst-agent.md)
  [WARNING] No <example> blocks found (recommended: at least 2 for trigger quality; not required) (agents/amw-user-research-analyst-agent.md)
  [WARNING] Agent body is very long (10310 words, recommended: <2000) (agents/ai-maestro-webdesign-main-agent.md)
  [WARNING] No <example> blocks found (recommended: at least 2 for trigger quality; not required) (agents/ai-maestro-webdesign-main-agent.md)
  [WARNING] Agent body is very long (6083 words, recommended: <2000) (agents/amw-legal-expert-agent.md)
  [WARNING] Agent body should include a role definition ('You are...' or a clear third-person identity statement) (agents/amw-legal-expert-agent.md)
  [WARNING] No <example> blocks found (recommended: at least 2 for trigger quality; not required) (agents/amw-legal-expert-agent.md)
  [WARNING] Agent body is very long (6606 words, recommended: <2000) (agents/amw-video-producer-agent.md)
  [WARNING] No <example> blocks found (recommended: at least 2 for trigger quality; not required) (agents/amw-video-producer-agent.md)
  [WARNING] Agent body is very long (7503 words, recommended: <2000) (agents/amw-browser-tester-agent.md)
  [WARNING] No <example> blocks found (recommended: at least 2 for trigger quality; not required) (agents/amw-browser-tester-agent.md)
  [WARNING] Agent body is very long (4037 words, recommended: <2000) (agents/amw-design-md-author-agent.md)
  [WARNING] No <example> blocks found (recommended: at least 2 for trigger quality; not required) (agents/amw-design-md-author-agent.md)
  [WARNING] Agent body is very long (4327 words, recommended: <2000) (agents/amw-seo-strategist-agent.md)
  [WARNING] Agent body should include a role definition ('You are...' or a clear third-person identity statement) (agents/amw-seo-strategist-agent.md)
  [WARNING] No <example> blocks found (recommended: at least 2 for trigger quality; not required) (agents/amw-seo-strategist-agent.md)
  [WARNING] Agent body is very long (5503 words, recommended: <2000) (agents/amw-form-designer-agent.md)
  [WARNING] Agent body should include a role definition ('You are...' or a clear third-person identity statement) (agents/amw-form-designer-agent.md)
  [WARNING] No <example> blocks found (recommended: at least 2 for trigger quality; not required) (agents/amw-form-designer-agent.md)
  [WARNING] Agent body is very long (9826 words, recommended: <2000) (agents/amw-wireframe-builder-agent.md)
  [WARNING] Agent body should include a role definition ('You are...' or a clear third-person identity statement) (agents/amw-wireframe-builder-agent.md)
  [WARNING] No <example> blocks found (recommended: at least 2 for trigger quality; not required) (agents/amw-wireframe-builder-agent.md)
  [WARNING] Agent body is very long (7120 words, recommended: <2000) (agents/amw-design-md-extractor-agent.md)
  [WARNING] No <example> blocks found (recommended: at least 2 for trigger quality; not required) (agents/amw-design-md-extractor-agent.md)
  [WARNING] Agent body is very long (4494 words, recommended: <2000) (agents/amw-design-resume-agent.md)
  [WARNING] No <example> blocks found (recommended: at least 2 for trigger quality; not required) (agents/amw-design-resume-agent.md)
  [NIT] markdownlint: ../../../../../../..~/Code/AI-MAESTRO-WEBDESIGN-AGENT/skills/amw-design-md/references/writing-voice.md:45 error MD028/no-blanks-blockquote Blank line inside blockquote
  [NIT] markdownlint: ../../../../../../..~/Code/AI-MAESTRO-WEBDESIGN-AGENT/skills/amw-design-md/references/writing-voice.md:47 error MD028/no-blanks-blockquote Blank line inside blockquote
  [NIT] markdownlint: ../../../../../../..~/Code/AI-MAESTRO-WEBDESIGN-AGENT/skills/amw-design-md/references/writing-voice.md:61 error MD028/no-blanks-blockquote Blank line inside blockquote
  [NIT] markdownlint: ../../../../../../..~/Code/AI-MAESTRO-WEBDESIGN-AGENT/skills/amw-design-md/references/writing-voice.md:63 error MD028/no-blanks-blockquote Blank line inside blockquote
  [NIT] markdownlint: ../../../../../../..~/Code/AI-MAESTRO-WEBDESIGN-AGENT/skills/amw-design-md/references/writing-voice.md:83 error MD028/no-blanks-blockquote Blank line inside blockquote
  [NIT] markdownlint: ../../../../../../..~/Code/AI-MAESTRO-WEBDESIGN-AGENT/skills/amw-design-md/references/writing-voice.md:85 error MD028/no-blanks-blockquote Blank line inside blockquote
  [NIT] markdownlint: ../../../../../../..~/Code/AI-MAESTRO-WEBDESIGN-AGENT/skills/amw-design-md/references/writing-voice.md:87 error MD028/no-blanks-blockquote Blank line inside blockquote
  [NIT] markdownlint: ../../../../../../..~/Code/AI-MAESTRO-WEBDESIGN-AGENT/skills/amw-design-md/references/writing-voice.md:89 error MD028/no-blanks-blockquote Blank line inside blockquote
  [NIT] markdownlint: ../../../../../../..~/Code/AI-MAESTRO-WEBDESIGN-AGENT/skills/amw-design-principles/references/TECH-motion-duration-budgets.md:64:125 error MD056/table-column-count Table column count [Expected: 4; Actual: 3; Too few cells, row will be missing data]
  [NIT] markdownlint: ../../../../../../..~/Code/AI-MAESTRO-WEBDESIGN-AGENT/skills/amw-design-principles/references/TECH-named-color-shadow-techniques.md:168:86 error MD056/table-column-count Table column count [Expected: 2; Actual: 3; Too many cells, extra data will be missing]
  [NIT] markdownlint: ../../../../../../..~/Code/AI-MAESTRO-WEBDESIGN-AGENT/skills/amw-design-principles/references/TECH-ux-laws-encyclopedia.md:385:3 error MD042/no-empty-links No empty links [Context: "[Halo effects of fully develop..."]
  [NIT] markdownlint: ../../../../../../..~/Code/AI-MAESTRO-WEBDESIGN-AGENT/skills/amw-shadcn-ui/docs/changelog/2023-06-new-cli.mdx:20 error MD001/heading-increment Heading levels should only increment by one level at a time [Expected: h2; Actual: h3]
  [NIT] markdownlint: ../../../../../../..~/Code/AI-MAESTRO-WEBDESIGN-AGENT/skills/amw-shadcn-ui/docs/changelog/2023-06-new-cli.mdx:299 error MD024/no-duplicate-heading Multiple headings with the same content [Context: "Button"]
  [NIT] markdownlint: ../../../../../../..~/Code/AI-MAESTRO-WEBDESIGN-AGENT/skills/amw-shadcn-ui/docs/changelog/2023-06-new-cli.mdx:316 error MD024/no-duplicate-heading Multiple headings with the same content [Context: "Sheet"]
  [NIT] markdownlint: ../../../../../../..~/Code/AI-MAESTRO-WEBDESIGN-AGENT/skills/amw-shadcn-ui/docs/changelog/2023-12-new-components.mdx:18 error MD001/heading-increment Heading levels should only increment by one level at a time [Expected: h2; Actual: h3]
  [NIT] markdownlint: ../../../../../../..~/Code/AI-MAESTRO-WEBDESIGN-AGENT/skills/amw-shadcn-ui/docs/changelog/2024-03-blocks.mdx:33 error MD001/heading-increment Heading levels should only increment by one level at a time [Expected: h2; Actual: h3]
  [NIT] markdownlint: ../../../../../../..~/Code/AI-MAESTRO-WEBDESIGN-AGENT/skills/amw-shadcn-ui/docs/changelog/2024-03-breadcrumb-otp.mdx:9 error MD001/heading-increment Heading levels should only increment by one level at a time [Expected: h2; Actual: h3]
  [NIT] markdownlint: ../../../../../../..~/Code/AI-MAESTRO-WEBDESIGN-AGENT/skills/amw-shadcn-ui/docs/changelog/2024-08-npx-shadcn-init.mdx:24 error MD001/heading-increment Heading levels should only increment by one level at a time [Expected: h2; Actual: h3]
  [NIT] markdownlint: ../../../../../../..~/Code/AI-MAESTRO-WEBDESIGN-AGENT/skills/amw-shadcn-ui/docs/changelog/2025-08-cli-3-mcp.mdx:9 error MD001/heading-increment Heading levels should only increment by one level at a time [Expected: h2; Actual: h3]
  [NIT] markdownlint: ../../../../../../..~/Code/AI-MAESTRO-WEBDESIGN-AGENT/skills/amw-shadcn-ui/docs/changelog/2025-10-new-components.mdx:19 error MD001/heading-increment Heading levels should only increment by one level at a time [Expected: h2; Actual: h3]
  [WARNING] No checklist or numbered-prose step list found — without one, neither the skill nor any consumer can detect when the skill's goal has been accomplished. Add either '- [ ]' checkboxes OR '1. step' numbered prose covering the workflow's terminating conditions. (skills/amw-generative-backgrounds/SKILL.md)
  [WARNING] No checklist or numbered-prose step list found — without one, neither the skill nor any consumer can detect when the skill's goal has been accomplished. Add either '- [ ]' checkboxes OR '1. step' numbered prose covering the workflow's terminating conditions. (skills/amw-memory-recall/SKILL.md)
  [WARNING] No checklist or numbered-prose step list found — without one, neither the skill nor any consumer can detect when the skill's goal has been accomplished. Add either '- [ ]' checkboxes OR '1. step' numbered prose covering the workflow's terminating conditions. (skills/amw-memory-write/SKILL.md)
  [WARNING] No checklist or numbered-prose step list found — without one, neither the skill nor any consumer can detect when the skill's goal has been accomplished. Add either '- [ ]' checkboxes OR '1. step' numbered prose covering the workflow's terminating conditions. (skills/amw-pretext/SKILL.md)
  [WARNING] README missing usage section (## Usage, ## Examples, or ## How to Use) (README.md)
  [WARNING] CHANGELOG.md is recommended for tracking version history (CHANGELOG.md)
  [WARNING] Found 21 Bash/Shell script(s) (.sh) — only natively available on linux, macos. Not natively available on Windows. Consider providing cross-platform alternatives or documenting requirements.
  [WARNING] Possible broken backtick path: `../amw-ascii-to-html/references/TECH-pwa.md` in agents/amw-asset-generator-agent.md (agents/amw-asset-generator-agent.md)
  [WARNING] [RC-PIPELINE-DRIFT-001] Plugin pipeline differs from the canonical CPV standard in scripts/publish.py. Run `/cpv-upgrade-plugin` (or `uvx cpv-remote-validate standardize <plugin> --fix --force-templates`) to migrate to the latest standard. Canon now bundles: idempotent publish.py with atomic push; SHA-pinned actions, per-job timeout-minutes, and env-sanitized run blocks across ci.yml, release.yml, and notify-marketplace.yml; actionlint + commitlint gates and a macOS test matrix in ci.yml; and an SBOM, a build-provenance attestation, and per-asset SHA256SUMS in release.yml. CAUTION: if you have deliberately customized this shared-canon file, `--force-templates` will OVERWRITE (and therefore REGRESS) your changes — to keep an intentional customization and silence this nudge, declare the file in `cpv.pipeline.intentional_divergence` in your plugin.json (the upgrade flow then skips force-overwriting it).
Unified diff (canonical → plugin):
--- canonical/scripts/publish.py
+++ plugin/scripts/publish.py
@@ -2,9 +2,8 @@
 """Unified publish pipeline: bypass-guard -> lint -> validate (remote CPV) -> test -> bump -> badge -> changelog -> commit -> push -> release.
 
 Modes:
-  --gate                  Pre-push gate: orchestrator check + lint (ruff/jscpd/
-                          actionlint/mypy) + validate + tests only (no bump/push).
-                          Called by git-hooks/pre-push automatically.
+  --gate                  Pre-push gate: orchestrator check + lint + validate + tests
+                          only (no bump/push). Called by git-hooks/pre-push automatically.
   --install-hook          Install git-hooks/pre-push into .git/hooks/ and set core.hooksPath.
   --install-branch-rules  Apply the cpv-branch-rules GitHub ruleset to the origin
                           (server-side CI enforcement — run once after first push).
@@ -36,12 +35,6 @@
        may initiate a push (verified via process ancestry, NOT env vars).
    G1. Version bump check (local vs remote, auto-detects origin/HEAD)
    G2. Lint (ruff)
-   G2b. Copy-paste check (jscpd, parity with ci.yml Mega-Linter COPYPASTE_JSCPD;
-        WARNs+skips if jscpd/npx unavailable so a push is never false-blocked)
-   G2c. Workflow lint (actionlint, parity with ci.yml Lint job; WARNs+skips if
-        actionlint unavailable so a push is never false-blocked)
-   G2d. Type-check (mypy scripts/ --ignore-missing-imports, parity with ci.yml
-        Lint job; WARNs+skips if mypy unavailable so a push is never false-blocked)
    G3. Validate (uvx cpv-remote-validate plugin . --strict)
    G4. Tests (pytest)
 
@@ -70,6 +63,7 @@
 import subprocess
 import sys
 from pathlib import Path
+from typing import Any
 
 # Load gh / git retry wrappers from the sibling module so every push +
 # `gh release create` survives transient github.com hiccups (the retry
@@ -77,13 +71,7 @@
 # from the canonical CPV install via gen_cpv_network_resilience_py().
 sys.path.insert(0, str(Path(__file__).resolve().parent))
 try:
-    # `pyright: ignore[reportAssignmentType]` (on the import line itself):
-    # the typed real import and the ImportError fallback shims below are
-    # conditional variants of the same names; Pyright flags the typed import as
-    # not assignable to the fallback's loose declared type (its mypy counterpart
-    # is the [no-redef, misc] on the shims). Suppress exactly that — the
-    # standard import-fallback idiom. issue #151.
-    from cpv_network_resilience import gh_with_retry, git_with_retry  # pyright: ignore[reportAssignmentType]
+    from cpv_network_resilience import gh_with_retry, git_with_retry
 except ImportError:
     # Fallback: scripts/cpv_network_resilience.py was not shipped with this
     # plugin (older scaffold). Define no-op shims so publish.py still works,
@@ -94,25 +82,44 @@
         "Run `cpv standardize --force-templates` to refresh.",
         file=sys.stderr,
     )
-    # `misc` is needed alongside `no-redef`: under `mypy --strict` the typed
-    # real import (cpv_network_resilience) and these minimal fallback shims are
-    # conditional variants of the same name with NON-IDENTICAL signatures, which
-    # `--strict` reports as [misc] ("All conditional function variants must have
-    # identical signatures"); the combined code suppresses exactly that, the
-    # standard import-fallback idiom (cf. the tomli fallback at
-    # cpv_lint_engine.py with [no-redef,import-not-found]).
-    def gh_with_retry(cmd, **kwargs):  # type: ignore[no-redef, misc]
-        kwargs.pop("max_attempts", None)
-        kwargs.pop("backoff", None)
-        kwargs.setdefault("check", True)
-        kwargs.setdefault("capture_output", False)
-        return subprocess.run(cmd, **kwargs)
-    def git_with_retry(cmd, **kwargs):  # type: ignore[no-redef, misc]
-        kwargs.pop("max_attempts", None)
-        kwargs.pop("backoff", None)
-        kwargs.setdefault("check", True)
-        kwargs.setdefault("capture_output", False)
-        return subprocess.run(cmd, **kwargs)
+    # The fallback shims MUST declare the SAME signature as the real
+    # cpv_network_resilience wrappers — mypy enforces that conditional
+    # function variants (the try/except import fallback) be type-identical
+    # (error code "misc"). Keyword-only args mirror the originals; the
+    # retry-specific kwargs (max_attempts/backoff) are accepted and ignored
+    # since a no-op shim cannot retry.
+    def gh_with_retry(  # type: ignore[no-redef]
+        cmd: list[str],
+        *,
+        cwd: Any = None,
+        env: dict[str, str] | None = None,
+        check: bool = True,
+        capture_output: bool = False,
+        timeout: float | None = None,
+        max_attempts: int = 1,
+        backoff: float = 0.0,
+        print_cmd: bool = False,
+    ) -> subprocess.CompletedProcess[str]:
+        return subprocess.run(
+            cmd, cwd=cwd, env=env, check=check,
+            capture_output=capture_output, timeout=timeout, text=True,
+        )
+    def git_with_retry(  # type: ignore[no-redef]
+        cmd: list[str],
+        *,
+        cwd: Any = None,
+        env: dict[str, str] | None = None,
+        check: bool = True,
+        capture_output: bool = False,
+        timeout: float | None = None,
+        max_attempts: int = 1,
+        backoff: float = 0.0,
+        print_cmd: bool = False,
+    ) -> subprocess.CompletedProcess[str]:
+        return subprocess.run(
+            cmd, cwd=cwd, env=env, check=check,
+            capture_output=capture_output, timeout=timeout, text=True,
+        )
 
 # -- ANSI colors ---------------------------------------------------------------
 
@@ -144,15 +151,8 @@
 ) -> subprocess.CompletedProcess[str]:
     """Run a command, stream output, fail-fast on error."""
     cprint(f"  {BLUE}$ {' '.join(cmd)}{NC}")
-    # A subprocess exceeding `timeout` raises TimeoutExpired; without this it
-    # would die with a raw traceback instead of the styled fail-fast message
-    # every other failure path uses. Catch it and exit 1.
-    try:
-        result = subprocess.run(cmd, cwd=str(cwd) if cwd else None, text=True,
-                                capture_output=capture, timeout=300)
-    except subprocess.TimeoutExpired:
-        cprint(f"  {RED}Command timed out after 300s: {' '.join(cmd)}{NC}")
-        sys.exit(1)
+    result = subprocess.run(cmd, cwd=str(cwd) if cwd else None, text=True,
+                            capture_output=capture, timeout=300)
     if check and result.returncode != 0:
         cprint(f"  {RED}Command failed (exit {result.returncode}){NC}")
         sys.exit(result.returncode)
@@ -349,22 +349,6 @@
         return True, f"marketplace.json (metadata + self-entry) -> {new_ver}"
     return True, f"marketplace.json (metadata only — no self-entry matched) -> {new_ver}"
 
-def _project_block(content: str) -> tuple[int, int] | None:
-    """Char span of the [project] table body, or None if absent.
-
-    The project version lives in the [project] table. A whole-file first-match
-    for `version = "..."` writes the WRONG version when a [tool.X] table with
-    its own top-level `version` (e.g. [tool.commitizen]) precedes [project].
-    When there is no [project] table (poetry keeps it under [tool.poetry]),
-    return None so the caller falls back to the legacy whole-file first-match.
-    """
-    m = re.search(r'^\[project\]\s*$', content, re.MULTILINE)
-    if not m:
-        return None
-    start = m.end()
-    nxt = re.search(r'^\[', content[start:], re.MULTILINE)
-    return start, (start + nxt.start() if nxt else len(content))
-
 def update_pyproject_toml(root: Path, new_ver: str) -> tuple[bool, str]:
     """Write version to pyproject.toml."""
     pp = root / "pyproject.toml"
@@ -372,25 +356,13 @@
         return False, "pyproject.toml not found"
     try:
         content = pp.read_text(encoding="utf-8")
-        block = _project_block(content)
-        if block is not None:
-            lo, hi = block
-            replaced = re.sub(
-                r'^(version\s*=\s*")[^"]*(")',
-                rf'\g<1>{new_ver}\2',
-                content[lo:hi],
-                count=1,
-                flags=re.MULTILINE,
-            )
-            updated = content[:lo] + replaced + content[hi:]
-        else:
-            updated = re.sub(
-                r'^(version\s*=\s*")[^"]*(")',
-                rf'\g<1>{new_ver}\2',
-                content,
-                count=1,
-                flags=re.MULTILINE,
-            )
+        updated = re.sub(
+            r'^(version\s*=\s*")[^"]*(")',
+            rf'\g<1>{new_ver}\2',
+            content,
+            count=1,
+            flags=re.MULTILINE,
+        )
         if updated == content:
             return False, "pyproject.toml: version field not found"
         pp.write_text(updated, encoding="utf-8")
@@ -453,14 +425,10 @@
         except (json.JSONDecodeError, OSError):
             versions["marketplace.json"] = None
 
-    # pyproject.toml — read from the [project] table body when present, else
-    # fall back to the whole-file first-match (poetry-style layouts).
+    # pyproject.toml
     pp = root / "pyproject.toml"
     if pp.is_file():
-        pp_text = pp.read_text(encoding="utf-8")
-        blk = _project_block(pp_text)
-        hay = pp_text[blk[0]:blk[1]] if blk is not None else pp_text
... (diff truncated at 10 hunks / 200 lines — full diff: `diff -u <canonical> scripts/publish.py`) (scripts/publish.py)
  [WARNING] [RC-PIPELINE-DRIFT-001] Plugin pipeline differs from the canonical CPV standard in .github/workflows/ci.yml. This file appears to be at or AHEAD of canon (it carries hardening — SHA-pinned actions, atomic push, actionlint/commitlint gates, per-job timeout-minutes, SBOM/provenance, or a MARKETPLACE_PAT preflight — that the canonical template does not, or the direction is ambiguous). Do NOT run `--force-templates`: it would DOWNGRADE this file. Review the unified diff; if your version is strictly above canon, consider opening an upstream PR to fold your hardening into the canonical template so the gap clears at the source. This WARNING is advisory and non-blocking; it cannot be suppressed via plugin config (TRDD-02e1672b).
Unified diff (canonical → plugin):
--- canonical/.github/workflows/ci.yml
+++ plugin/.github/workflows/ci.yml
@@ -1,13 +1,8 @@
 name: CI
 
-# Required-context contract (cpv-setup-branch-rules wires the branch ruleset
-# to the bare contexts Lint / Validate / Test — TRDD-bbff5bc5):
-#   * "Lint" and "Validate" are produced by jobs named exactly that.
-#   * "Test" is a MATRIX (ubuntu + macOS, serial shards), so the matrix lanes
-#     report "Test matrix (<os>, <shard>)", NOT a bare "Test". The aggregate job named
-#     exactly "Test" (needs: [test]) produces the required bare "Test" context
-#     and succeeds only if the matrix passed. Do NOT rename these without also
-#     updating setup_branch_rules.DEFAULT_PLUGIN_CHECK_CONTEXTS.
+# Job display names below MUST stay exactly Lint / Validate / Test —
+# cpv-setup-branch-rules reads them verbatim when wiring the branch
+# ruleset (TRDD-bbff5bc5).
 
 on:
   push:
@@ -27,21 +22,14 @@
   lint:
     name: Lint
     runs-on: ubuntu-latest
-    # Hard cap so a hung action / network flake doesn't burn the 360-min
-    # default. Mega-Linter on a fresh repo is the slow step (~5-8 min);
-    # 20 min is generous headroom (issue #90).
-    timeout-minutes: 20
     permissions:
       contents: read
       issues: write
       pull-requests: write
     steps:
-      - uses: actions/checkout@df4cb1c069e1874edd31b4311f1884172cec0e10 # v6.0.3
+      - uses: actions/checkout@v4
         with:
           fetch-depth: 0
-          # Don't persist the checkout token in .git/config — zizmor flags
-          # `artipacked` (credential persistence) otherwise (issue #151).
-          persist-credentials: false
 
       # Cheap-fail-first: workflow-syntax errors before mega-linter.
       - name: Lint workflow YAML (actionlint)
@@ -55,7 +43,7 @@
 
       - name: Upload Mega-Linter reports
         if: always()
-        uses: actions/upload-artifact@043fb46d1a93c77aae656e7c1c64a875d1fc6a0a # v7.0.1
+        uses: actions/upload-artifact@v4
         with:
           name: mega-linter-reports
           path: |
@@ -65,72 +53,29 @@
   commitlint:
     name: Commitlint
     runs-on: ubuntu-latest
-    # Single git-history scan — 10 min is ample (issue #90).
-    timeout-minutes: 10
     # PRs only — push events on main don't need conventional-commit
     # enforcement (the commits are already merged).
     if: github.event_name == 'pull_request'
     steps:
-      - uses: actions/checkout@df4cb1c069e1874edd31b4311f1884172cec0e10 # v6.0.3
+      - uses: actions/checkout@v4
         with:
           fetch-depth: 0
-          # zizmor artipacked: don't persist the token in .git/config (issue #151).
-          persist-credentials: false
       - name: Conventional-commits gate
-        # Pinned to the COMMIT sha of v6.2.1, not the annotated-tag-object sha.
-        # `git rev-parse v6.2.1` returns the tag OBJECT (6cf16ef…), which is NOT
-        # a commit — `gh api .../commits/6cf16ef…` 404s and zizmor flags
-        # ref-version-mismatch. Deref to the commit it points at (issue #151).
-        uses: wagoid/commitlint-github-action@b948419dd99f3fd78a6548d48f94e3df7f6bf3ed # v6.2.1
-
-  zizmor:
-    # GitHub-Actions-specific static analysis (issue #151). Mega-Linter's
-    # Checkov/Trivy do NOT fully cover GHA workflows, so keep a dedicated
-    # zizmor pass. advanced-security (the action default) uploads SARIF to
-    # code-scanning, which needs security-events: write; everything else is
-    # least-privilege read.
-    name: Workflow Security
-    runs-on: ubuntu-latest
-    timeout-minutes: 10
-    permissions:
-      contents: read
-      security-events: write
-    steps:
-      - uses: actions/checkout@df4cb1c069e1874edd31b4311f1884172cec0e10 # v6.0.3
-        with:
-          # zizmor artipacked: don't persist the token in .git/config (issue #151).
-          persist-credentials: false
-      - name: Run zizmor
-        uses: zizmorcore/zizmor-action@192e21d79ab29983730a13d1382995c2307fbcaa # v0.5.7
+        uses: wagoid/commitlint-github-action@6cf16efdf4da5277c791d335142c03a0bdf1766e # v6.2.1
 
   validate:
     name: Validate
     runs-on: ubuntu-latest
-    # Cold-install ceiling (issues #90 + #114). `uvx --from git+…` clones and
-    # builds CPV from source on a COLD runner — empirically 12-20 min. The UV
-    # cache below makes every run after the first fast (seconds), but the
-    # FIRST cold build per cache key must fit under this cap. 30 min is the
-    # documented cold ceiling with headroom; do NOT lower it below 25.
-    timeout-minutes: 30
     steps:
       # Plain checkout — scaffolded plugins ship NO submodules; asking the
       # checkout action to recurse occasionally flakes with "could not read
       # Username" auth errors against non-existent submodule URLs, taking
       # the Validate job down with a misleading 'process git failed exit
       # code 128'. Drop the recurse to remove the moot enumeration step.
-      - uses: actions/checkout@df4cb1c069e1874edd31b4311f1884172cec0e10 # v6.0.3
-        with:
-          # zizmor artipacked: don't persist the token in .git/config (issue #151).
-          persist-credentials: false
+      - uses: actions/checkout@v4
 
       - name: Install uv
-        # enable-cache: true keys an actions/cache on UV_CACHE_DIR so the
-        # cold `uvx --from git+…` build of CPV (12-20 min, issue #114) is
-        # paid ONCE per lockfile/runner; every later run restores the warm
-        # uv cache and resolves in seconds.
-        uses: astral-sh/setup-uv@fac544c07dec837d0ccb6301d7b5580bf5edae39 # v8.2.0
-        with:
-          enable-cache: true
+        uses: astral-sh/setup-uv@e4db8464a088ece1b920f60402e813ea4de65b8f # v4
 
       - name: Set up Python
         run: uv python install 3.12
@@ -143,11 +88,11 @@
       # change to the validator's own source busts the cache automatically;
       # the restore-keys fallback still hits a same-OS warm cache on the
       # first run after a CPV bump so we don't pay the full cold-scan cost.
-      # actions/cache@v5.0.5 is the latest SHA at scaffold time —
-      # pinact-compatible (the `# v5.0.5` comment is kept in sync on `uv
+      # actions/cache@v4.3.0 is the latest v4.x SHA at scaffold time —
+      # pinact-compatible (the `# v4.3.0` comment is kept in sync on `uv
       # lock`). gh-actions.md §"Pin third-party actions to a full commit SHA".
       - name: Restore CPV scan-cache
-        uses: actions/cache@27d5ce7f107fe9357f9df03efb73ab90386fccae # v5.0.5
+        uses: actions/cache@0057852bfaa89a56745cba8c7296529d2fc39830 # v4.3.0
         with:
           path: ~/.cache/cpv
           key: cpv-scan-cache-${{ runner.os }}-${{ hashFiles('**/.cpv-self-hashes.json') }}
@@ -159,24 +104,9 @@
         # vendor scripts/validate_plugin.py. Matches publish.py's local gate
         # so CI and local gate agree. Issue #11: do NOT call local
         # scripts/validate_plugin.py — it does not exist in scaffolded plugins.
-        # Root-cause #2: CPV is PINNED to @v2.151.0 so the cold
-        # uvx-from-git build is cached per tag and a stricter future CPV
-        # release cannot break this gate with no plugin change.
-        env:
-          # Root-cause #4: on a fresh-checkout runner the local self-hash
-          # manifest already matches the code, so CPV's GitHub-anchored
-          # integrity fetch (a live urlopen to raw.githubusercontent.com) adds
-          # no security but real latency/hang risk. Skip it.
-          # Issue #140: this step deliberately does NOT pass the repo owner into
-          # CPV's private-usernames allowlist. That allowlist is the set of names
-          # to treat as PRIVATE, so seeding it with the PUBLIC owner makes CPV
-          # flag every github.com/<owner>/ URL + the owner no-reply email as a
-          # CRITICAL private-path leak, red-lighting --strict CI. In CI there is
-          # no developer local-username to protect; the public owner is public.
-          PLUGIN_SKIP_GITHUB_INTEGRITY: "1"
         run: |
           set +e
-          uvx --from git+https://github.com/Emasoft/claude-plugins-validation@v2.151.0 \
+          uvx --from git+https://github.com/Emasoft/claude-plugins-validation \
               --with pyyaml \
               cpv-remote-validate plugin . --strict
           exit_code=$?
@@ -193,42 +123,21 @@
           fi
 
   test:
-    # NOTE: this is the test MATRIX. Its display name is "Test matrix" so the
-    # lanes report "Test matrix (ubuntu-latest, 1)" / "Test matrix (macos-latest, 2)"
-    # — NOT a bare "Test". The bare "Test" required context is produced by the
-    # `test-gate` aggregate job below (root-cause #3). The job ID stays `test`.
-    name: Test matrix
-    # Two matrix dimensions:
-    #   * os: [ubuntu-latest, macos-latest] — macOS added v2.86.0 (issue #22),
-    #     catches darwin-specific regressions ubuntu-only runs miss (pathlib
-    #     casing, mtime resolution, BSD `ps` vs procps-ng output).
-    #   * group: [1, 2] — duration-balanced SERIAL test shards via pytest-split
-    #     (TRDD-K7P2XR4Q). Each shard runs pytest WITHOUT -n (serial), so an
-    #     order-dependent serial-pollution bug still surfaces within a shard;
-    #     count-based split (no committed .test_durations needed — pytest-split
-    #     degrades gracefully, fine for a small downstream suite). N=2 keeps the
-    #     per-shard setup overhead modest on small suites.
-    # fail-fast: false so every (os, shard) leg reports its own failure.
+    name: Test
+    # macOS matrix added v2.86.0 (issue #22) — catches darwin-specific
+    # regressions that ubuntu-only runs miss (pathlib casing, mtime
+    # resolution, BSD `ps` vs procps-ng output). fail-fast: false so
+    # each OS reports its own failure.
     strategy:
       fail-fast: false
       matrix:
         os: [ubuntu-latest, macos-latest]
-        group: [1, 2]
     runs-on: ${{ matrix.os }}
... (diff truncated at 10 hunks / 200 lines — full diff: `diff -u <canonical> .github/workflows/ci.yml`) (.github/workflows/ci.yml)
  [WARNING] [RC-PIPELINE-DRIFT-001] Plugin pipeline differs from the canonical CPV standard in .github/workflows/release.yml. This file appears to be at or AHEAD of canon (it carries hardening — SHA-pinned actions, atomic push, actionlint/commitlint gates, per-job timeout-minutes, SBOM/provenance, or a MARKETPLACE_PAT preflight — that the canonical template does not, or the direction is ambiguous). Do NOT run `--force-templates`: it would DOWNGRADE this file. Review the unified diff; if your version is strictly above canon, consider opening an upstream PR to fold your hardening into the canonical template so the gap clears at the source. This WARNING is advisory and non-blocking; it cannot be suppressed via plugin config (TRDD-02e1672b).
Unified diff (canonical → plugin):
--- canonical/.github/workflows/release.yml
+++ plugin/.github/workflows/release.yml
@@ -5,38 +5,18 @@
     tags:
       - 'v*.*.*'
 
-# Least-privilege baseline. The release job widens to the writes it needs
-# (contents: write to create the release + upload assets; id-token +
-# attestations: write for build-provenance attestation — issue #121).
-permissions:
-  contents: read
-
 jobs:
   release:
     runs-on: ubuntu-latest
-    # Cold-install ceiling (issues #90 + #114). `uvx --from git+…` clones and
-    # builds CPV from source on a COLD runner — 12-20 min. The UV cache below
-    # makes every run after the first fast; the FIRST cold build must fit
-    # under this cap. 30 min is the documented cold ceiling; do NOT lower it
-    # below 25.
-    timeout-minutes: 30
     permissions:
-      contents: write       # create the release + upload assets
-      id-token: write       # OIDC token for build-provenance attestation (#121)
-      attestations: write   # write the provenance attestation (#121)
+      contents: write
     steps:
-      - uses: actions/checkout@df4cb1c069e1874edd31b4311f1884172cec0e10 # v6.0.3
+      - uses: actions/checkout@v4
         with:
           fetch-depth: 0
-          persist-credentials: false
 
       - name: Install uv
-        # enable-cache: true keys an actions/cache on UV_CACHE_DIR so the
-        # cold `uvx --from git+…` build of CPV (12-20 min, issue #114) is
-        # paid ONCE per lockfile/runner; later runs restore the warm cache.
-        uses: astral-sh/setup-uv@fac544c07dec837d0ccb6301d7b5580bf5edae39 # v8.2.0
-        with:
-          enable-cache: true
+        uses: astral-sh/setup-uv@e4db8464a088ece1b920f60402e813ea4de65b8f # v4
 
       - name: Set up Python
         run: uv python install 3.12
@@ -50,26 +30,9 @@
         # CI validate job. --strict blocks on CRITICAL/MAJOR/MINOR/NIT (exit
         # codes 1-4); WARNING (exit 5+) is advisory only.
         # Issue #11: removed local scripts/validate_plugin.py invocation.
-        # Root-cause #2: CPV is PINNED to @v2.151.0 (same ref the
-        # CI validate job and publish.py use) so the cold uvx-from-git build is
-        # cached per tag and a stricter future CPV release cannot break the
-        # release gate with no plugin change. Root-cause #5: this re-runs the
-        # gate publish.py already passed locally — pinning all three callsites
-        # to the SAME ref keeps that consistent; the gate itself stays intact
-        # (no security check is weakened).
-        env:
-          # Root-cause #4: skip the GitHub-anchored integrity fetch on a
-          # fresh-checkout runner (the local manifest already matches the code).
-          # Issue #140: this step deliberately does NOT pass the repo owner into
-          # CPV's private-usernames allowlist — that allowlist is the set of
-          # names to treat as PRIVATE, so seeding it with the PUBLIC owner makes
-          # CPV flag every github.com/<owner>/ URL + the owner no-reply email as
-          # a CRITICAL private-path leak, red-lighting --strict CI. In CI there
-          # is no developer local-username to protect; the public owner is public.
-          PLUGIN_SKIP_GITHUB_INTEGRITY: "1"
         run: |
           set +e
-          uvx --from git+https://github.com/Emasoft/claude-plugins-validation@v2.151.0               --with pyyaml               cpv-remote-validate plugin . --strict               > validation-report.txt 2>&1
+          uvx --from git+https://github.com/Emasoft/claude-plugins-validation               --with pyyaml               cpv-remote-validate plugin . --strict               > validation-report.txt 2>&1
           exit_code=$?
           set -e
           cat validation-report.txt
@@ -89,20 +52,6 @@
 
       - name: Type check
         run: uv run mypy scripts/ --ignore-missing-imports
-
-      - name: Generate SBOM (SPDX)
-        # SLSA supply-chain control (issue #121): produce an SPDX SBOM of the
-        # repository contents so the published artifact carries a software
-        # bill of materials. Attached to the release below.
-        uses: anchore/sbom-action@e22c389904149dbc22b58101806040fa8d37a610 # v0.24.0
-        with:
-          path: .
-          format: spdx-json
-          output-file: sbom.spdx.json
-          # The action can attach the SBOM to the release itself; we also
-          # upload it as an asset explicitly below for determinism.
-          upload-release-assets: false
-          upload-artifact: false
 
       - name: Generate changelog
         id: changelog
@@ -149,28 +98,13 @@
           fi
           echo "changelog_file=changelog.txt" >> "$GITHUB_OUTPUT"
 
-      - name: Compute per-asset SHA256SUMS
-        # SLSA supply-chain control (issue #121): checksum every release
-        # asset so consumers can verify integrity. SHA256SUMS is itself
-        # uploaded as an asset alongside the files it covers.
-        run: |
-          set -e
-          : > SHA256SUMS
-          for f in validation-report.txt sbom.spdx.json; do
-            if [ -f "$f" ]; then
-              sha256sum "$f" >> SHA256SUMS
-            fi
-          done
-          echo "SHA256SUMS:"
-          cat SHA256SUMS
-
       - name: Create or update GitHub Release (idempotent)
         # Idempotent shell flow — replaces the `softprops/action-gh-release`
         # action which 422s when publish.py's Gate-13 already created the
         # release locally. Pattern: `gh release view` to detect existence,
         # then `gh release edit` (with --notes-file fallback to existing body)
         # OR `gh release create` (when not pre-existing). Both branches
-        # upload the validation-report, the SBOM, and SHA256SUMS (issue #121).
+        # upload the validation-report artifact.
         env:
           GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}
           TAG: ${{ github.ref_name }}
@@ -179,19 +113,8 @@
           if gh release view "$TAG" >/dev/null 2>&1; then
             echo "Release $TAG already exists — editing in place"
             gh release edit "$TAG"               --notes-file changelog.txt               --verify-tag
-            gh release upload "$TAG" validation-report.txt sbom.spdx.json SHA256SUMS --clobber
+            gh release upload "$TAG" validation-report.txt --clobber
           else
             echo "Release $TAG does not exist yet — creating"
-            gh release create "$TAG" validation-report.txt sbom.spdx.json SHA256SUMS               --title "$TAG"               --notes-file changelog.txt               --verify-tag
+            gh release create "$TAG" validation-report.txt               --title "$TAG"               --notes-file changelog.txt               --verify-tag
           fi
-
-      - name: Attest build provenance
-        # SLSA build-provenance attestation (issue #121) over the release
-        # assets. Needs id-token: write + attestations: write (declared on
-        # the job). The attestation is recorded in the repo's attestations
-        # store and verifiable with `gh attestation verify`.
-        uses: actions/attest-build-provenance@a2bbfa25375fe432b6a289bc6b6cd05ecd0c4c32 # v4.1.0
-        with:
-          subject-path: |
-            validation-report.txt
-            sbom.spdx.json (.github/workflows/release.yml)
  [WARNING] [RC-PIPELINE-DRIFT-001] Plugin pipeline differs from the canonical CPV standard in .github/workflows/notify-marketplace.yml. Run `/cpv-upgrade-plugin` (or `uvx cpv-remote-validate standardize <plugin> --fix --force-templates`) to migrate to the latest standard. Canon now bundles: idempotent publish.py with atomic push; SHA-pinned actions, per-job timeout-minutes, and env-sanitized run blocks across ci.yml, release.yml, and notify-marketplace.yml; actionlint + commitlint gates and a macOS test matrix in ci.yml; and an SBOM, a build-provenance attestation, and per-asset SHA256SUMS in release.yml. CAUTION: if you have deliberately customized this shared-canon file, `--force-templates` will OVERWRITE (and therefore REGRESS) your changes — to keep an intentional customization and silence this nudge, declare the file in `cpv.pipeline.intentional_divergence` in your plugin.json (the upgrade flow then skips force-overwriting it).
Unified diff (canonical → plugin):
--- canonical/.github/workflows/notify-marketplace.yml
+++ plugin/.github/workflows/notify-marketplace.yml
@@ -21,45 +21,16 @@
   MARKETPLACE_OWNER: 'Emasoft'
   MARKETPLACE_REPO: 'my-plugins-marketplace'
 
-# Least-privilege: the cross-repo dispatch uses the MARKETPLACE_PAT secret,
-# not the workflow GITHUB_TOKEN, so this workflow needs no write scopes
-# (gh-actions.md §"least privilege").
-permissions:
-  contents: read
-
 jobs:
   notify:
     runs-on: ubuntu-latest
-    # Single API dispatch — 5 min is generous (issue #90). If we exceed it,
-    # the marketplace repo's API is very wrong.
-    timeout-minutes: 5
-    # Root-cause #9: NO-OP when MARKETPLACE_PAT is not configured. Expose the
-    # secret's presence as a boolean (`secrets` is available in a job-level
-    # env: mapping); the dispatch/summary steps are then gated on it via
-    # `if: env.HAS_MARKETPLACE_PAT == 'true'`. Without the secret the job runs,
-    # prints a notice, and SUCCEEDS (green) — instead of erroring with a gh
-    # 404/auth failure and showing a red associated workflow on the release.
-    env:
-      HAS_MARKETPLACE_PAT: ${{ secrets.MARKETPLACE_PAT != '' }}
     steps:
-      - name: Check marketplace secret
-        # Always runs. When the PAT is missing, emit a friendly notice and let
-        # the gated steps below skip — the job still ends green. When present,
-        # this is a no-op log line.
-        run: |
-          if [ "$HAS_MARKETPLACE_PAT" = "true" ]; then
-            echo "MARKETPLACE_PAT is configured — proceeding with marketplace notification."
-          else
-            echo "::notice::MARKETPLACE_PAT secret is not set — skipping marketplace notification (no-op)."
-          fi
-
       # Sanitization: every `${{ github.* }}` value crossing into a shell `run:`
       # block is first bound to an `env:` mapping; the run-script sees `$VAR`
       # rather than raw expression interpolation. Prevents shell-injection if
       # upstream metadata is ever crafted hostile (gh-actions.md L66-77).
       - name: Get plugin info
         id: plugin
-        if: env.HAS_MARKETPLACE_PAT == 'true'
         env:
           REPO_NAME: ${{ github.event.repository.name }}
           REF_SHA: ${{ github.sha }}
@@ -68,12 +39,6 @@
           printf 'ref=%s\n'  "$REF_SHA"   >> "$GITHUB_OUTPUT"
 
       - name: Trigger marketplace update
-        if: env.HAS_MARKETPLACE_PAT == 'true'
-        # Defensive "second-latest" pin: v4.0.0, NOT the bleeding-edge v4.0.1.
-        # v4.0.1's SHA was the user-visible symptom of the 2026-05-26 GitHub
-        # Actions codeload auth outage; CPV stays one tag behind on the
-        # dispatch action as a hedge. See
-        # tests/test_canon_repository_dispatch_sha_pin.py for the full record.
         uses: peter-evans/repository-dispatch@5fc4efd1a4797ddb68ffd0714a238564e4cc0e6f # v4.0.0
         with:
           token: ${{ secrets.MARKETPLACE_PAT }}
@@ -88,7 +53,6 @@
             }
 
       - name: Summary
-        if: env.HAS_MARKETPLACE_PAT == 'true'
         env:
           PLUGIN_NAME: ${{ steps.plugin.outputs.name }}
           PLUGIN_REF: ${{ steps.plugin.outputs.ref }} (.github/workflows/notify-marketplace.yml)
  [WARNING] [RC-PIPELINE-DRIFT-001] Plugin pipeline differs from the canonical CPV standard in cliff.toml. Run `/cpv-upgrade-plugin` (or `uvx cpv-remote-validate standardize <plugin> --fix --force-templates`) to migrate to the latest standard. Canon now bundles: idempotent publish.py with atomic push; SHA-pinned actions, per-job timeout-minutes, and env-sanitized run blocks across ci.yml, release.yml, and notify-marketplace.yml; actionlint + commitlint gates and a macOS test matrix in ci.yml; and an SBOM, a build-provenance attestation, and per-asset SHA256SUMS in release.yml. CAUTION: if you have deliberately customized this shared-canon file, `--force-templates` will OVERWRITE (and therefore REGRESS) your changes — to keep an intentional customization and silence this nudge, declare the file in `cpv.pipeline.intentional_divergence` in your plugin.json (the upgrade flow then skips force-overwriting it).
Unified diff (canonical → plugin):
--- canonical/cliff.toml
+++ plugin/cliff.toml
@@ -17,7 +17,7 @@
 {% for group, commits in commits | group_by(attribute="group") %}
     ### {{ group | upper_first }}
     {% for commit in commits %}
-        - {% if commit.scope %}**{{ commit.scope }}:** {% endif %}{{ commit.message | upper_first }}{% if commit.id %} ({{ commit.id | truncate(length=7, end="") }}){% endif %}\
+        - {{ commit.message | upper_first }}\
     {% endfor %}
 {% endfor %}
 """
@@ -45,7 +45,6 @@
   { message = "^style", group = "Styling" },
   { message = "^test", group = "Testing" },
   { message = "^chore\\(release\\)", skip = true },
-  { message = "^release", skip = true },
   { message = "^chore\\(deps\\)", skip = true },
   { message = "^chore\\(pr\\)", skip = true },
   { message = "^chore\\(pull\\)", skip = true }, (cliff.toml)
  [WARNING] [RC-PIPELINE-DRIFT-001] Plugin pipeline differs from the canonical CPV standard in .mega-linter.yml. Run `/cpv-upgrade-plugin` (or `uvx cpv-remote-validate standardize <plugin> --fix --force-templates`) to migrate to the latest standard. Canon now bundles: idempotent publish.py with atomic push; SHA-pinned actions, per-job timeout-minutes, and env-sanitized run blocks across ci.yml, release.yml, and notify-marketplace.yml; actionlint + commitlint gates and a macOS test matrix in ci.yml; and an SBOM, a build-provenance attestation, and per-asset SHA256SUMS in release.yml. CAUTION: if you have deliberately customized this shared-canon file, `--force-templates` will OVERWRITE (and therefore REGRESS) your changes — to keep an intentional customization and silence this nudge, declare the file in `cpv.pipeline.intentional_divergence` in your plugin.json (the upgrade flow then skips force-overwriting it).
Unified diff (canonical → plugin):
--- canonical/.mega-linter.yml
+++ plugin/.mega-linter.yml
@@ -18,13 +18,8 @@
   - SPELL_CSPELL
   - COPYPASTE_JSCPD
   - REPOSITORY_CHECKOV
+  - REPOSITORY_GITLEAKS
   - REPOSITORY_TRIVY
-
-# Issue #138: REPOSITORY_GITLEAKS is intentionally NOT enabled. MegaLinter runs
-# gitleaks in repository mode (full git HISTORY), so a security-teaching plugin
-# with example secrets in docs — even in deleted/renamed/old commits — fails the
-# Lint job on FPs that are unfixable in the working tree. Secrets are already
-# covered by publish.py's TruffleHog gate (with a public-info allowlist).
 
 # Exclude paths — single-quoted YAML scalar so regex \. is read literally
 # (double-quoted YAML treats \. as an invalid escape and yamllint rejects it). (.mega-linter.yml)
  [WARNING] [RC-PIPELINE-DRIFT-001] Plugin pipeline differs from the canonical CPV standard in .markdownlint.json. Run `/cpv-upgrade-plugin` (or `uvx cpv-remote-validate standardize <plugin> --fix --force-templates`) to migrate to the latest standard. Canon now bundles: idempotent publish.py with atomic push; SHA-pinned actions, per-job timeout-minutes, and env-sanitized run blocks across ci.yml, release.yml, and notify-marketplace.yml; actionlint + commitlint gates and a macOS test matrix in ci.yml; and an SBOM, a build-provenance attestation, and per-asset SHA256SUMS in release.yml. CAUTION: if you have deliberately customized this shared-canon file, `--force-templates` will OVERWRITE (and therefore REGRESS) your changes — to keep an intentional customization and silence this nudge, declare the file in `cpv.pipeline.intentional_divergence` in your plugin.json (the upgrade flow then skips force-overwriting it).
Unified diff (canonical → plugin):
--- canonical/.markdownlint.json
+++ plugin/.markdownlint.json
@@ -3,7 +3,7 @@
   "MD007": false,
   "MD013": false,
   "MD022": false,
-  "MD024": false,
+  "MD024": { "siblings_only": true },
   "MD025": { "front_matter_title": "" },
   "MD026": false,
   "MD029": false, (.markdownlint.json)

------------------------------------------------------------
! NIT issues found - blocked by --strict
SUMMARY: CRITICAL=0 MAJOR=0 MINOR=0 NIT=31 WARNING=76


============================================================
 SECURITY GATE A — EXECUTABLE THREAT CODE MUST BE DEVITALIZED
============================================================
 This plugin SHIPS code whose SHAPE can execute a threat
 (detection signatures, attack-test patterns, command/shell
 execution, reverse shells, eval/exec of a payload, obfuscated
 or runtime-decoded code, curl-pipe-to-shell installs).
 The security scan therefore reports it as INVALID.

 You CANNOT pass this gate by muting a rule, adding an
 allow-list entry, or relaxing --strict. The ONLY honest fix
 is to make each threat COMPLETELY AND IRREVERSIBLY INERT:

   * It becomes a scan / comparison-only pattern that CANNOT
     execute even if an attacker reassembled it, because an
     EXECUTION-CRITICAL PIECE has been REMOVED ENTIRELY from
     the plugin.
   * NOT encrypted, NOT compiled to a binary, NOT regenerated
     or emitted programmatically at runtime, NOT hidden /
     concealed / obfuscated. The missing piece is ABSENT, not
     hidden. Truly non-reversible.
   * Load-bearing code (a real installer, a genuine
     code-execution feature) is FLAGGED for your decision, not
     silently broken.

 TO DO THIS, dispatch the plugin-devitalizer AGENT (it is an
 AGENT, not a slash command):

   In Claude Code, dispatch:
     Agent(subagent_type: "plugin-devitalizer",
           prompt: "Devitalize the execution-class findings in
                    <path-to-report.md> — make each threat irreversibly
                    inert; flag load-bearing code, never break
                    it; re-scan to prove inert.")

   Or pick it from the menu:  /cpv-main-menu  ->  Fix  ->
     Devitalize security threats

 This warning is informational. It does not change the scan's
 pass/fail result — the verdict above is already INVALID until
 every execution-class finding is devitalized or flagged.
============================================================

============================================================
 SECURITY GATE B — LEAKS & MISSING SAFEGUARDS MUST BE FIXED
============================================================
 The security scan found data this plugin should not expose,
 and/or safeguards it is missing. This blocks validity whether
 the exposure was ACCIDENTAL or INTENTIONAL — a committed
 secret is a leak the moment it ships, and a missing safeguard
 is a vulnerability whether or not it was meant to be there.

 You CANNOT pass this gate by muting a rule or relaxing
 --strict. The exposed data must be REMOVED (not hidden,
 not encoded, not committed-then-ignored), and each missing
 safeguard must be IMPLEMENTED.

 LEAKED SECRETS / SENSITIVE DATA:
   * Every secret, token, key, webhook, or private path is
     REDACTED from code, docs, and config.
   * If a secret is genuinely needed at runtime, it is replaced
     with code that READS IT AT RUNTIME from the environment:
     an environment variable, an exported shell var, a GitHub
     repo / Actions variable, or an OS keychain entry — never
     a literal in the source.
   * If a secret was ALREADY COMMITTED and is live, redacting
     the file is NOT enough: ROTATE the credential and PURGE it
     from git history. It is already in the history.

 MISSING SAFEGUARDS / EXPOSED VULNERABILITIES:
   * Correct parameters when launching tools, deploying
     services, and reading untrusted input (TLS verification
     on, SSRF guards, host-pinning against rebinding,
     sandbox not disabled).
   * Input sanitization on everything processed at runtime.
   * SAFE parsing of config files (yaml -> safe_load, and the
     safe loaders for toml / json / cfg / ini / .plist).
   * Safe loading of files to process (no untrusted pickle /
     XML external entities / arbitrary deserialization).
   * Prompt-injection prevention for skills and agents, via a
     by-code-only preventive scan that runs BEFORE any agent
     reads untrusted content.
   Anything that cannot be safely fixed is FLAGGED for your
   decision, never broken.

 TO DO THIS, dispatch the plugin-leaks-preventer AGENT (it is
 an AGENT, not a slash command):

   In Claude Code, dispatch:
     Agent(subagent_type: "plugin-leaks-preventer",
           prompt: "Redact every secret and implement the
                    missing safeguards reported in <path-to-report.md>;
                    runtime-read genuinely-needed secrets; flag
                    what cannot be safely fixed; re-scan clean.")

   Or pick it from the menu:  /cpv-main-menu  ->  Fix  ->
     Prevent leaks & harden

 This warning is informational. It does not change the scan's
 pass/fail result — the verdict above is already INVALID until
 every leak is removed and every safeguard implemented.
============================================================
