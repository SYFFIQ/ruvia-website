---
description: Audit a page or component against the Ruvia design rules and motion budget, without editing
argument-hint: "[page, route or file, e.g. Home or src/pages/Shop.tsx]"
---

Audit the Ruvia site against the design rules and motion budget in CLAUDE.md. **Don't edit any files.** This is a report only.

Scope: $ARGUMENTS

If no scope is given, audit the shared parts: `index.html`, `src/App.tsx`, `src/components/` and `src/styles/`. For a page, include the components it imports and its styles in `src/styles/_pages.scss`.

Use the search tool, not shell `grep`, so this works on Windows. Check for:

1. **Colour**
   - Hex or `rgba(` values in `.tsx` and `.scss` outside the token definitions. `src/three/HeroField.tsx` and the illustration components are allowed their own colours, but report glows there.
   - Old palette classes and variables used for interface text: `text-pith`, `text-rind`, `text-leaf`, `text-muted-2`, `--pith`, `--husk`, `--seed`, `--rind`, `--aril`.
   - `radial-gradient` tints, `.grain`, glow shadows, and dark theme left on light pages (`data-bs-theme="dark"` anywhere except the Home hero and the footer).
2. **Motion**
   - Imports or uses of `Cursor`, `Magnetic`, `magnetic`, `cursor=` props, `Tilt`, `Parallax`, `ScrollWords`, `Marquee`, `RevealLines`, Lenis, GSAP `pin` or `scrub`.
   - Durations over 0.4 s, delays over 0.3 s, `repeat: Infinity`, `type: 'spring'` on UI controls.
   - Motion that doesn't check `useReducedMotion()`.
   - Anything that moves or updates by itself for more than 5 s with no pause.
3. **Type and spacing**
   - Font sizes above the type scale, inline `fontSize` styles, and Unbounded or `h1`-style classes on section headings.
   - Section padding over 96 px, and spacing values off the 8 px grid.
4. **Content and access**
   - Health or nutrient claims not found in `src/data/`.
   - Missing `alt` or `aria-label` on visuals, buttons with no text, and form fields with no label.

Report as one table sorted by severity:

| # | Severity (P1/P2/P3) | File:line | Rule broken | Fix | Checklist item |
| --- | --- | --- | --- | --- | --- |

- The last column quotes the matching item from `docs/redesign-checklist.md`, or "not in checklist".
- Under the table, list any problems that aren't in the checklist yet, so the user can add them to the shared Doc.
- Finish with one line: how many problems you found at each severity.
