# Unit 3 — abstraction-layer architecture SVG

Files: docs/img/abstraction-layer.svg (new), README.md (+1 section before ## CLI Reference)

Acceptance:
1. SVG parses: SVG parses
2. grep -c abstraction-layer.svg README.md: 1
3. <script> count: 0 ; <image> count: 0
4. All 4 boxes present (Server, API, Scripts, Plugins) with 3 double-headed arrows
   (marker-start+marker-end). Repo boundary (dashed rect) encloses Server/API/Scripts;
   plugins boundary (dashed rect) encloses Plugins only — visually distinct groups.

fastedit could not edit README.md (misdetects it as python, 0 symbols found via
`fastedit read`/`edit --after`/`edit --replace`) — used the Edit tool instead, per
task's fallback allowance and the standing never-use-sed rule.
