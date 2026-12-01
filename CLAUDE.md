# Ruvia website

Online store for **Ruvia**, a brand of Gac fruit products grown in Chuping, Perlis (drinks, supplements, skincare, cooking). Group project for UiTM ICT552 E-Commerce Technology. The brand was called Gac Glow before; use "Ruvia" everywhere.

Team: Muhammad Afeef Ikhwan bin Effendi (Product Manager), Muhammad Amirul bin Shalehudin (Marketing), Mohamad Syafiq bin Mohd Tohid (QA), Zaim Muntasir bin Kamal (IT).

Hard requirements from the course and the build:

- **Bootstrap 5.3 must stay.** Use its grid, components and SCSS variables. No Tailwind.
- **A real store on Netlify (decided 1 Dec 2026), payments in test mode.** Customer and staff accounts, orders and every admin record live in Netlify Database (Postgres) behind one Netlify Function (`/api/*`). Payments use Stripe in test mode, or the built-in test gateway until a Stripe test key is set; never accept a live key. The test card is `4242 4242 4242 4242`. It must keep working on Netlify's Free plan.
- **The server decides prices.** Totals are worked out again by the API with the shared rules in `src/data/pricing.ts`; never trust a number from the browser.
- **Still samples:** product-page reviews, lucky-draw winner names, contact details and policies. Keep them labelled as samples or placeholders on the pages.
- Keep `HashRouter` and the self-hosted fonts in `src/assets/fonts`. The pages load nothing from other sites (no CDN, remote font or remote image); the only outside service is Stripe, called by the API.
- The one-file builds (`Ruvia-Website.html`, `Ruvia-Admin.html`) were dropped on 1 Dec 2026: the Netlify site is the hand-in.

## Current work: the redesign

We are redesigning the site to be **calmer, smaller and clearer**. The full plan is in `docs/redesign-checklist.md`: read the section for the page or component before you change it. That file is a copy of the team's shared Claude Doc ("Ruvia website redesign checklist", https://claude.ai/artifact/295USoNoYCDVCr7sP4k3VC). The Doc is the main copy.

The three moves:

1. **Motion: calm but alive.** Keep the 3D hero physics and feedback on shopper actions; sections ease in once as they arrive. Cut ambient and decorative motion. Page changes under 400 ms.
2. **Scale.** Headings about 40% smaller and section spacing about half. Home goes from 11.4 screens to at most 7.
3. **Colour: theme B, Gac colour bands (decided 24 Nov 2026).** Warm cream pages, deep-Gac maroon for text and every dark area, one red for actions, and three colour bands on Home.

Order of work: (1) direction A: theme switch, role tokens, hard-coded colours, then type scale and spacing → (2) global components → (3) Home → (4) Shop and Product → (5) Cart, Checkout, Confirmation → (6) content pages → (7) accessibility, performance and the test matrix, then build and deploy to Netlify.

Slash commands for this work: `/redesign-next`, `/check-design`, `/ship` (in `.claude/commands/`).

## Commands

```bash
npm install            # first time only (Node 22.12+)
npm run dev            # shop at http://localhost:5173, admin at /admin.html, API at /api, local database
npm run typecheck      # tsc --noEmit (shop, admin and API)
npm run build          # typecheck + build into dist/ (Netlify runs this)
```

`npm run dev` reads server settings from `.env` (copy `.env.example`; `ADMIN_SEED_PASSWORD` is required). It starts a local Postgres in `.netlify/db` and applies the migrations itself (`vite.config.ts`); delete `.netlify/db` to start again. Deploy steps and environment variables are in `README.md`.

There are no unit tests and no linter. **`npm run typecheck` must pass after every change**; run `npm run build` too when you change SCSS, imports or dependencies. The team works on Windows, so don't write shell commands that only work in bash.

## Stack

| Layer | Used for | Redesign status |
| --- | --- | --- |
| Vite 7, React 19, TypeScript 5.9 (strict) | App, pages, state | Keep |
| Bootstrap 5.3 SCSS + react-bootstrap | Grid, theme, Offcanvas, Modal, Accordion, Tabs, Forms, Toast | Keep. Switch from dark to light theme |
| React Router 7, `HashRouter` | Routing with no server rewrites | Keep |
| Netlify Functions, Netlify Database (`@netlify/database`), `@netlify/vite-plugin` | The API (`netlify/functions/api`), Postgres, and both running locally under `npm run dev` | Added 1 Dec 2026 |
| Stripe Checkout (REST via `fetch`, no SDK) | Payment sandbox, test keys only | Added 1 Dec 2026 |
| motion (`motion/react`) | Page transition, layout animation, presence | Kept, within the motion budget below |
| three, @react-three/fiber, drei | 3D hero (`src/three/HeroField.tsx`) | Keep: the one showpiece |
| matter-js | "Take the label apart" (`src/components/NutrientPlayground.tsx`) | Redesigned; loaded on the first press |
| recharts | Admin charts only (`src/admin/charts.tsx`); never imported by the shop | Added 24 Nov 2026 for the admin |
| ~~GSAP + ScrollTrigger~~ | Removed (uninstalled) | Done |
| ~~Lenis~~ | Removed (uninstalled): native scroll | Done |

## File map

| Path | What it is | Redesign notes |
| --- | --- | --- |
| `src/styles/_tokens.scss` | Role tokens (warm cream, maroon ink, bands) and Bootstrap Sass overrides | Done: theme B |
| `src/styles/_base.scss` | `:root` CSS variables, base elements, `.grain` overlay | Remove grain; CSS variables follow the role tokens |
| `src/styles/_components.scss`, `_pages.scss` | Component and page styles | About 133 hard-coded colours to replace |
| `index.html` | Light theme, `theme-color` `#FBF4EC` | Done |
| `src/App.tsx` | Routes, header and footer, `PageTransition`, scroll memory for Back | Done |
| `src/components/PageTransition.tsx` | 220 ms crossfade with a 12 px rise; then sets up section entrances for the page | Done |
| `src/lib/entrances.ts` | Section entrances: marks each block of a page and reveals it once as it scrolls into view; `STILL_ROUTES` lists the pages that stay still | Keep |
| `src/styles/_motion.scss` | The motion layer's CSS: entrances, bar growth, card hover lift, add-to-cart tick, arrow nudge | Keep |
| `src/components/CountUp.tsx` | `CountUp`: a headline number that counts up once | Keep |
| `src/components/Btn.tsx` | `Btn`: Bootstrap button as link or button (replaces `Magnetic.tsx`; `Cursor.tsx`, `Tilt.tsx` and `SmoothScroll.tsx` are deleted) | Done |
| `src/components/Reveal.tsx` | `Reveal`: marks a grid whose children ease in one after another (`data-rv="group"`) | Done |
| `src/components/Header.tsx`, `Footer.tsx` | Header (hide on scroll), footer with parallax wordmark | Header stays visible; footer static and dark |
| `src/components/Commerce.tsx` | `ProductCard` (with the hover benefits card; leaf button on touch), `Qty`, bundle helpers | Flat card, image swap on hover |
| `src/components/Overlays.tsx` | `MiniCart`, `SearchOverlay`, `FlyLayer` (fly-to-cart), `Toasts`, `FreeShipping` | Shorter timings, Undo in toasts |
| `src/components/ProductVisual.tsx`, `GacFruitArt.tsx`, `RecipeArt.tsx` | SVG product packs and illustrations | Check on light backgrounds; remove glows |
| `src/three/HeroField.tsx` | 3D hero scene with physics | Stays dark; may keep its own colours |
| `src/lib/env.ts` | `useReducedMotion`, `useCoarsePointer`, `EASE_OUT`, `EASE_INOUT`, safe `store` | Use these instead of writing new ones |
| `src/state/store.tsx` | Cart (kept in the browser), totals from `pricing.ts`, vouchers checked by the API, accounts (`signIn`, `register`, `signOut`), `checkout()` that saves the order and starts the payment, toasts | Ask before changing |
| `src/lib/api.ts` | `api()`: calls `/api/...` with JSON and cookies, throws `ApiFailure` with a readable message | Use it for every API call |
| `src/data/pricing.ts` | Shared price, voucher and totals rules for the cart **and** the API | Change both sides together |
| `src/data/catalogue.ts` | The live catalogue from `GET /api/catalogue` (admin edits, stock, delivery fees) applied over `products.ts`; `useCatalogue`, `isListed`, `stockLeft`, `shippingRates`, `paymentProvider` | Shop only |
| `netlify/functions/api/` | The API: `api.mts` routes, `shop.ts` (catalogue, accounts, checkout, orders), `admin.ts` (snapshot, batched saves with role checks and record versions), `payments.ts` (Stripe test mode, test gateway, `markPaid`), `auth.ts` (PBKDF2, signed cookies), `db.ts` (tables, `writeRecord`), `seed.ts` (first run, sample data) | Typechecked with the app |
| `netlify/database/migrations/` | The Postgres schema; Netlify applies new files on deploy | Never edit a deployed migration: add a new file |
| `netlify.toml`, `.env.example` | Build settings and headers; environment variables | |
| `admin.html`, `src/admin/` | Ruvia Admin at `/admin.html`: `main.tsx` routes (`createHashRouter`, `#/admin/...`), `db.tsx` loads everything from `/api/admin/db` and sends each change as a batch (`save`, `remove`, `change`), `perms.ts` roles (the API enforces them too), CRUD matrix and sidebar, `ui.tsx` shared list/form/confirm/toast kit (use its `Button`, not react-bootstrap's), `Layout.tsx` sidebar and top bar, `pages/` the 14 screens | Spec: the "Ruvia Admin Dashboard: Requirements" Doc |
| `src/data/staff.ts` | The four starting staff accounts (seeded by the API) and `ADMIN_URL` | Shared by shop, admin and API |
| `src/admin/seed.ts` | Starting data the API puts in an empty database (catalogue from `products.ts`, sample people, orders, reviews, draws) | API only |
| `src/styles/admin.scss` | Admin styles on the same theme B tokens; light default, maroon dark mode | No new hex values |
| `src/data/products.ts`, `recipes.ts` | Product and recipe content | Source of facts and prices |
| `src/pages/*.tsx` | 15 pages + `NotFound` | See the checklist section for each |
| `README.md` | How to open and what to try | Update "Interactions to show" when an effect is removed |

## Design rules

### Colour tokens (theme B "Gac colour bands", decided 24 Nov 2026)

Warm pith-cream pages, deep-Gac maroon for text **and** every dark area, one red for actions. Dark and light share one hue, so the hero and the shop read as one brand (the way Ghia's wine and Graza's olive work). Research and previews: the "Theme, round 2" section of the shared Doc.

| Role | Hex | Use |
| --- | --- | --- |
| page | `#FBF4EC` | Page background (pith cream) |
| card | `#FFFBF7` | Cards, panels, drawers, always with a `line` border |
| line | `#EADBCB` | 1 px borders and dividers |
| ink | `#3A0E14` | Headings and body text, deep Gac maroon (15.4:1 on page) |
| muted | `#7A5A54` | Secondary text, captions (5.6:1 on page, 5.1:1 on stone, 4.6:1 on apricot) |
| action | `#C0122C` | Primary buttons, selected states, cart count (white label 6.2:1; 5.7:1 on page) |
| success | `#2F6B3E` | Success, in stock, Halal badge (5.9:1 on page) |
| stone | `#F3E7DB` | Product image backgrounds |
| hero-dark | `#2B0A0F` | Home hero, the dark band and the footer (cream text 16.7:1) |
| hero-glow | `#5E1622` | Soft red glow behind the 3D fruit, hero only |
| band-apricot | `#F8D9BF` | Calm colour band (ink 12.5:1) |
| band-orange | `#F28A45` | Loud colour band (ink 6.8:1; never white text) |

- Light is the default. `data-bs-theme="dark"` goes only on the Home hero, the dark band and the footer. Dark is always maroon, never black or grey.
- **Colour bands** (`.band` + `.band-apricot`, `.band-orange`, `.band-dark` in `_pages.scss`) are full-bleed sections that carry a whole section. On Home: apricot "Shop by category", orange "Find your routine", dark "Take the label apart". Rules: calm, loud, calm; never two loud bands in a row; never a band right above the maroon footer (so Rewards stays a rounded red block on cream). Shop, Product, Cart, Checkout and sign-in have no bands.
- On the maroon hero the red button is only 2.9:1 against the background, so the hero's main button is cream with maroon text.
- Name colours by role in SCSS and CSS variables. **No new hex or `rgba()` values in components or page styles**; use the tokens. The 3D scene in `HeroField.tsx` and the product illustrations are the only exceptions.
- One action colour. The illustration orange (`#ff8b3d`) stays inside product and fruit art. The orange band is a background for whole sections only, with ink text; never use orange for text, icons or small UI on cream (2.1:1).
- Cards: warm white with a 1 px `line` border. Card on page alone is only 1.1:1.
- No decorative glow, film grain, light pools or tinted radial-gradient panels. Glow is allowed only in the 3D hero.
- Contrast: text at least 4.5:1, large text and UI parts at least 3:1. Check any new pair.
- Focus ring visible on both themes: ink with a light gap on cream, cream on maroon.

### Type

| Element | Size at 1440 px | Font |
| --- | --- | --- |
| Home hero headline | 56–64 px | Unbounded |
| Page title (Shop, Cart, product name) | 40–44 px | Unbounded |
| Section heading | 28–32 px | Onest semibold |
| Statement or intro paragraph | 24–28 px | Onest |
| Card title | 16–17 px | Onest semibold |
| Body | 16–17 px | Onest |

- Unbounded is only for the hero headline and page titles.
- Headings wrap to at most two lines at desktop width. Body text 60–75 characters per line.

### Spacing and shape

- Section padding 64–96 px on desktop, 48–64 px on mobile (now `--section-y` is up to 144 px).
- 8 px spacing grid. Card padding 16 px (mobile) and 24 px (desktop).
- Radius by role: buttons and chips fully round, cards 16 px, images 12 px, panels 20 px.

## Motion budget

**Calm but alive** (decided 24 Nov 2026, after the first redesign pass removed too much and Home felt static). Things ease in once as they arrive, and respond when the shopper points at or presses them. Nothing loops, nothing follows the cursor. One showpiece: the 3D hero.

| Interaction | Duration | Easing |
| --- | --- | --- |
| Press, toggle, checkbox | 100 ms | ease-out |
| Hover colour or underline | 150 ms | ease-out |
| Card hover: lift 3 px, product art to 104% | 250 ms / 400 ms | ease-out |
| Add-to-cart confirmation (button settles, tick draws) | 200–300 ms | ease-out |
| Drawer or modal in / out | 300 ms / 200 ms | ease-out / ease-in |
| Page change | 200–250 ms crossfade | ease-in-out |
| Grid reorder after filtering | 300 ms | ease-out |
| Section entrance (once, 16 px rise, 60 ms stagger, longest wait 360 ms) | 450 ms | ease-out |
| Number count-up and bar growth (once) | 800 ms | ease-out |

How the motion layer works (keep it; don't strip it in a later pass):

- **Section entrances are automatic.** Every top-level `<section>` and `.page-hero` on a page is set up by `src/lib/entrances.ts`; a `.row`, `.cat-grid` or `[data-rv="group"]` is opened up so its columns arrive one after another. New sections get this without extra code.
- **Task pages stay still:** cart, checkout, order confirmation, sign-in and account (`STILL_ROUTES`).
- Use `<Reveal>` (or `data-rv="group"`) to stagger the children of a grid, and `data-rv="off"` to opt out anything sticky, pinned or already animated with `motion`.
- Use `<CountUp to={n} />` only for a few headline numbers (review score, nutrient comparisons), never for prices.
- Hover effects live in `src/styles/_motion.scss` and only apply with a mouse (`hover: hover` and `pointer: fine`).

**Award style on story pages (decided 24 Nov 2026, replaces the earlier ban list).** Home, Gac 101, Farm, About, Recipes and Rewards (`isStoryRoute` in `src/lib/entrances.ts`) use the primitives in `src/components/Motion.tsx`: `SplitText` masked headings, `Parallax`/`ParallaxMedia`, `ScrollText` scroll-lit statements, `Marquee` (with Pause), `PinnedTrack` (one pinned scene per page), `useMagnetic` (large `Btn`s), plus `Cursor.tsx` (follower ring, `data-cursor` labels) and `SharedFlight.tsx` (card-to-product picture flight). Shop and Product stay calm; `STILL_ROUTES` stay still. Keep these; don't strip them in a later pass.

Still never add: smooth-scroll libraries, hiding the system cursor, 3D tilt or glare on cards, or entrance delays longer than 0.4 s before content can be read.

Always:

- Check `useReducedMotion()` from `src/lib/env.ts`, and put CSS motion inside `@media (prefers-reduced-motion: no-preference)`. With reduced motion on, every effect has a still version (no entrances, no count-ups, no 3D drift, no fly-to-cart).
- Anything that moves or updates by itself for more than 5 s needs a pause control or must stop on its own (WCAG 2.2.2).
- Interactive effects need a button path too (for example "Take it apart" and "Put it back").

## How to work on this project

- **One checklist item at a time** (or a few small ones in the same file). Say which item you are doing before you start.
- **Delete what you replace.** When an effect goes, remove its component, imports, CSS and props, and update `README.md` "Interactions to show".
- **Prefer Bootstrap.** Use Bootstrap utilities, components and Sass variables before writing custom CSS.
- **Use only facts already in the project.** Don't invent nutrient, health or certification claims. Take them from `src/data/` and the existing page copy.
- **Write site copy in British English** (colour, flavour), short and plain, as the existing copy is.
- **When an item is done:**
  - Run `npm run typecheck`, and `npm run build` if needed.
  - Tick it in `docs/redesign-checklist.md` (`- [ ]` → `- [x]`).
  - Tell the user which items to tick in the shared Doc, and what to check in the browser: the page, and widths 390, 820 and 1440 px.
- **Ask first before:** adding a dependency, changing routes or `HashRouter`, removing a page, changing cart and checkout logic (`src/state/store.tsx`, `src/data/pricing.ts`, `netlify/functions/api/`), or changing the database schema.
- **No git yet.** Changes can't be rolled back automatically, so keep each change small and say which files you touched.
- **The Figma file still shows the old dark design.** Don't copy colours from it: https://www.figma.com/design/150mgSCxB1SLAHO6V5sgiF
