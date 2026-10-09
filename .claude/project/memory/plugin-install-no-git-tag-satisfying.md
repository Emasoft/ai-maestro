---
name: plugin-install-no-git-tag-satisfying
description: "a plugin install fails with 'has no git tag satisfying >=X <Y' even though the tags exist / role-plugins refuse to install / ChangeTitle G16 warns / agents end up with no ROLE / why does a version-constrained plugin dependency fail to resolve"
ocd: 2026-07-13
lmd: 2026-10-09
metadata:
  node_type: memory
  type: project
  tier: component
  topic: plugins-and-marketplaces
publish-globally: false
---

^plugin-dep-tags-need-the-name-prefix [desc: "A version-constrained plugin dependency resolves ONLY against git tags named {plugin-name}--v{version}; a plain v or bare tag is invisible to the resolver and yields has no git tag satisfying", keywords: has_no_git_tag_satisfying no-matching-tag plugin_dependency_version_constraint role_plugin_will_not_install version_constrained_plugin_dependency_fails_to_resolve tags_exist_but_install_says_no_git_tag_satisfying_range resolver_only_reads_tags_named_pluginname_dash_dash_vversion v_version_or_bare_version_tag_is_ignored_by_the_resolver claude_code_filters_dependency_tags_by_name_prefix no-matching-tag_surfaced_as_has_no_git_tag_satisfying plugin_dependencies_feature_since_cc_2.1.110 repo_full_of_tags_yet_dependency_not_found, ocd: 2026-07-13, lmd: 2026-10-09]
**A version-constrained plugin dependency resolves ONLY against git tags named
`{plugin-name}--v{version}`** — not `v{version}`, not bare `{version}`. Claude Code lists
the dependency's tags, **filters by the `{plugin-name}--v` prefix**, and takes the
highest one satisfying the range; if the filter matches nothing it reports
`no-matching-tag`, surfaced to the user as **`has no git tag satisfying <range>`** even
though the repo is full of tags. Spec:
<https://code.claude.com/docs/en/plugin-dependencies.md> (feature since CC 2.1.110).


^ATOM-SWRQ-27V5 [desc: "Create the {plugin-name}--v{version} tag with claude plugin tag --push on the plugin's own repo; keep the plain v tag too; never drop the version pin to dodge the error", keywords: how_do_i_create_the_plugin_dependency_tag claude_plugin_tag_--push_validates_plugin_json_vs_marketplace_version which_repo_must_carry_the_tag_in_hub_and_spoke_marketplace does_the_marketplace_repo_need_the_tag keep_the_ordinary_v_version_tag_for_github_releases dropping_the_version_pin_looks_like_a_fix_but_is_not unversioned_plugin_dependency_always_installs plugin_that_pins_nothing_still_fails_no_git_tag_satisfying constraints_of_all_installed_dependents_are_intersected one_correctly_named_tag_satisfies_the_whole_union claude_plugin_tag_refuses_on_a_dirty_tree tag_name_pluginname_dash_dash_vversion_fix, ocd: 2026-10-09, lmd: 2026-10-09]

- The correctly-named tag is created by **`claude plugin tag --push`** (validates that
  `plugin.json` and the marketplace entry agree on the version; refuses on a dirty tree).
- In a **hub-and-spoke** marketplace (plugins in their own repos, `url` source — our
  layout) the tag must live on the **plugin's OWN repo**. It does NOT need to be on the
  marketplace repo. *(Both were tested.)*
- Keep the ordinary `v{version}` tag too — GitHub Releases and the marketplace notify
  chain use it. The two coexist; only `{name}--v{version}` is read by the resolver.
- An **unversioned** dependency (`{"name":"dep"}`) needs no tag at all and always
  installs — which is why dropping a version pin *looks* like a fix. It is not one: it
  throws away the breaking-change protection the pin exists for.
- Constraints from **all installed dependents are intersected**, so a plugin that pins
  nothing still fails while any other installed plugin pins the same dependency — and
  one correctly-named tag on the dependency satisfies the whole union at once.

^plugin-dep-fleet-impact-role-plugins [desc:"why_a_missing_tag_name_stopped_every_agent_from_getting_a_role", keywords:"no_agent_can_get_a_role CreateAgent_fails_role_plugin ChangeTitle_G16_failed_to_install R9.13_rejects_agent_with_zero_role_plugins fleet_cannot_stand_up", ocd: 2026-07-13, lmd: 2026-07-30]
All 8 ai-maestro role-plugins pin `^2.x` on `ai-maestro-plugin`, whose releases were
tagged `v2.8.0` rather than `ai-maestro-plugin--v2.8.0` — so **every role-plugin install
failed**. `ChangeTitle` (Gates 15-16) and `CreateAgent` install the role-plugin, and R9.13
hard-rejects an agent with zero role-plugins, so this one missing tag name is what stopped
the MANAGER/MAINTAINER fleet from standing up. The server had been logging
`G16: WARN — Failed to install …` since at least 2026-07-11.

Fix: backfill `ai-maestro-plugin--v2.8.0` on the core repo (2.8.0 satisfies every declared
range, and the resolver takes the highest satisfying tag, so ONE tag unblocks all 8), then
add `claude plugin tag --push` to each plugin's `publish.py`. Tracked as TRDD-JT3U4ZVM;
filed as Emasoft/ai-maestro-plugin#24 (cross-project rule: never edit another project's
tree — file an issue or a PR).

## Notes and lessons learned

[^1]: [id:ATOM-GIT-TAG-PREFIX-NOT-VENDOR-BUG, status:valid, keywords:"no_git_tag_satisfying_range false_upstream_bug_conclusion complete_matrix_wrong_axes tag_name_prefix_plugin-name--v read_vendor_spec_before_blaming_vendor", ocd:2026-07-13, lmd:2026-07-13] This page first said **"Claude Code 2.1.207 cannot
  resolve ANY versioned plugin dependency — it is an upstream bug"**, and I filed 8 issues
  prescribing "drop the version pin". Both were WRONG, and I retracted them. The WHY is
  worth more than the fact: I ran what *looked* like an exhaustive elimination — varying
  the tag prefix (`v` vs bare), the marketplace source type (`url` vs `github`), the tag
  kind (lightweight vs annotated+released), the transport (`https` vs `file://`) and the
  range operator (exact/`>=`/`^`/`~`) — and since every cell failed, I concluded the
  feature was broken. **A complete-looking matrix over the wrong axes reads exactly like
  proof.** The one axis I never varied was the one the docs specify: the tag's NAME PREFIX
  (`{plugin-name}--v`). Lesson: when a vendor tool says a resource does not exist and you
  can see it does, **read the vendor's spec for that feature BEFORE concluding the vendor
  is broken** — especially when the feature is recent (this one landed in CC 2.1.110) and
  our packaging predates it. The USER caught it with one instruction: "read the specs".

[^2]: [id:ATOM-CROSS-REPO-ISSUES-BEFORE-VERIFY, status:valid, keywords:"filed_public_issues_before_verifying cross_repo_issue_higher_bar_than_local_commit wrong_prescription_could_mislead_other_claudes verify_authoritative_source_first retraction_costs_more_than_delay", ocd:2026-07-13, lmd:2026-07-13] Second-order lesson, from the same episode: I filed
  8 public issues on other repos *before* checking the spec, and their Claudes could have
  acted on a wrong prescription. Cross-repo issues are an outward-facing, hard-to-recall
  action — the bar for "am I sure?" is higher than for a local commit. Verify against the
  authoritative source first; a retraction costs more than the delay would have.
