# Homepage

A marketing homepage at `/`, in the register of product sites like Linear, Vercel and Stripe. It uses crisp 1px borders, layered neutral surfaces, one accent, monospaced metadata, and the product itself as the hero. The live campaign feed is at **`/live`**.

## Design rules

- **Soft surfaces, not rules.** White cards (`CARD`: rounded, soft shadow, no outline) sit on a light grey page, and the dark theme uses layered slate. Fills and spacing group content. **No crossing lines** anywhere: no grid backdrops, table rules, cell dividers or row dividers inside the dashboard. The only outlines are on single controls such as the keycaps and the header's icon buttons.
- **Solid navigation.** The homepage header, the shared shop header and the phone tab bar are fully opaque with no translucency or blur.
  - **The homepage header** sets its background inline (`--h-bg`, falling back to the app's ground), so it can't turn transparent even if the homepage tokens fail to load.
  - **Layering:** it sits at `z-50` in its own stacking context; nothing on the page goes above `z-[1]`.
  - **Scrolling:** once the page scrolls, a 24px fade in the bar's colour under its edge lets content ease out beneath instead of being cut by a hard line.
- **Tinted stage.** The hero's dashboard and the closing panel sit on `bg-home-stage`, a soft tinted panel that's a little wider than the text column.
- **Nothing decorative:** no glows, gradients, glass or badge pills.
- **One accent:** the app's cobalt (`home-accent` plus its soft tint). Green and amber appear only for status.
- **Type:** IBM Plex Sans in semibold with tight tracking for headings. Plex Mono covers metadata, prices, tags and uppercase section labels.
- **Honest micro-interactions:** the `/` key really opens search, the only pulsing dot marks the selected still-filling campaign, and the preview says **Example data**.

## Brand and imagery

- **Logo mark** (`logo.tsx`): a spine and three bars stepping down in length. It reads as an "E" and as the price ladder, and uses `currentColor`, so it themes for free.
- **Product illustrations** (`glyphs.tsx`): six original line drawings (laptop, air conditioner, freezer, solar kit, chair, microwave) on one 32-unit grid with 1.5 strokes. They appear in the preview's rows and detail panel and in the categories section.
- **Hero dashboard:** a white card with a segmented tab control, a filled list pane whose rows lift to white when selected, and a filled detail pane (product illustration, price, tier rows, progress). There are no internal lines.
- **Header** (`home-header.tsx`): the homepage has its own opaque header with a constant hairline, the wordmark, marketing navigation, the `/` search button, and Sign in with a primary button (or the bell and avatar when signed in). A faint shadow appears once scrolled.
- **Order:** hero, how it works, categories, why it works (bento), compare, buyers, FAQ, closing, footer. The page explains before it sells.
- **Rhythm:** there are no section dividers; spacing separates sections, and the two tinted stages (hero and closing) bookend the page. Headings stack on the left. "How it works" and the FAQ use a sticky title column with content on the right; the others use a full-width heading over content.
- **Phones:** the hero dashboard shows the list and one button, with the detail pane on desktop only. Categories are a swipe row.

## Tokens

- **Colours:** `--h-*` in `globals.css`, with `.dark` values in layered slate matched to the shared header. They're exposed as Tailwind `home-*` colours plus `shadow-home`, and flip with the app's `.dark` class. `dark:` variants aren't used, because the app themes with that class.
- **Type scale:** `mkt-*` in `src/styles/tokens.ts`.

## Structure

```
src/app/(home)/layout.tsx        shared header + tab bar, full-bleed <main>
src/app/(home)/page.tsx          composes the sections from HOME
src/features/home/content.ts     every word and number
src/features/home/board.ts       preview logic: status, tabs, "closes in" (+ board.test.ts)
src/features/home/ladder.ts      price-ladder maths (+ ladder.test.ts)
src/features/home/components/
  ui.tsx                primitives: Cta, Kbd, Dot, Bar, Tag, Label, Section, SectionHeader
  home-header.tsx       client: the homepage header
  logo.tsx, glyphs.tsx  logo mark + wordmark; product line illustrations
  hero.tsx              asymmetric hero, framed BoardPreview, payment methods
  categories.tsx        six category tiles with hairline dividers
  board-preview.tsx     client: tabs, table rows, detail panel with tiers
  search-shortcut.tsx   client: the real "/" shortcut
  steps.tsx             4-cell matrix with product snippets + the refund fallback
  bento.tsx             asymmetric bento; ladder-tile.tsx is the client slider tile
  compare.tsx           shop vs importing yourself vs group buy
  voices.tsx            figures + offset quotes
  faq.tsx, closing.tsx, site-footer.tsx
```

## Replace before launch

- `voices.figures` and `voices.quotes` in `content.ts` are **samples**. Replace them with real figures and real, consented quotes; empty arrays hide the section.
- The preview rows and the bento examples are illustrative, and are labelled as example data.
- `categories.items` link to `/browse`. Point them at your real categories (`/browse?category=<id>`) once they're settled.

## Navigation

- **Routes:** the feed is at `/live`, and the phone tab bar is Home · Live · Browse · Orders · Account.
- **Links:** every "browse campaigns" link points to `/live`.
