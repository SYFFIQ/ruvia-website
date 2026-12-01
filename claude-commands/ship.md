---
description: Type-check and build the Ruvia site for Netlify, and check it's ready to deploy
---

Build the version of the Ruvia site that goes to Netlify.

1. Run `npm run typecheck`. If it fails, stop, show the errors and suggest fixes. Don't build.
2. Run `npm run build`. This writes the shop and Ruvia Admin into `dist/`. Netlify bundles the API (`netlify/functions/api`) itself on deploy.
3. Report the size of `dist/` and its three largest JavaScript files. Flag any single file over 1.6 MB.
4. Check that the built site loads nothing from other websites. Search `dist/` for `http://` and `https://` used in `src=`, `href=`, `url(` or `fetch(`. Plain links in page text are fine, and so is the redirect to Stripe's payment page (it comes from the API, not the page). Report anything else.
5. If `netlify/database/migrations/` changed, check that no migration that may already be deployed was edited (changes go in a new, later-numbered file).
6. Read the "Interactions to show" list in `README.md`. If anything there no longer matches the site, update it to describe what the site does now.
7. Summarise:
   - The build size.
   - How many checklist items are ticked in each section of `docs/redesign-checklist.md`.
   - A reminder to tick the same items in the shared Doc, and that Netlify deploys when the repository is pushed (or with a manual deploy).

There is no git in this project yet, so don't commit anything.
