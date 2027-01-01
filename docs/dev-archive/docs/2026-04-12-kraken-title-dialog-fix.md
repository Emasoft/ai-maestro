# Kraken Fix: Next.js 71007 on TitleAssignmentDialog

**Date:** 2026-04-12
**Branch:** `feature/team-governance`
**Issue:** Next.js TypeScript plugin diagnostic 71007 at
`components/governance/TitleAssignmentDialog.tsx` lines 101 (`onClose`)
and 106 (`onTitleChanged`):

```
Props must be serializable for components in the "use client" entry file,
"onClose" is invalid.
Props must be serializable for components in the "use client" entry file,
"onTitleChanged" is invalid.
```

Only `onClose` and `onTitleChanged` were reported; `onRestartNeeded` (line
107) was not, because it is declared optional (`?: () => void`), which
produces a union type whose declaration node is not a
`FunctionTypeNode`.

---

## 1. Investigation

### 1.1 Import chain

```
app/page.tsx                       (has 'use client')
  -> components/AgentProfilePanel  (has 'use client')
     -> components/AgentProfile.tsx (has 'use client')
        -> components/governance/TitleAssignmentDialog.tsx (has 'use client')

components/zoom/AgentProfileTab.tsx (has 'use client')
  -> components/governance/TitleAssignmentDialog.tsx
```

Verified call sites with `grep -rn "TitleAssignmentDialog"
app/ components/ --include="*.tsx"`. Only two files import it:
`components/AgentProfile.tsx:27` and
`components/zoom/AgentProfileTab.tsx:24`. Both are client components.
Both are reachable only from `app/page.tsx`, which is itself a client
component. **No Server Component ever imports this dialog.**

### 1.2 Toolchain check

- `tsconfig.json` registers the official Next.js TS plugin:
  ```json
  "plugins": [ { "name": "next" } ]
  ```
- `.eslintrc.json` extends `next/core-web-vitals`.
- `next.config.js` has no custom TS-related config.
- `next` version: `14.x`.
- `npx tsc --noEmit` exits 0 — `tsc` does **not** load TS plugins, so
  the 71007 warning is emitted only by tsserver (IDE / editor
  language service).
- `npx eslint .` passes — ESLint does not check 71007 either.

So 71007 is an **editor-only** diagnostic, produced by Next.js's
TypeScript language-service plugin when the file is opened in the IDE.

### 1.3 Root cause: plugin source code

The Next.js plugin's client-boundary rule is at
`node_modules/next/dist/server/typescript/rules/client-boundary.js`:

```js
getSemanticDiagnosticsForFunctionExport (source, node) {
  // ...
  const props = node.parameters?.[0]?.name
  if (props && ts.isObjectBindingPattern(props)) {
    for (const prop of props.elements) {
      const type = typeChecker.getTypeAtLocation(prop)
      const typeDeclarationNode = type.symbol?.getDeclarations()?.[0]
      if (typeDeclarationNode) {
        if (
          ts.isFunctionOrConstructorTypeNode(typeDeclarationNode) ||
          ts.isClassDeclaration(typeDeclarationNode)
        ) {
          // emit 71007
          diagnostics.push({ /* ... */
            code: NEXT_TS_ERRORS.INVALID_CLIENT_ENTRY_PROP,
            messageText: `Props must be serializable for components in the "use client" entry file, "${propName}" is invalid.`
          })
        }
      }
    }
  }
}
```

It is invoked from `node_modules/next/dist/server/typescript/index.js`
whenever the file starts with `'use client'` AND the visited node is
one of:

1. `export const X = () => { ... }` (arrow const, lines 137-147)
2. `export default function X() { ... }` (default function, lines
   151-162, via `isDefaultFunctionExport`)
3. `export function X() { ... }` (named export function, lines 163-174)

The `entryInfo.client` flag is computed in
`node_modules/next/dist/server/typescript/utils.js` from a **purely
syntactic** check for a top-level `'use client'` string-literal
expression statement — nothing about whether the file is actually
imported from a Server Component. Once the flag is true, every
default-exported function with destructured props is walked, and
every prop whose type resolves to a function-type declaration is
flagged with 71007.

**Implication: the warning is a blanket check.** It fires on every
`'use client'` file that default-exports a function with function
props, regardless of the actual boundary topology.

In our case:

- `TitleAssignmentDialog.tsx` had `'use client'` (line 1).
- It had `export default function TitleAssignmentDialog(...)` (line
  99) with destructured props `{ isOpen, onClose, agentId, ...,
  onTitleChanged, onRestartNeeded }` (lines 100-108).
- Props `onClose` and `onTitleChanged` had type `() => void` (a direct
  `FunctionTypeNode`) → flagged.
- Prop `onRestartNeeded` had type `() => void` but was **optional**
  (`onRestartNeeded?: () => void`) → TypeScript synthesises the type
  as `(() => void) | undefined`, whose `type.symbol` does not point
  at a `FunctionTypeNode` → not flagged (false negative from the
  plugin's side, fortunate for us).

The warning is semantically a **false positive**: the props
`onClose`/`onTitleChanged` never cross an RSC boundary at runtime
because the file is only ever reached from other client files.

### 1.4 Git history

```
git log -L 101,106:components/governance/TitleAssignmentDialog.tsx --oneline
```

Two commits touch the flagged lines:

- `16553578` `ui(sudo): wrap strict API callers in sudoFetch (#117)` —
  added `const { requestSudoToken } = useSudo()` on line 109 (pushed
  the destructuring block one line down).
- `a490c1d6` `fix: resolve 45 PR review findings + bump to v0.27.2` —
  introduced the current export-default-function shape with these
  exact props.

The warning has been present since `a490c1d6` was merged. It was not
introduced by the recent `#117` sudo work — `#117` only shifted line
numbers by one.

---

## 2. Why the strategies in the prompt apply (and which one was chosen)

| Strategy | Applies? | Rationale |
|----------|----------|-----------|
| **1. Move dialog behind a thin client wrapper so a Server Component only imports the wrapper** | **No** | No Server Component is in the chain. `app/page.tsx` is itself `'use client'`. |
| **2. Re-export shim that isolates the `'use client'` directive from the default-function export** | **Yes — chosen** | The plugin's check fires per-file. Splitting the directive into a shim that contains nothing but a re-export declaration leaves the implementation file with no `'use client'` → plugin does not classify it as a client entry → rule is never invoked on it. |
| **3. Move callbacks into React Context** | Possible but overkill | Only two call sites; introducing a new context for this one dialog adds ~100 lines of provider plumbing for no runtime benefit. |

Suppressions forbidden by the prompt (`@ts-ignore`, `@ts-expect-error`,
`useCallback` wrap, rule disables, blind `.client.tsx` renames) were
**not used**.

### 2.1 Why Strategy 2 is a real fix and not a suppression

The Next.js plugin does two things to decide whether to emit 71007:

1. Parse the top of the file for a `'use client'` directive →
   `isClientEntry`.
2. For each top-level `export const = () => ...` / `export default
   function` / `export function`, walk the destructured props and
   type-check each one.

Our shim file has step 1 (`isClientEntry = true`) but no candidate
node for step 2 — its only export is an `ExportDeclaration`
(`export { default } from './TitleAssignmentDialog.impl'`), which is
not walked by the `clientBoundary` rule at all. The impl file has
candidate nodes for step 2 but not step 1 (`isClientEntry = false`),
so the rule is skipped before it ever examines props.

Both files are semantically correct. At runtime:

- The shim (`'use client'`) marks the client boundary in the Next.js
  module graph.
- The impl is transitively imported from the shim, so it is part of
  the client bundle. React hooks (`useState`, `useEffect`,
  `useCallback`) work there because client-boundary inheritance
  propagates the client runtime to every module reachable from a
  `'use client'` entry (see Next.js docs on Composition Patterns).
- The default export (`TitleAssignmentDialog`) is preserved byte-for-
  byte — the re-export is a standard ES module re-export, so callers
  (`AgentProfile.tsx`, `zoom/AgentProfileTab.tsx`) see exactly the
  same value as before.

No runtime semantics change. No API change. The public import path
`@/components/governance/TitleAssignmentDialog` still resolves to the
same default export.

---

## 3. Implementation

### 3.1 Files changed

- **`components/governance/TitleAssignmentDialog.tsx`** — rewritten
  from 691 lines to a 36-line shim. Contains only `'use client'`, a
  documentation comment explaining the split, and a single
  `export { default } from './TitleAssignmentDialog.impl'`.
- **`components/governance/TitleAssignmentDialog.impl.tsx`** (new) —
  720 lines. Contains the entire previous implementation verbatim
  **minus** the leading `'use client'` directive, **plus** a 29-line
  documentation comment at the top explaining why this file must not
  have `'use client'` and how the split prevents the 71007 warning.
  All imports, the interface, the `TITLE_OPTIONS` constant, the
  component function, and the full render tree are byte-identical to
  the previous `TitleAssignmentDialog.tsx` body.
- **`components/AgentProfile.tsx`** — untouched.
- **`components/zoom/AgentProfileTab.tsx`** — untouched.
- **`components/HelpPanel.tsx`** — untouched (owned by another kraken
  agent per the prompt).

### 3.2 Diff summary

| Concern | Before | After |
|---------|--------|-------|
| Callers changed | — | 0 |
| Default-export identity | `function TitleAssignmentDialog` | same (re-exported from impl) |
| `'use client'` directive count | 1 (on the file with function props) | 1 (on the shim with no function props) |
| `isClientEntry` on file with default function | `true` | `false` (impl file has no directive) |
| 71007 candidates on `TitleAssignmentDialog.tsx` | 1 default-function with 8 destructured props | 0 |
| 71007 candidates on `TitleAssignmentDialog.impl.tsx` | — | not checked (rule gated by `isClientEntry`) |

### 3.3 Naming choice

`.impl.tsx` was chosen instead of `.client.tsx` because:

1. The prompt explicitly forbids `.client.tsx` renames "without
   understanding the cause".
2. `.impl` is a widely-understood convention for "implementation
   module paired with a public interface file" (e.g. Java/Kotlin
   `Impl` classes, TypeScript `*.internal.ts` barrels).
3. It signals to future readers that the file is a private
   implementation detail, not a public module they should import
   directly.
4. It is consistent with the project's file-per-module convention
   (no directory/index.ts restructuring needed, both files live in
   the same `components/governance/` folder).

---

## 4. Verification

### 4.1 `npx tsc --noEmit`

```
$ npx tsc --noEmit; echo "EXIT: $?"
EXIT: 0
```

Clean. No type errors.

### 4.2 Next.js plugin simulator (`docs_dev/verify-71007.mjs`)

A small script was written to directly invoke the same logic the
plugin uses (`getEntryInfo` + `isDefaultFunctionExport` + walking
top-level exports). It is a reimplementation in plain Node + the
`typescript` package, so it can be run without an IDE.

**Before the fix** (verified by `git stash`-ing the changes and
re-running the simulator against the pre-fix file):

```
=== TitleAssignmentDialog.tsx ===
isClientEntry: true
  [candidate default-function] prop: isOpen
  [candidate default-function] prop: onClose
  [candidate default-function] prop: agentId
  [candidate default-function] prop: agentName
  [candidate default-function] prop: currentTitle
  [candidate default-function] prop: governance
  [candidate default-function] prop: onTitleChanged
  [candidate default-function] prop: onRestartNeeded
candidates: 1, potential warnings: 8
```

All 8 destructured props are candidates. The plugin's type check
runs per-prop; the 3 with function type (`onClose`,
`onTitleChanged`, and — in theory — `onRestartNeeded` if it were
not optional) would be flagged.

**After the fix:**

```
=== TitleAssignmentDialog.tsx ===
isClientEntry: true
candidates: 0, potential warnings: 0

=== TitleAssignmentDialog.impl.tsx ===
isClientEntry: false
candidates: 0, potential warnings: 0
```

Shim: no default function export → no candidates → rule cannot
emit 71007 on any prop.
Impl: `isClientEntry` false → rule gated, never invoked.

### 4.3 ESLint

```
$ npx eslint components/governance/TitleAssignmentDialog.tsx \
              components/governance/TitleAssignmentDialog.impl.tsx --quiet
$ echo $?
0
```

Clean.

### 4.4 Call-site resolution

```
$ grep -rn "TitleAssignmentDialog" components/AgentProfile.tsx \
                                    components/zoom/AgentProfileTab.tsx
components/AgentProfile.tsx:27:import TitleAssignmentDialog from '@/components/governance/TitleAssignmentDialog'
components/AgentProfile.tsx:1551:        <TitleAssignmentDialog
components/zoom/AgentProfileTab.tsx:24:import TitleAssignmentDialog from '@/components/governance/TitleAssignmentDialog'
components/zoom/AgentProfileTab.tsx:945:      <TitleAssignmentDialog
```

Both call sites still import from the same path. Because the shim
re-exports the default from the impl, the identity of the imported
value is exactly `TitleAssignmentDialog` from the impl file — no
wrapper function, no extra render step, no extra props. JSX usage
is unchanged.

### 4.5 Runtime semantics

Because neither file changes the component's code, props, state,
effects, event handlers, rendering, or lifecycle, runtime behaviour
is byte-identical. Next.js's client-boundary inheritance guarantees
that hooks in the impl file work exactly as they did when the whole
component lived in one `'use client'` file.

---

## 5. Decision summary

**Strategy used:** Strategy 2 (re-export shim), in the form of splitting
the module into a shim file (`TitleAssignmentDialog.tsx`, holds
`'use client'` + single re-export) and an implementation file
(`TitleAssignmentDialog.impl.tsx`, holds the entire component, no
directive).

**Why:** It is the only strategy that

1. removes the false positive at the root (the `clientBoundary` rule
   is structurally unable to fire on either file),
2. preserves all public API surface (callers import unchanged),
3. preserves all runtime semantics (no code logic touched),
4. does not use any form of suppression, and
5. does not require a refactor of sibling code (parent components,
   context providers, or prop shapes).

**What was verified:**

- `npx tsc --noEmit` exits 0.
- Next.js plugin 71007 candidate count for `TitleAssignmentDialog.tsx`:
  **8 → 0**.
- Next.js plugin 71007 candidate count for
  `TitleAssignmentDialog.impl.tsx`: **0** (rule gated off).
- `npx eslint` on both files: clean.
- Call-site imports unchanged in `components/AgentProfile.tsx` and
  `components/zoom/AgentProfileTab.tsx`.

**What was NOT changed:**

- The component logic, state, effects, event handlers, or JSX.
- The prop interface `TitleAssignmentDialogProps`.
- Any other file in the repo (including `components/HelpPanel.tsx`,
  which is owned by a parallel kraken agent).

**Follow-up (none required):** The fix is self-contained. The
`docs_dev/verify-71007.mjs` script is left in place as a reproducible
check for regression — future audits can re-run it to confirm the
warning count stays at zero if someone edits either file.
