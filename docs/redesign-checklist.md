# Ruvia website redesign checklist

> Copied from the team's Claude Doc on 24 Nov 2026: https://claude.ai/artifact/295USoNoYCDVCr7sP4k3VC
>
> The Doc is the main copy. Claude Code ticks items here as they ship; tick the same items in the Doc.
>
> Tags: **P1** do first, **P2** next, **P3** polish.

## Summary

Ruvia should feel calmer, smaller and clearer: one big interactive moment (the 3D hero), motion only where it answers a shopper's action, a tighter type scale, and one action colour.

The current build turns everything up at once. Page changes take about 2.3 seconds, section headings are 53 px in a very wide font, and cards barely separate from the page (1.08:1). The award-level sites reviewed below do the opposite: quiet layouts, product first, and motion that confirms what the user just did.

The three moves that matter most:

1. **Motion budget.** Keep the hero physics and action feedback; cut ambient and decorative motion; page changes under 400 ms.
2. **Scale.** Shrink headings by about 40% and section spacing by half, so Home drops from 11.4 to about 7 screens.
3. **Colour.** Direction A, chosen on 24 Nov: light pages, one red for actions, products on neutral ground, and the dark 3D hero on Home only.

How to use this checklist: tick each item as it ships. Tags: **P1** = do first (biggest impact), **P2** = next, **P3** = polish.

## From the design critique

The earlier critique raised four problems. Each has fixes in this checklist; the last column says where.

| Problem | What was measured | Fix | Section |
| --- | --- | --- | --- |
| Animation feels forced | 2.3 s page change; on Home 7 tilt cards, 15 magnetic buttons, 14 line-mask headings, 28 cursor labels | 200–250 ms crossfade; remove the cursor, magnetic pull, tilt and line masks | Motion, Global components |
| Scale too big | Hero 81 px, page title 78 px, section heading 53 px; 144 px section padding; Home 11.4 screens | New type scale; 64–96 px padding; Home at most 7 screens | Foundations, Home page |
| "Take the label apart" is clutter | 13 pieces that drift and spin at rest and scatter from the cursor | A still, readable six-fact label that comes apart only on a button press | Home page |
| Colour | Cards 1.08:1 against the page; main button 3.18:1; orange next to crimson | Direction A, one action red, bordered cards, glows removed | Foundations |

## What award-level sites do

The shops these galleries feature are quiet: large type on muted, mostly light colour, products and prices early, and motion limited to transitions and the odd scroll animation. Of 9 shop and health sites in the Ecommerce, Food & Drink and Health filters, 7 are tagged Large Type, 6 Muted, none Dark, and none Hover effects.

(Chart in the Doc: gallery tag counts across those 9 sites. Look tags: Large Type 7, Minimal 6, Clean 6, Muted 6, Typographic 4, Editorial 3, 3D 3, Light 3, Pastel 2, Gradient 2, Geometric 2, Dark 0. Motion tags: Transitions 2, Scrolling Animation 2, GSAP 1, Lenis 1, Hover effects 0.)

Look tags cluster at the top and motion tags at the bottom: in these galleries, shops stand out through type and colour, not movement.

About the four galleries:

- [godly.website](https://godly.website) now redirects to [recent.design](https://recent.design/websites), so they are one source. Its Websites section filters by Ecommerce, Food & Drink and Health.
- [jiro.build](https://jiro.build) is a library of 1,543+ landing-page templates and AI-builder prompts, not live client sites. Its e-commerce and wellness templates show patterns, not proven shops.
- [designbookmark.com](https://designbookmark.com) is a directory of 2,868 design tools; it has no brand-site gallery to learn from.

**Sites worth studying**

| Site | Gallery tags | What to take for Ruvia |
| --- | --- | --- |
| [Postevand](https://recent.design/i/hmkhq8t-postevand) | Food & Drink; light, muted, large type, 3D illustration | Plain product rows with price per pack on the homepage; the brand's impact story gets its own nav item. |
| [Lovi](https://recent.design/i/inc3y3k-lovi) | Health; light, pastel, large type, transitions | A science-backed one-line promise, and product cards with "from" price and a fit score. |
| [Fidèle](https://recent.design/i/ukagqeu-fidele) | Ecommerce; typographic, editorial, muted | An honest card grid (image, title, maker, price) and a Journal beside the shop, like Ruvia's recipes. |
| [Becane Paris](https://recent.design/i/1s74lok-becane-paris) | Ecommerce; minimal, large type, transitions | Counted nav ("Shop 27", "Stories 04") that shows catalogue size at a glance. |
| [Vitra chair finder](https://recent.design/i/426udpb-vitra-office-chair-finder) | Ecommerce; light, interactive, transitions | A short questionnaire that recommends a product: a model for "Find your routine". |
| [Silo](https://recent.design/i/chfdsc3-silo) | Ecommerce; minimal, 3D, GSAP, Lenis | A product configurator in place of a catalogue; the one site here using smooth-scroll libraries. |
| [Hims & Hers](https://recent.design/i/mrc3jcj-him-hers), [Superpower](https://recent.design/i/atj1h6z-superpower) | Health; large type, scrolling animation | Scroll animation kept to story sections, not product lists. |
| [Icebug](https://recent.design/i/xa3v96i-icebug) | Ecommerce; editorial, dark, earthy | The only dark shop in the sample: dark works when imagery carries the colour. |

**Patterns to borrow**

1. Product and price visible early on the homepage, not after a long story.
2. One display typeface used big, but only for a few headlines; everything else is a calm text face.
3. Muted or light base with one accent; colour comes from product imagery.
4. Editorial content (journal, impact, recipes) in its own section, linked from the nav.
5. A guided finder or quiz for shoppers who don't know what to buy.
6. Motion as transitions between states, not decoration.

**Patterns to avoid**

1. A 3D showroom or exploded view that hides price and add-to-cart behind interaction, as in Jiro's [Ashford watch template](https://jiro.build/templates/e-commerce/watch-store-landing-page-ashford).
2. Long scroll-driven storytelling with no buy path, as on [Augen](https://recent.design/i/erz4438-augen) (GSAP and Lenis, no prices or cart).
3. Autoplaying video heroes and marquees that push products below the fold.

## Motion that works for e-commerce

Motion earns its place on a shop when it answers something the shopper did or explains what changed, and it finishes in 100–400 ms. One showpiece per site is enough; everything else should feel instant.

**Rules from the research**

- Most UI animation should last 100–500 ms; at 500 ms it "starts to feel like a real drag", and frequent animations should be shorter ([NN/g](https://www.nngroup.com/articles/animation-duration/)).
- Entering takes a little longer than leaving: a panel can take 300 ms to appear and 200–250 ms to go ([NN/g](https://www.nngroup.com/articles/animation-duration/)).
- Don't change scroll speed or direction for content people need. Scrolljacking disorients most users, should be avoided on mobile and never hold important text ([NN/g](https://www.nngroup.com/articles/scrolljacking-101/)).
- Fade-on-scroll must finish within 400 ms, run once, and animate one element type at a time; slower fades get scrolled past ([NN/g](https://www.nngroup.com/articles/scroll-fading-101/)).
- Anything that moves by itself for more than 5 seconds next to other content needs a pause or stop control ([WCAG 2.2.2](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html)).
- Motion triggered by interaction must be switchable off; honour the OS reduce-motion setting ([WCAG 2.3.3](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html)).
- On product lists, the hover that helps is more product: give each card at least 3 images, with visible indicators on mobile ([Baymard](https://baymard.com/blog/secondary-hover-information)).

**Timing for Ruvia**

| Interaction | Duration | Easing | Where |
| --- | --- | --- | --- |
| Press, toggle, checkbox | 100 ms | ease-out | Filters, gravity switch, pack size |
| Hover colour or underline | 150 ms | ease-out | Links, buttons, nav |
| Add-to-cart confirmation | 200–300 ms | ease-out | Button turns to "Added", cart count bumps |
| Drawer or modal in / out | 300 ms / 200 ms | ease-out / ease-in | Mini cart, filters, search |
| Page change | 200–250 ms crossfade | ease-in-out | Every route |
| Grid reorder after filtering | 300 ms | ease-out | Shop, Recipes |
| Section entrance (once, 16 px rise, 60 ms stagger) | 450 ms | ease-out | Every section on showcase pages; cart, checkout and sign-in stay still |
| Card hover lift (3 px) and art zoom (104%) | 250 / 400 ms | ease-out | Product, category, bundle, quiz and recipe cards |
| Count-up and bar growth (once) | 800 ms | ease-out | Review score, nutrient comparisons, rating bars |
| Showpiece | User-driven | Physics | 3D hero on Home |

**Keep**

- 3D zero-gravity hero with the gravity switch: the one showpiece, Home only, moved by the user.
- Add-to-cart feedback: button morph, count bump, mini cart. Shorten the flying dot from 750 ms to about 400 ms.
- Grid reflow when filters change, gallery crossfade on the product page, payment options expanding at checkout.
- Recipe step ticks, the order confirmation check mark, the live tracking map.

**Cut**

- Two-layer curtain between pages (about 2.3 s per click).
- Custom cursor, cursor labels and magnetic buttons.
- 3D tilt and glare on product, bundle, team and promo cards.
- Line-by-line rise on every section heading.
- Header marquee, animated film grain, spinning fruit on About.
- Word-by-word fading statement paragraph.
- Pinned sideways scrolling on Home categories and the Farm journey.
- Colour scrub on the Rewards band and the parallax footer word.

**Add**

- Second image on product-card hover (label or ingredients), with dots shown on mobile.
- Price tween when pack size or quantity changes.
- An "Undo" link in the remove-from-cart toast.

**Motion layer (added 24 Nov 2026, after review)**

The first pass removed too much: Home was left with one animation and felt static. Ruvia should feel calm but alive: things ease in once as they arrive and respond when the shopper points at or presses them. Nothing loops and nothing follows the cursor.

- [x] **P1** Section entrances on showcase pages: each block fades in and rises 16 px once (450 ms), blocks that arrive together 60 ms apart (`src/lib/entrances.ts`, `src/styles/_motion.scss`).
- [x] **P1** Hero on load: the two headline lines, intro, buttons and bestseller card ease in one after another; first line starts at once.
- [x] **P1** Card hover: product, category, bundle, quiz and recipe cards lift 3 px with a soft shadow; the product art zooms to 104%.
- [x] **P2** Headline numbers count up once (review score, 70× and 10× comparisons); comparison and rating bars grow from the left.
- [x] **P2** Add to cart: the button settles in 300 ms and the tick draws itself.
- [x] **P2** Arrow links ("Shop all 14 products →") nudge their arrow 3 px on hover.
- [x] **P1** Cart, checkout, confirmation, sign-in and account stay still; reduced motion turns all of this off.

## Theme, round 2: warm and connected (24 Nov 2026)

The light pass left Home flat (one grey-beige surface, colour only in the product art) and the near-black hero shared no colour with the shop under it. Research (Ghia, Graza, Glow Recipe, 2026 colour trends): use a deep brand colour for both the text and the dark areas, warm the neutral, and give Home a rhythm of colour bands. Full research, previews and contrast table: the "Theme, round 2" section of the shared Doc.

Chosen: **B. Gac colour bands.**

- [x] **P1** Choose A, B or C: B.
- [x] **P1** Tokens: pith cream page #FBF4EC, warm white cards #FFFBF7, line #EADBCB, maroon ink #3A0E14, muted #7A5A54, warm stone #F3E7DB; the dark scope is maroon #2B0A0F.
- [x] **P1** Hero: maroon with a soft red glow behind the fruit; main button cream with maroon text.
- [x] **P1** Band classes (`.band-apricot`, `.band-orange`, `.band-dark`) on Home: apricot categories, orange Find your routine, dark Take the label apart.
- [x] **P2** Rewards stays a rounded red block on cream, so red never sits directly on the maroon footer.
- [x] **P2** CLAUDE.md colour rules updated.
- [ ] **P2** Update the Figma file to the new tokens.
- [x] **P2** Every page checked at 1440 px and Home at 390 px; Shop, Product and Cart stay on cream with no bands.

## Foundations

Settle colour, type and spacing first: every page uses these tokens, so changing them fixes most of the "too big" and "too much" feeling at once.

**Colour**

- [x] **P1** Direction chosen on 24 Nov 2026: **A**, light pages with a dark 3D hero on Home only. Option B (dark neutral) is dropped.
- [x] **P1** One action colour (Ruvia red) for primary buttons, selected states and the cart count. Orange leaves the interface and stays inside product art.
- [x] **P1** Cards separate from the page by fill and a visible edge: white cards on the off-white page are only 1.1:1, so every card gets the 1 px line border (now 1.08:1 with no border).
- [x] **P1** Primary button: label at least 4.5:1, button at least 3:1 against the page (now 3.18:1).
- [x] **P2** Remove decorative glow: button shadows, light pools, the cursor-following light on product frames. Keep glow only in the 3D hero.
- [x] **P2** Neutral product backgrounds (stone or white) so red and orange packs stand out.
- [x] **P2** Green only for success and in-stock; amber only for warnings and the health disclaimer.
- [x] **P3** Remove the film-grain overlay.

**Tokens for direction A (chosen)**

| Token | Hex | Use | Contrast |
| --- | --- | --- | --- |
| Page | #F5F4F1 | Page background | — |
| Card | #FFFFFF | Cards, panels, drawers | Edge #E3DFD8 |
| Ink | #1C1715 | Headings and body text | 16.1:1 on page |
| Muted | #6A625B | Secondary text, captions | 5.4:1 on page |
| Ruvia red | #C0122C | Primary buttons, selected states | White label 6.2:1 |
| Leaf | #2F6B3E | Success, in stock, Halal badge | 5.8:1 on page |
| Hero dark | #14100F | Home hero and footer only | — |

**Applying direction A**

The site was built dark, so switching needs more than new token values. Counts below are from the current source.

- [x] **P1** Switch Bootstrap to light: `data-bs-theme="light"` on the page, and `data-bs-theme="dark"` only on the Home hero and the footer. Change the browser theme colour from #130a09 to #F5F4F1.
- [x] **P1** Name tokens by role (page, card, line, ink, muted, action, success, hero-dark) in `_tokens.scss`, so each colour is picked by what it does.
- [x] **P1** Replace hard-coded colours with those tokens: 133 in the SCSS files and 107 in components. The 3D hero (34 of them) stays dark and can keep its own; start with panels, cards and page art.
- [x] **P1** Swap the colour classes: `text-pith` (19 uses) to ink, `text-leaf` (11) to the success green, `text-muted-2` (108) to the new muted. Take `text-rind` (15) off text entirely: orange on the light page is 2.1:1.
- [x] **P1** Header: light text over the dark hero, then the light header with dark text once the hero is scrolled past (one 200 ms change). Other pages start with the light header.
- [x] **P2** Flatten the tinted panels (points, bundle offer, lucky draw, register) into white cards with a 1 px line border. The member card can stay dark as a card object.
- [x] **P2** Check every product pack and illustration (ProductVisual, GacFruitArt, RecipeArt) on the stone background; remove glows and dark shadows drawn for a dark page.
- [x] **P2** A clean edge between the dark hero and the light page, not a long gradient fade.
- [x] **P2** Focus ring visible on both: ink with a white gap on light pages, white on the dark hero.
- [ ] **P3** Update the Figma file to the light tokens so the design and the site match.

**Type**

| Element | Now (1440 px wide) | New |
| --- | --- | --- |
| Home hero headline | 81 px | 56–64 px |
| Page title (Shop, Cart, product name) | 78 px | 40–44 px |
| Section heading | 53 px | 28–32 px |
| Statement paragraph | 50 px | 24–28 px, normal text |
| Card title | 17 px | 16–17 px semibold |
| Body | 16 px | 16–17 px |

- [x] **P1** Apply the scale above (each step about 1.25× the last).
- [x] **P1** Unbounded only for the hero headline and page titles; section headings in Onest semibold. Or swap Unbounded for a narrower display face.
- [x] **P2** No heading wraps past two lines at desktop width.
- [x] **P2** Body text 60–75 characters per line.

**Spacing and shape**

- [x] **P1** Section padding from 144 px to 64–96 px on desktop and 48–64 px on mobile.
- [x] **P1** Home at most 7 screens tall (now 11.4); Gac Fruit 101 at most 6 (now 8.7).
- [x] **P2** 8 px spacing grid; card padding 16 px (mobile) and 24 px (desktop).
- [x] **P2** Radius by role: buttons and chips fully round, cards 16 px, images 12 px, panels 20 px.

**Imagery**

- [x] **P2** Three images per product (front, label or ingredients, in use) for the card hover and the product gallery.
- [x] **P3** Swap illustrations for real product photos when the group has them. (Real photos for the serum, sunscreen and moisturiser; AI images for the rest, marked under the gallery.)

## Global components

These appear on every page, so each fix here applies 15 times.

**Page transitions**

- [x] **P1** Replace the two-layer orange and crimson curtain (about 2.3 s per page change) with a 200–250 ms crossfade, and a 12 px rise on the incoming page.
- [x] **P1** Remove the per-page heading line-mask delay (0.45–0.5 s) after navigation. The title should already be readable when the page appears.
- [x] **P2** Keep the scroll position on Back. Scroll to top only on a new page.

**Cursor and hover**

- [x] **P1** Remove the custom cursor and the labelled cursor states (28 on Home). Use the system cursor; show hover with colour, underline or image change.
- [x] **P1** Remove the magnetic pull from all buttons (15 on Home). A button that moves while you aim at it is harder to click.
- [x] **P2** Button hover: background shift within 100–150 ms; press: scale 0.98. Nothing else.

**Header and announcement bar**

- [x] **P1** Keep the header fixed and visible. Hide-on-scroll makes it jump when people scroll back up to reach the cart.
- [x] **P2** Shrink the header from tall to compact after the hero (one change, about 200 ms), not on every scroll.
- [x] **P2** Count next to nav items, as Becane Paris does ("Shop 14", "Recipes 6").
- [x] **P2** Announcement bar: one static message (free delivery from RM 80). If it rotates, add a pause control (WCAG 2.2.2).
- [x] **P3** Cart count change: a single 150 ms bump, no glow.

**Product card**

- [x] **P1** Remove the 3D tilt (7 cards on Home). Cards stay flat.
- [x] **P1** On hover, swap to the second image (label or in use) in about 250 ms. On touch, show dots or a swipe for the extra images (Baymard).
- [x] **P1** Fixed card order: image, name, one-line benefit, price, rating. The same on Home, Shop, Cart and Recipes.
- [x] **P2** Quick add appears on hover (desktop) and is always visible as a small button on mobile.
- [x] **P2** Show "from RM x" when a product has pack sizes, as Lovi does.

**Cart feedback**

- [x] **P1** Fly-to-cart dot: at most 400 ms, no glow trail. Or drop it and only open the mini cart.
- [x] **P2** Mini cart slides in at 250 ms and closes at 200 ms.
- [x] **P2** Toasts for add and remove with an Undo action, auto-hide after 5 s, pause on hover.

**Footer**

- [x] **P2** Remove the parallax on the large footer wordmark; keep it static and smaller.
- [x] **P3** Group footer links into four columns: Shop, Learn, Help, Company.

## Home page

Home has ten sections and runs 11.4 screens. Products appear only in section four. The target is about 7 screens, with products in the first two.

**New section order**

| # | Now | New | Change |
| --- | --- | --- | --- |
| 1 | 3D hero | 3D hero | Shorter load, price and "Shop" visible |
| 2 | Statement (scroll-lit words) | Bestsellers | Moved up from 4 |
| 3 | Category rail (pinned) | Shop by category | Plain 5-tile grid |
| 4 | Bestsellers | Find your routine | New: a 3-question quiz |
| 5 | Take the label apart | Bundles | Moved up |
| 6 | Bundles | Take the label apart | Redesigned, see below |
| 7 | Trace your batch | Trace your batch | Unchanged, smaller |
| 8 | Cook with Gac | Cook with Gac | No parallax |
| 9 | Reviews | Reviews | Unchanged |
| 10 | Rewards (colour scrub) | Rewards | Static colour |

**Hero**

- [x] **P1** Keep the 3D physics field: it is the one signature moment and it doesn't block anything.
- [x] **P1** Headline ready in 0.3 s or less (now 0.7 s delay plus line masks).
- [x] **P1** Show two buttons, "Shop bestsellers" and "What is Gac?", plus one product with its price above the fold.
- [x] **P2** Keep the "Drag the fruit" hint visible and outside the drag area; hide it after the first drag.
- [x] **P2** On mobile, show a still render or a lighter scene (fewer bodies, no shadows).

**Statement**

- [x] **P1** Remove the scroll-lit word effect. Merge the sentence into the hero subheading or a short intro under it, as normal text.

**Shop by category**

- [x] **P1** Replace the pinned horizontal rail with a five-tile grid (two rows on mobile). No pinning on Home.
- [x] **P2** Each tile shows the category name, item count and one product image.

**Find your routine (new)**

- [x] **P2** Three taps: goal (skin, energy, immunity, cooking), format (drink, capsule, oil, cream), budget. Results show 3 products with a "fits you" tag, as Lovi and Vitra do.

**Take the label apart**

- [x] **P1** Redesign it as a literal nutrition label with the six strongest facts already on the site: 70× lycopene, 10× beta-carotene, 97% of nutrients kept, vitamin E, Halal ingredients, myGAP-certified farm. Move the other seven pills (vitamin C, zinc, dairy-free and so on) to the product pages they describe.
- [x] **P1** Pieces start upright and still, with no idle drift. "Take it apart" drops them; "Put it back" reassembles the label.
- [x] **P1** Each fact is readable without interaction (a plain list beside it, or the assembled label itself).
- [x] **P2** Move it below Bundles, or move it to Gac Fruit 101 and link to it from Home.

**Other sections**

- [x] **P2** Bundles: show the saving in RM, not only a percentage.
- [x] **P2** Recipes: remove image parallax; three cards in a row.
- [x] **P2** Rewards: remove the scroll-scrubbed background colour change; use one fixed dark or red block.
- [x] **P3** Reviews: show 3 reviews with product names; mark them as samples.

## Shop and product page

The shop already has the right parts: category pills, filters in a side panel (an offcanvas on mobile), sorting and an animated grid. Most fixes here are size and timing.

**Shop**

- [x] **P1** Page title at 40–44 px with the product count beside it ("Shop · 14 products").
- [x] **P1** Grid re-flow on filter change: 250–300 ms, opacity and position only. No spring overshoot on the category pill (now stiffness 400, damping 34; use a tween).
- [x] **P1** Show active filters as removable chips above the grid, with "Clear all".
- [x] **P2** Four columns at 1440 px, three at 1024, two on mobile. Keep one card style throughout.
- [x] **P2** Benefit tag on each card ("Skin", "Energy", "Kitchen") from the existing goal data.
- [x] **P2** Empty result: keep the message and add a "Clear filters" button.
- [x] **P3** Price filter as two preset ranges or a dual slider; one maximum slider is fine for the mockup.

**Product page**

- [x] **P1** Product name at 32–40 px; price at 24–28 px (now 38 px). Price, pack size and the add button visible without scrolling at 1440×900 and 390×844.
- [x] **P1** Gallery: at least 3 real views (front, label, in use) with thumbnails; swipe on mobile. Image change is a 200 ms crossfade.
- [x] **P1** Price change on pack select: a quick number crossfade (150 ms), not a 12 px slide.
- [x] **P1** Sticky add-to-cart bar on mobile once the main button scrolls out of view.
- [x] **P2** Delivery, Halal and returns info as three short lines under the button.
- [x] **P2** Tabs (Description, Benefits, How to use, Ingredients): keep them, and show Ingredients open by default on supplements and skincare.
- [ ] **P2** "Pairs well with" add-on: one tick box with the combined price; show the saving.
- [x] **P2** Reviews summary: the 4.8 at 32 px, not 56 px; rating bars and 3 reviews, then "See all".
- [x] **P3** Health disclaimer on supplements in a small amber note near Benefits.

## Cart and checkout

This is where people decide to pay, so motion here should only confirm what happened. Nothing should move that the shopper didn't touch.

**Cart**

- [x] **P1** Remove the magnetic effect from "Secure checkout". It is the most important button on the site.
- [x] **P1** Row removal: 250 ms height collapse with a fade (now 450 ms plus an 80 px slide), then a toast with Undo.
- [x] **P1** Total change: crossfade the number in 150 ms (now a 1.08× scale pulse).
- [x] **P2** Page title "Your cart (3)" at 32–40 px; no line-mask reveal.
- [x] **P2** Show free-delivery progress as one line with a thin bar: "RM 12 more for free delivery".
- [x] **P2** Empty cart: show the fruit art without the 0.5 s delayed spin, plus two buttons and 4 products.
- [x] **P3** "Complete your routine": 4 products that match what is in the cart, not the first 4 in the list.

**Checkout**

- [x] **P1** Keep the three steps (Cart, Details and payment, Confirmation) and show them at the top on mobile too.
- [x] **P1** Payment method panels open in 200–250 ms (now 400 ms).
- [x] **P1** Inline errors on blur, a summary at the top on submit, and focus moves to the first error.
- [x] **P1** Remove the magnetic effect from "Place order". Show a spinner and "Processing…" in the button, and keep it disabled.
- [x] **P2** Order summary collapses into a "Show summary · RM 86.00" bar on mobile.
- [x] **P2** Use the right keyboard per field: inputmode numeric for card number and postcode, tel for phone, email for email.
- [x] **P2** Keep the test-card notice (4242 4242 4242 4242) visible near the card fields.

**Confirmation**

- [x] **P2** Show the tick and "Your order is confirmed" together within 0.4 s (now 0.6–1.0 s of delays and a springy scale).
- [x] **P2** Order number, total, delivery date and address in one summary block.
- [x] **P3** Tracking bar fills without the 1.4 s delay.

## Content pages

These pages tell the Gac story and can carry a little more motion than the shop, but each page gets at most one scroll-driven moment.

**Gac Fruit 101**

- [x] **P1** Keep "Take one apart" (rind, aril, seeds separating) as this page's one scroll moment. Shorten it from about 2.6 screens of scrolling to about 1.5.
- [x] **P1** On mobile and with reduced motion, show the three parts side by side with labels, no scroll link.
- [x] **P1** Remove the 1.4 s spinning entrance on the hero fruit (rotate −30°, scale 0.7); fade it in under 300 ms.
- [x] **P2** Remove the tilt on the "Outside, Inside, Seeds" cards.
- [x] **P2** Page at most 6 screens (now 8.7). Merge the fact list and the nutrient section.
- [x] **P2** End with "Shop products made from the aril" and three product cards.

**Farm-to-Bottle**

- [x] **P1** Replace the pinned, scrubbed horizontal journey with a plain six-step row (cards that wrap on mobile) or a native horizontal scroller with arrows. Silo and Becane Paris show product journeys without pinning.
- [x] **P1** Keep the batch-code lookup and the traceability timeline: it is the page's real feature. Put the input near the top.
- [x] **P2** "Scan QR" modal opens in 200–250 ms; show a still QR frame, not a looping scan line.

**Recipes and recipe page**

- [x] **P2** Recipe pills: tween, not a spring.
- [x] **P2** Recipe hero: remove the parallax image (now 120% height, 0.1 speed).
- [x] **P2** Keep tick-off steps and Shop the Recipe; show the ticked-item total on the button ("Add 3 items · RM 54").
- [x] **P3** Show time, servings and difficulty on each card.

**Membership (Rewards)**

- [x] **P2** Member card: tilt limited to 4° (now 14°), holographic sheen only on hover, and no cursor label.
- [x] **P2** Countdown: update once a minute instead of every second, or show the draw date. A clock ticking every second next to the content counts as moving content.
- [ ] **P2** Tiers as a three-column comparison table.

**About**

- [x] **P1** Stop the fruit that rotates forever (a 60 s loop): keep it still.
- [x] **P2** Remove the scroll-lit words and the parallax and tilt on team cards.
- [x] **P2** Team cards: name, role, one line each. Use photos when the group has them.

**Help, Account and Login**

- [x] **P2** Help: search field at the top, FAQs as an accordion, shipping table, contact block. Section headings in Onest semibold, no line masks.
- [x] **P2** Account: courier map pin pulse stops after 3 cycles, or only on the active order.
- [x] **P3** Login: keep "Use the demo account"; put it under the form as a secondary button.

## Accessibility, performance and QA

Run these checks after each round of changes, and before the presentation.

**Motion and scrolling**

- [x] **P1** Remove Lenis weighted scrolling and use the browser's own scroll. Smooth-scroll libraries change scroll speed, which the motion rules above rule out.
- [x] **P1** With the system's reduce-motion setting on, every effect has a still version: no 3D drift, no pinning, no fly-to-cart, fades only.
- [x] **P1** Anything that moves or updates by itself for more than 5 s (hero drift, marquees, a rotating announcement, the per-second countdown) stops on its own or has a pause button (WCAG 2.2.2).
- [x] **P2** Every effect has an end state reachable without scrolling or dragging: the playground's "Take it apart" and "Put it back" buttons, and the 101 parts list.

**Keyboard, screen reader and touch**

- [ ] **P1** Tab through Home, Shop, Product, Cart and Checkout: focus is always visible, in a logical order, and never lost behind the header.
- [x] **P1** Mini cart, search, filters and modals trap focus while open, close on Escape, and return focus to the button that opened them.
- [x] **P1** The 3D hero and the playground have an aria-label, and their content is repeated as text.
- [x] **P2** Add and remove actions are announced (toast in an aria-live region).
- [x] **P2** Touch targets at least 24×24 px (WCAG 2.5.8), 44 px for primary buttons and quantity steppers.

**Colour and text**

- [x] **P1** Check the new tokens: text 4.5:1, large text and UI parts 3:1, including muted text on cards and the button on the page.
- [x] **P2** No information by colour alone: stock, errors and selected filters also use an icon or text.
- [x] **P2** Page still works at 200% zoom and 320 px width without sideways scrolling.

**Performance**

- [x] **P1** Load the 3D hero and Matter.js only on the pages that use them, after the first paint; show a still image until ready.
- [ ] **P1** Lighthouse on Home and Product (mobile): Performance 80 or higher, Accessibility 95 or higher, largest content paint under 2.5 s, layout shift under 0.1.
- [x] **P2** Pause 3D and physics when off-screen or when the tab is hidden; cap the pixel ratio at 1.5.
- [ ] **P2** Subset the fonts to Latin and preload only the two weights used above the fold.
- [x] **P3** Check the one-file build (Ruvia-Website.html) stays under 5 MB and opens offline.

**Test matrix**

| Check | Phone 390 px | Tablet 820 px | Desktop 1440 px |
| --- | --- | --- | --- |
| Home under 7 screens | ☐ | ☐ | ☐ |
| Price and add button visible on product page | ☐ | ☐ | ☐ |
| Full order: shop, cart, voucher, checkout, confirmation | ☐ | ☐ | ☐ |
| Reduce-motion on | ☐ | ☐ | ☐ |
| Keyboard only | — | ☐ | ☐ |
| Chrome, Edge, Safari, Firefox | ☐ | ☐ | ☐ |

## Reference sites to study

Open each site next to the matching Ruvia page and copy the pattern, not the look. The table says which checklist section each one informs.

| Look at | On | For section | What to note |
| --- | --- | --- | --- |
| [Postevand](https://recent.design/i/hmkhq8t-postevand) | Homepage product rows | Home, Shop | How soon price appears; pack-size wording |
| [Lovi](https://recent.design/i/inc3y3k-lovi) | Product cards | Global components | "from" price, fit score, card order |
| [Fidèle](https://recent.design/i/ukagqeu-fidele) | Shop grid, Journal | Shop, Content pages | Card spacing; how the journal links back to products |
| [Becane Paris](https://recent.design/i/1s74lok-becane-paris) | Header, page changes | Global components | Counted nav; transition length |
| [Vitra chair finder](https://recent.design/i/426udpb-vitra-office-chair-finder) | Questionnaire | Home (Find your routine) | Number of questions; how results are shown |
| [Silo](https://recent.design/i/chfdsc3-silo) | Configurator | Product page | How options change the price and image |
| [Hims & Hers](https://recent.design/i/mrc3jcj-him-hers) | Story sections | Content pages | Where scroll animation stops and the shop starts |
| [Icebug](https://recent.design/i/xa3v96i-icebug) | Dark pages | Home hero and footer (the dark areas) | How photos carry colour on a dark page |
| [Augen](https://recent.design/i/erz4438-augen) | Long scroll | (caution) | What to avoid: story with no prices or cart |

**Galleries and tools**

- [recent.design](https://recent.design/?category=ecommerce) (godly.website now redirects here): filter by [Ecommerce](https://recent.design/?category=ecommerce), [Health](https://recent.design/?category=health), [Food & Drink](https://recent.design/?category=food-drink) and [Product](https://recent.design/?category=product).
- [jiro.build](https://jiro.build): section templates. The e-commerce ones (Averra, Fance, Ashford) are useful for layout ideas; skip their video backgrounds, marquees and scroll-driven 3D for the shop pages.
- [designbookmark.com](https://designbookmark.com): a directory of design tools, not brand sites. Its [Refero](https://refero.design) entry is the most useful one here, for real checkout and cart screens.

- [ ] **P2** Each member takes two sites from the table, saves 3 screenshots each, and notes one pattern to copy.
- [ ] **P3** Compare Ruvia's checkout with 3 real checkouts on Refero before the final round.

## Order of work

1. Apply direction A (chosen 24 Nov): theme switch, role tokens and hard-coded colours, then the type scale and spacing.
2. Global components: page transition, remove the cursor, magnetic pull and tilt, product card, header.
3. Home: new section order, hero timing, the redesigned label section.
4. Shop and product page.
5. Cart, checkout and confirmation.
6. Content pages.
7. Accessibility, performance and the test matrix, then rebuild Ruvia-Website.html.
