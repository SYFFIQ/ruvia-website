---
description: Do the next unticked item from the Ruvia redesign checklist (P1 first)
argument-hint: "[section or item, e.g. Global components]"
---

Work on the Ruvia redesign. Follow the design rules and motion budget in CLAUDE.md.

Focus: $ARGUMENTS

1. **Pick the work.** Open `docs/redesign-checklist.md`.
   - If a focus is given above, take the first unticked `- [ ]` item that matches it (a section name, page or words from the item).
   - If no focus is given, follow "Order of work" at the end of the checklist. Take the first section that still has unticked **P1** items, then P2, then P3.
   - Skip items that need things the project doesn't have (real photos, the Figma update, tasks for team members). Say which ones you skipped.
2. **Plan before editing.** In 3–5 lines, say:
   - which item you're doing;
   - which files you'll change;
   - what will look or behave differently.

   If the item would touch more than about 5 files or rework a whole page, split it and do only the first part.
3. **Make the change.**
   - Use the role tokens and the type, spacing and timing values from CLAUDE.md.
   - Remove whatever the change replaces: components, imports, CSS, unused props.
   - Keep Bootstrap components and utilities.
   - Check `useReducedMotion()` for any motion you keep.
4. **Check it.** Run `npm run typecheck`. Also run `npm run build` if you changed SCSS, imports or dependencies. Fix any errors before going on.
5. **Tick it off.** In `docs/redesign-checklist.md`, change `- [ ]` to `- [x]` for each finished item. If an item is only partly done, leave it unticked and add `(in progress: what's left)` at the end of its line.
6. **Report back** in this order:
   - What changed, with the files.
   - How to check it in the browser: run `npm run dev`, then name the page and route, the widths (390, 820, 1440 px) and what to look for.
   - Which items to tick in the shared Doc.
   - The next item `/redesign-next` would pick.
