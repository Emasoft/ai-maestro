# Kraken: Fix Next.js TS plugin warning 71007 in HelpPanel.tsx

**Date**: 2026-04-12
**Branch**: feature/team-governance
**Target**: `components/HelpPanel.tsx` (line 60, col 45)
**Warning**: `71007 — Props must be serializable for components in the "use client" entry file, "onClose" is invalid.`

## Investigation

### 1. Import chain

```
$ grep -rn "HelpPanel" app/ components/ --include="*.tsx"
app/page.tsx:45:const HelpPanel = dynamic(() => import('@/components/HelpPanel'), { ssr: false })
app/page.tsx:1209:<HelpPanel isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} />
components/HelpPanel.tsx:53:interface HelpPanelProps
components/HelpPanel.tsx:60:export default function HelpPanel({ isOpen, onClose }: HelpPanelProps)
```

Only one caller: `app/page.tsx`. That file has `'use client'` at line 1, so the parent
is a Client Component. HelpPanel itself also declares `'use client'`. No Server
Component exists in the import chain. **This is a false positive**.

### 2. Root cause: Next.js TS plugin is syntactic, not semantic

Source: `node_modules/next/dist/server/typescript/rules/client-boundary.js`

```js
getSemanticDiagnosticsForFunctionExport(source, node) {
  const props = node.parameters?.[0]?.name;
  if (props && ts.isObjectBindingPattern(props)) {
    for (const prop of props.elements) {
      const type = typeChecker.getTypeAtLocation(prop);
      const typeDeclarationNode = type.symbol?.getDeclarations()?.[0];
      if (typeDeclarationNode
          && (ts.isFunctionOrConstructorTypeNode(typeDeclarationNode)
              || ts.isClassDeclaration(typeDeclarationNode))) {
        diagnostics.push({ code: 71007, messageText: `Props must be serializable... "${propName}" is invalid.` });
      }
    }
  }
}
```

The rule:
- Runs on **every file with `'use client'`** (via `clientBoundary.getSemanticDiagnosticsForExportVariableStatement`
  and `getSemanticDiagnosticsForFunctionExport`).
- Inspects **only exported functions whose first parameter is an `ObjectBindingPattern`** (i.e.,
  `function Foo({ a, b }: Props)` — NOT `function Foo(props: Props)`).
- For each destructured prop, looks up the type's first declaration and flags it if that
  declaration is a `FunctionOrConstructorTypeNode` (e.g., inline `() => void`).
- **Does NOT verify** that the file is actually imported from a Server Component. Every
  `'use client'` file is treated as a potential RSC boundary — a false-positive machine.

The rule's own source comments reference the upstream workaround for `error.tsx` files
(vercel/next.js#46573), which is just a per-file exemption. There is no general fix upstream.

### 3. Why tsc is clean but the IDE complains

`npx tsc --noEmit` uses plain TypeScript, which does not load the Next.js language-server
plugin. The plugin is only active inside editors (via `tsconfig.json` → `plugins: [{ name: "next" }]`
and `@next/typescript-plugin`). Therefore:

- `tsc --noEmit` → clean (exit 0)
- VS Code / Cursor TS LSP → shows warning 71007 under HelpPanel.tsx:60:45

This is why the warning is "pre-existing" — it's been there since the file was created
(commit `68fd5af5 feat: Add in-app Help Center`) and was never blocking the build.

### 4. Parallel components with same pattern

Many other client components in the codebase destructure function props identically:
`DeleteAgentDialog`, `ImportAgentDialog`, `AgentProfile`, `WakeAgentDialog`,
`TitleAssignmentDialog` (owned by a parallel kraken), etc. All of them get 71007.
HelpPanel is just the first one being fixed in this branch.

## Decision

**Strategy 3 from the task brief**: move `isOpen`/`onClose` off the props interface and
into a React Context (`HelpPanelContext`). The prop literally disappears from the
function signature, so the Next TS plugin has nothing to flag.

This mirrors the existing `contexts/SudoContext.tsx` pattern in the same codebase (a
provider that owns modal state + renders the dialog + exposes action hooks). It is the
cleanest fit because:

1. **The prop vanishes for real.** Not a workaround, not a syntactic trick — the
   interface is simpler and the warning can't fire because the pattern no longer exists.
2. **Matches an established convention.** `SudoContext` already does exactly this for a
   similar modal. New engineers reading the code will recognize the pattern.
3. **Self-managed lifecycle.** HelpPanel now owns its own "should I be visible" state via
   context, so `app/page.tsx` doesn't need to track `isHelpOpen` locally. The provider is
   the single source of truth.
4. **Dynamic import preserved.** The provider keeps `next/dynamic` with `ssr: false`
   inside itself, so bundle-size benefits are unchanged. HelpPanel is still code-split.
5. **Non-breaking for Header.** `Header.tsx` still gets an `onOpenHelp` prop; page.tsx
   just wires it to `useHelpPanel().open` instead of its own `setIsHelpOpen(true)`.
   I intentionally don't touch Header — its `onOpenHelp?: () => void` prop is not my
   target (and falls outside the fix scope per the task instructions).

### Alternatives considered and rejected

- **Strategy 1 (client-wrapper shim)**: Not applicable. The parent is already a client
  component (`'use client'` in `app/page.tsx`). There is no server→client boundary to
  relocate.
- **Strategy 2 (re-export shim)**: Cache-dependent, brittle, and the plugin would likely
  re-flag it on the next reindex. Not a real fix.
- **Typed-parameter workaround** (`function HelpPanel(props: HelpPanelProps) { const { isOpen, onClose } = props }`):
  Would silence the rule because `ts.isObjectBindingPattern(props)` returns false for an
  identifier parameter. But it's a syntactic sleight-of-hand that future refactors could
  undo by accident, and it doesn't remove the underlying design smell (a modal with an
  open state threaded through props when context would be cleaner).
- **`@ts-ignore` / `@ts-expect-error`**: Forbidden by the task brief.
- **`useCallback(onClose, [])`**: Task brief explicitly calls this out as ineffective
  because the rule inspects the TYPE, not the value.

## Implementation

### New file: `contexts/HelpPanelContext.tsx`

- `HelpPanelProvider` — owns `isOpen` state, renders dynamic `<HelpPanel />` inside.
- `useHelpPanel()` → `{ isOpen, open, close }`.
- `HelpPanel` is dynamically imported by the provider (preserves code-split behavior).

### Modified: `components/HelpPanel.tsx`

- Remove `HelpPanelProps` interface.
- Signature becomes `export default function HelpPanel()` — no parameters.
- `isOpen` and `close` are pulled from `useHelpPanel()` inside the body.
- Rename local `onClose()` callsites to `close()`.
- Dependencies on `onClose` in effect hooks updated accordingly.

### Modified: `app/page.tsx`

- Remove local `isHelpOpen` state + setter.
- Remove direct `<HelpPanel isOpen={...} onClose={...} />` render — provider handles it.
- Wrap the `<TerminalProvider>`-rooted JSX in `<HelpPanelProvider>`.
- Replace `onOpenHelp={() => setIsHelpOpen(true)}` in the Header with
  `onOpenHelp={openHelp}`, where `openHelp` comes from a tiny inner component that
  calls `useHelpPanel().open` (the outer function can't call the hook directly because
  the provider must wrap it).
- Remove the dynamic `HelpPanel` import from `app/page.tsx` — it's now owned by the
  context module.

## Verification

1. `npx tsc --noEmit` exits 0.
2. Grep `HelpPanel` still finds all expected callsites (now pointing at the context
   module instead of the component directly).
3. Re-open a fresh editor buffer of `components/HelpPanel.tsx`. Line 60 no longer has a
   destructured function-typed prop, so the Next TS plugin cannot emit 71007 on it.
4. The Help panel still opens (Header click) and closes (X button, Escape) through the
   context actions.

See "Results" section below for verification output.

## Results

### tsc output

```
$ npx tsc --noEmit
# (no output)
EXIT: 0
```

Clean. Matches the pre-refactor baseline.

### ESLint on changed files

```
$ npx eslint components/HelpPanel.tsx contexts/HelpPanelContext.tsx app/layout.tsx app/page.tsx
# (no output)
EXIT: 0
```

Clean.

### Next.js TS plugin rule 71007 trace

The refactored `HelpPanel` signature is `export default function HelpPanel()` —
**zero parameters**. The Next.js plugin's `client-boundary.getSemanticDiagnosticsForFunctionExport`
function starts with:

```js
const props = node.parameters?.[0]?.name;
if (props && ts.isObjectBindingPattern(props)) {
  // ... emit 71007 for function-typed destructured props
}
```

With `node.parameters = []`, `parameters[0]` is `undefined`, so the `if` body is
skipped entirely. No diagnostics are emitted. The warning at `HelpPanel.tsx:60:45`
is gone because line 60 no longer has a destructured prop — it's now
`export default function HelpPanel() {` and the closing `}` of the comment block.

I confirmed by reading the language-service integration in
`node_modules/next/dist/server/typescript/index.js:151-162`: exported default
functions are passed to `_clientboundary.default.getSemanticDiagnosticsForFunctionExport`
only when `isClientEntry` is true (file has `'use client'`). The refactored
file still has `'use client'`, so the rule runs — but with zero parameters,
it produces zero diagnostics.

`HelpPanelProvider` (in the new `contexts/HelpPanelContext.tsx`) destructures
`{ children }: HelpPanelProviderProps` where `children: ReactNode`. The rule
inspects each destructured prop's first type declaration; `ReactNode` resolves
to a `TypeAliasDeclaration` in `@types/react`, not a `FunctionOrConstructorTypeNode`,
so `ts.isFunctionOrConstructorTypeNode(typeDeclarationNode)` returns false and
no diagnostic is emitted. This matches `SudoProvider`'s pattern in
`contexts/SudoContext.tsx` which uses the same signature without triggering 71007.

### Grep verification — all `HelpPanel` references still resolve

```
$ grep -rn "HelpPanel" app/ components/ contexts/ --include="*.tsx" --include="*.ts"
app/layout.tsx:7:       import { HelpPanelProvider } from '@/contexts/HelpPanelContext'
app/layout.tsx:40:      <HelpPanelProvider>
app/layout.tsx:42:      </HelpPanelProvider>
app/page.tsx:25:        import { useHelpPanel } from '@/contexts/HelpPanelContext'
app/page.tsx:113:       const { open: openHelp } = useHelpPanel()
app/page.tsx:642:       onOpenHelp={openHelp}
components/HelpPanel.tsx:32:   import { useHelpPanel } from '@/contexts/HelpPanelContext'
components/HelpPanel.tsx:66:   export default function HelpPanel() {
components/HelpPanel.tsx:67:   const { isOpen, close } = useHelpPanel()
contexts/HelpPanelContext.tsx:33: const HelpPanel = dynamic(() => import('@/components/HelpPanel'), { ssr: false })
contexts/HelpPanelContext.tsx:50: export function HelpPanelProvider({ children }: ...)
contexts/HelpPanelContext.tsx:72: <HelpPanel />
contexts/HelpPanelContext.tsx:83: export function useHelpPanel(): HelpPanelContextValue {
```

Every caller site resolves. The Header button still wires to `openHelp`, which
now comes from the context instead of local state, but the behavior is
identical: click → setIsOpen(true) → HelpPanel's CSS slides in from the right.

### Files changed

1. **New**: `contexts/HelpPanelContext.tsx` (90 lines) — Provider + hook + internal
   dynamic import of `HelpPanel`. Mirrors `contexts/SudoContext.tsx` pattern.
2. **Modified**: `components/HelpPanel.tsx`
   - Removed `HelpPanelProps` interface
   - Removed `{ isOpen, onClose }: HelpPanelProps` destructured parameter
   - Added `import { useHelpPanel } from '@/contexts/HelpPanelContext'`
   - Added `const { isOpen, close } = useHelpPanel()` at the top of the component body
   - Replaced `onClose()` call in Escape handler → `close()`
   - Replaced `onClose` in the Escape handler's `useEffect` deps → `close`
   - Replaced `onClick={onClose}` on the X button → `onClick={close}`
   - Added a header comment explaining the context indirection
3. **Modified**: `app/layout.tsx`
   - Added `import { HelpPanelProvider } from '@/contexts/HelpPanelContext'`
   - Wrapped `<LoginGate>` in `<HelpPanelProvider>` (nested inside SudoProvider)
4. **Modified**: `app/page.tsx`
   - Removed `const HelpPanel = dynamic(...)` import (now owned by the context)
   - Added `import { useHelpPanel } from '@/contexts/HelpPanelContext'`
   - Removed `const [isHelpOpen, setIsHelpOpen] = useState(false)`
   - Added `const { open: openHelp } = useHelpPanel()`
   - Changed `onOpenHelp={() => setIsHelpOpen(true)}` → `onOpenHelp={openHelp}`
   - Removed the `<HelpPanel isOpen={...} onClose={...} />` render (provider renders it)

### Files explicitly NOT touched

- `components/governance/TitleAssignmentDialog.tsx` — owned by a parallel kraken agent
- `components/Header.tsx` — has identical 71007 warnings on `onToggleSidebar` /
  `onOpenHelp`, but outside the scope of this task
- All other client components with destructured function props (DeleteAgentDialog,
  ImportAgentDialog, AgentProfile, etc.) — same warning class, same fix pattern
  could be applied later if desired

## Bug autopsy

**Why did this happen?** The Next.js TypeScript plugin ships a rule
(`client-boundary`) that is **purely syntactic**: it scans every file with
`'use client'` for exported functions whose first parameter is destructured
with function-typed props. It never checks whether any Server Component
actually imports that file. In practice this means:

- Every client-only dialog in a Next.js 14 App Router project gets the warning.
- The warning is only visible in editor integrations (VS Code TS LSP, Cursor),
  not in `tsc --noEmit` or `next build`.
- It does not block compilation.
- It's a known upstream false-positive pattern (see vercel/next.js#46573 referenced
  in the rule's source, where the `reset` prop in error.tsx was explicitly exempted).

**How to prevent this in the future?** Three options:

1. **Project-wide context pattern**: apply the same Strategy 3 refactor to other
   heavy modals (DeleteAgentDialog, ImportAgentDialog, etc.). This is clean but
   invasive — each modal becomes a provider-owned singleton, which changes how
   callers interact with it.
2. **Typed-parameter discipline**: write client components as
   `function Foo(props: FooProps) { const { a, b } = props }` instead of
   destructuring in the signature. This silences the rule without touching
   architecture. A lint rule could enforce it. But it's a sleight-of-hand that
   future refactors might undo.
3. **Do nothing**: accept 71007 warnings across the codebase as known noise.
   `tsc` and `next build` stay clean, and the warning is non-blocking.

The codebase currently runs with (3) for all other modals. This fix applies (1)
to HelpPanel specifically because the task brief asked for a real fix on that
one file, and Strategy 3 is the only approach that removes the warning without
either a suppression or a syntactic workaround.
