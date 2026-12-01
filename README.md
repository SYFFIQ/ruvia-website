# Ruvia online store

ICT552 E-Commerce Technology group project. The Ruvia online store, ready to deploy on Netlify's Free plan: 15 shop pages, customer accounts, a cart and checkout with a payment sandbox, a Postgres database behind everything, and Ruvia Admin for staff to create, view, edit and delete the store's records. Payments run in **test mode**: no real money is taken.

## How it fits together

| Part | What it is | Where |
| --- | --- | --- |
| Shop | React app, served as static files | `index.html`, `src/` |
| Ruvia Admin | Second React app for staff, same site at `/admin.html` | `admin.html`, `src/admin/` |
| API | One Netlify Function answering everything under `/api/*` | `netlify/functions/api/` |
| Database | Netlify Database (Postgres). 14 tables; the schema is a migration Netlify applies on every deploy | `netlify/database/migrations/` |
| Payments | Stripe Checkout in test mode, or the built-in test gateway until a Stripe test key is set | `netlify/functions/api/payments.ts` |

The browser never decides a price: the API works out every total again from the database, with the same rules the cart uses (`src/data/pricing.ts`). Sign-in uses HttpOnly cookies; passwords are stored as PBKDF2 hashes and never sent to the browser.

## Deploy to Netlify (Free plan)

1. Put this folder in a GitHub repository (the `.gitignore` keeps `node_modules`, `.netlify` and `.env` out).
2. In Netlify: **Add new project → Import an existing project**, pick the repository. The settings come from `netlify.toml` (build `npm run build`, publish `dist`, Node 22).
3. Make sure **Netlify Database** is on for the project (the project's **Database** page in the Netlify UI). Netlify creates the Postgres database and applies the migration on each deploy, before the site goes live. Netlify offers Database on its credit-based plans, which include the current Free plan; if your account can't turn it on, check its plan type first.
4. Under **Project configuration → Environment variables**, add:

   | Name | Needed | What |
   | --- | --- | --- |
   | `ADMIN_SEED_PASSWORD` | Yes | First password for the four staff accounts. Each account keeps it the first time it signs in; change it afterwards (account menu → Change password). |
   | `STRIPE_SECRET_KEY` | No | A Stripe **test** secret key (`sk_test_...`). Without it, checkout uses the built-in test gateway. Live keys are refused. |
   | `STRIPE_WEBHOOK_SECRET` | No | Signing secret of a Stripe webhook to `https://<your-site>/api/payments/stripe/webhook` (events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`). Catches bank payments that finish after the shopper has left. |
   | `SESSION_SECRET` | No | Long random string for signing sign-in cookies. If empty, the API makes one and keeps it in the database. |

5. Deploy. The first request fills the empty database: the catalogue from `src/data/products.ts`, the four staff accounts, settings, and sample customers, orders, reviews and lucky draws for demos. A Super Admin can remove the samples in **Ruvia Admin → Settings → Sample data** before taking real orders.

### Stripe test mode

Create a free Stripe account, stay in **test mode**, and copy the secret key from Developers → API keys. For FPX and GrabPay, turn them on under Settings → Payment methods (they need a Malaysian Stripe account); if a method isn't turned on, Stripe shows the methods that are. On Stripe's page use the card `4242 4242 4242 4242`, any future expiry and any 3 digits; FPX and GrabPay show a test page with Authorize and Fail buttons. Refunds in the admin only change the order's status; refund a test payment in the Stripe Dashboard.

## Run it on your computer

Install [Node.js](https://nodejs.org) 22.12 or newer, then in this folder:

```bash
npm install        # first time only
copy .env.example .env   # PowerShell/cmd; on macOS or Linux: cp .env.example .env
npm run dev        # http://localhost:5173 (shop) and http://localhost:5173/admin.html (admin)
```

Edit `.env` first and set `ADMIN_SEED_PASSWORD`. `npm run dev` also runs the API and a local Postgres database (kept in `.netlify/db`) and applies the migrations to it, so there's nothing else to install. To start the local database from scratch, stop the server and delete `.netlify/db`.

```bash
npm run typecheck  # TypeScript, shop + admin + API
npm run build      # typecheck + production build into dist/
```

## Stack

| Layer | Used for |
| --- | --- |
| **Bootstrap 5.3** (SCSS) + **React-Bootstrap** | Grid and layout, theme (`src/styles/_tokens.scss` overrides Bootstrap's Sass variables), Offcanvas, Modal, Accordion, Tabs, Nav pills, Table, Forms with validation, Toast, Breadcrumb, Alert, Spinner, utility classes |
| React 19 + TypeScript | Components, pages, cart state (`src/state/store.tsx`) |
| React Router (HashRouter) | Page routing; no server rewrites needed |
| Netlify Functions + Netlify Database (`@netlify/database`) | The API and the Postgres database |
| Stripe Checkout (REST, no SDK) | Payment sandbox |
| Three.js + React Three Fiber + Drei | 3D zero-gravity hero (`src/three/HeroField.tsx`) |
| Matter.js | "Take the label apart" on Home, loaded only when you press the button |
| Recharts | Admin dashboard and Reports charts |
| Motion (Framer Motion) | Page crossfade, add-to-cart feedback, drawers, shop grid re-flow, the Gac Fruit 101 scroll moment |

## Interactions to show

- **Scrolling (Home, Shop, Gac Fruit 101, Recipes, Farm-to-Bottle, Rewards, About, Help):** each section eases in once as it arrives, its cards one after another. Headline numbers count up and comparison bars grow. Cart, checkout and sign-in stay still.
- **Hover (mouse):** cards lift slightly and their product art zooms in a little; arrow links nudge their arrow.
- **Home hero:** drag and fling the 3D Gac fruit, bottles and seeds; click empty space for a shockwave; flip **Gravity** to drop everything, flip it back to float. The scene drifts for a few seconds and then comes to rest on its own.
- **Find your routine (Home):** three taps (goal, format, budget) pick three products and mark the ones that fit.
- **Take the label apart (Home):** a still nutrition label with six facts. **Take it apart** drops the rows with physics so you can drag them; **Put it back** reassembles it.
- **Product cards:** hover for a moment and a **benefits card** pops up over the image, its lines rising one after another with ticks that draw themselves; the image behind swaps to the second photo (or a close-up of the pack). Keyboard focus shows it too. On phones, tap the leaf button to open it over the whole card and **Close** to put it away. Quick add sits in the corner.
- **Shop:** category pills, goal/price/format filters and sorting re-flow the grid; active filters show as chips with **Clear all**. Prices and stock come live from the database.
- **Product page:** four gallery views (the product photos, label with ingredients, inside the fruit, in use), pack sizes change the price, and a sticky add bar appears on phones. The serum, sunscreen and moisturiser are real photoshoot pictures (front and close-up); the other products use AI images, marked as such under the gallery.
- **Add to cart:** the button settles with a tick that draws itself, turns to "Added", a small dot flies to the cart and the mini cart opens. You can't add more than is in stock.
- **Cart:** remove an item and use **Undo** in the message. Voucher codes `RUVIA10` (10% off) and `PERLIS15` (15% off orders over RM 50) are checked by the store. Free delivery from RM 80.
- **Checkout:** leave a field to see its error, or submit empty to see the summary at the top. Pick FPX, card or GrabPay; **Pay** saves the order and opens the payment step: Stripe's test page, or the Ruvia test gateway (**Approve** or **Decline**). Declining keeps the cart so you can try again.
- **Order confirmation:** the paid order from the database, with points earned. A bank payment still going through shows as pending with **Check again**.
- **Log in / Create an account:** real accounts (50 welcome points). Guest orders made with the same email join the new account.
- **My Account:** points, order tracking from the order's real status (Ordered, Packed, Shipped, Delivered), order history and **Buy again**.
- **Gac Fruit 101:** keep scrolling in "Take one apart" to separate the rind, aril and seeds (on phones and with reduced motion the three parts show side by side).
- **Recipes:** tick off method steps; Shop the Recipe adds only the items you keep ticked.
- **Farm-to-Bottle:** any batch code (e.g. `RV-2611`) shows a sample traceability timeline; "Scan QR" simulates a scan.
- **Membership:** the member card tilts slightly with a sheen on hover; the lucky-draw countdown updates once a minute.

## Ruvia Admin

A responsive back office at `/admin.html` where staff create, view, edit and delete the store's records in the database. The requirements are in the team Doc "Ruvia Admin Dashboard: Requirements".

- **Sign in:** the four starting accounts are `zaim@`, `afeef@`, `amirul@` and `syafiq@ruvia.my`, with `ADMIN_SEED_PASSWORD` the first time. A staff email on the shop's **Log in** page opens the admin signed in.
- **Roles:** Super Admin (Zaim), Product Manager (Afeef), Marketing (Amirul) and Order / Support (Syafiq). Each role sees only its sidebar items and buttons, and the API refuses anything the role can't do.
- **Two people at once:** each record has a version. If someone else saved it first, your save is refused, the latest data loads and a message says so.
- **Sidebar:** fixed at 1440 px (the arrow shrinks it to an icon rail), an icon rail at 820 px that expands over the page, and a drawer from the menu button on phones. Badges count orders to action, reviews waiting and low stock.
- **Dashboard:** revenue, orders, new customers and average order value against the period before; sales chart; sales by category; orders to action; low stock; reviews waiting; recent orders; top products. One date range drives every widget.
- **14 screens:** Dashboard, Reports, Products, Categories, Inventory, Orders, Customers, Reviews, Vouchers, Lucky draw, Content, Admin users, Activity log, Settings.
- **Same pattern everywhere:** search, filters, sort, 10/25/50 rows, column picker, CSV export, bulk actions, a confirm dialog before anything destructive, and an **Undo** toast after deletes.
- **Rules worth showing:** products are archived before they can be deleted; orders are never deleted, only cancelled with a reason; stock changes only through adjustments; a used voucher can only change its end date and limit; deleting a customer removes their personal data but keeps their orders; there's always one active Super Admin.
- **Shop orders:** pay for an order on the shop and it appears in Orders marked "From shop", with the delivery address and payment; its stock, voucher use and the customer's points are already counted. New orders are announced when you come back to the tab.
- **Admin users:** add a staff member, **Set password**, then **Mark invite accepted**. Everyone can **Change password** from the account menu.
- **Settings:** delivery fees (the shop uses them straight away), **Demo states** for loading and error states, and **Sample data** to remove or add back the demo records.

## Swap in your own content

| What | Where |
| --- | --- |
| Logo mark | `GacMark` in `src/components/Icons.tsx` |
| Tagline ("Grown in Perlis. Made to glow.") | `src/pages/Home.tsx` |
| Prices, stock, vouchers, delivery fees | Ruvia Admin (the starting values are in `src/data/products.ts` and `src/admin/seed.ts`) |
| Product descriptions, benefits, pack sizes | `src/data/products.ts` (names, prices and descriptions can also be edited in the admin) |
| Product photos | `src/assets/products` (square WebP, 540 and up to 1080 px) and the list in `src/data/photos.ts`; a product without photos shows its drawn pack |
| A new or reworded product for a store that's already running | Change `src/data/products.ts`, then list it in `ADDED_LATER` (new, with opening stock) or `REWORDED` (with its old wording) in `netlify/functions/api/seed.ts`. The API applies each change to the database once and logs it as System; reworded fields that staff already edited are kept |
| Recipes | `src/data/recipes.ts` |
| Team photos | `src/pages/About.tsx` (currently initials) |
| Halal / myGAP logos, contact details, policies | `src/components/Footer.tsx`, `src/pages/Help.tsx` |
| Colours, fonts, radius, spacing | `src/styles/_tokens.scss` |

Product-page reviews, lucky-draw winner names, contact details and policies are still samples or placeholders, and are labelled so on the pages.

## Known limits

- No emails are sent (no order receipts, password resets or staff invites). Password resets go through a Super Admin or the Help page.
- Email addresses aren't verified; a new account can be opened for an email that has guest orders, and it takes over those orders.
- Sign-in attempts aren't rate-limited.
- Refunds in the admin change the order status only.

## Accessibility and performance

- Respects the operating system's **reduced motion** setting: no 3D drift, no fly-to-cart, no scroll-linked moments, and the benefits card appears without moving; everything stays usable.
- Nothing moves by itself for more than 5 seconds: the 3D hero comes to rest, and countdowns update once a minute.
- The 3D scene pauses when it scrolls out of view or the tab is hidden, caps its resolution at 1.5× and lowers it on slower devices.
- Keyboard focus is visible, forms have labels and error messages, colours meet contrast for text. Product benefits are read out with the product name.

## Folder layout

```
src/
  components/   shared UI: header, footer, buttons, product cards, overlays, product art
  pages/        one file per page (15 + not found)
  three/        3D hero scene and physics
  data/         starting catalogue, recipes, staff, live catalogue, pricing rules
  state/        cart, accounts, toasts
  lib/          API client, motion helpers
  admin/        Ruvia Admin: data, roles, shared list/form kit, layout, pages/
  styles/       Bootstrap theme + custom SCSS
  assets/fonts  Unbounded and Onest (SIL Open Font License)
netlify/
  functions/api/          the API (shop, admin, payments, auth, seeding)
  database/migrations/    the database schema
netlify.toml              build and deploy settings
.env.example              environment variables
```
