# Phase 3 — Customer discovery

The shop's Home feed, Browse, the campaign detail page, and Saved — filling the
placeholder routes from Phase 2. Depends on Phases 0–2.

Verified: every file parses; `types.ts` type-checks strict. The rest is
React/Next and checks once installed (steps below).

## Screens

| Route | What it does |
|---|---|
| `/` (Home) | Hero + horizontal rails: Closing soon, Live now, Target reached — each pulled from the feed with a `status` filter. |
| `/browse` | Search + status tabs, paginated card grid. Filters live in the URL (shareable), server-rendered results. |
| `/campaigns/[id]` | Image gallery, description, specs, progress + live countdown, and the tier/quantity/join panel. |
| `/saved` | The buyer's bookmarked campaigns, with optimistic remove. Protected. |

## Files

```
src/features/shop/
├─ types.ts        ShopCampaign / ShopTier / ShopImage / SavedCampaign / Paginated
├─ queries.ts      server-only: fetchCampaigns, fetchCampaign, fetchSaved(Map)
├─ format.ts       priceFrom, statusMeta, progressText, canJoin
└─ components/
   ├─ campaign-card.tsx        feed card (save button is a sibling of the link,
   │                           never nested inside the anchor)
   ├─ campaign-progress.tsx    MOQ bar + "X of Y joined"
   ├─ deadline-badge.tsx       live "ends in 14h", amber under 24h
   ├─ save-button.tsx          bookmark toggle (POST/DELETE via BFF)
   ├─ campaign-rail.tsx        Home scroller
   ├─ campaign-grid.tsx        Browse grid
   ├─ browse-controls.tsx      search + status tabs + pager (URL-driven)
   ├─ image-gallery.tsx        detail gallery
   ├─ campaign-purchase.tsx    tier + quantity + join CTA
   └─ saved-list.tsx           saved rows + remove
src/app/(shop)/
├─ page.tsx  browse/page.tsx  saved/page.tsx  campaigns/[id]/page.tsx
```

## How it works

**Public where it can be, gated where it must.** Browsing (Home, Browse,
detail) uses `publicApi` and renders for signed-out visitors — good for SEO and
first paint. `fetchSavedMap()` returns an empty map when signed out, so cards
just show an unfilled bookmark; the save button routes to sign-in on tap. Saved
itself is protected.

**Filters are URL state.** Browse reads `?q`, `?status`, `?page` on the server
and fetches accordingly; the client controls only push new URLs. So a filtered
view is shareable and the results are server-rendered, not fetched on the
client. Paging uses the API's own `next` flag rather than guessing a page count.

**Money stays a string.** Card prices and the detail subtotal parse only to
display; the authoritative total (with delivery + VAT) is computed at checkout.

**Countdowns tick client-side** off the deadline instant, seeded so a
backgrounded tab resumes correctly.

## Verify (once installed)

```bash
bun run typecheck && bun run lint && bun dev
```

1. `/` shows rails of live/closing/target-met campaigns (or a clean empty state).
2. `/browse` — type a search, switch status tabs, page through; the URL reflects
   each and reloading keeps the view. Bookmark a card signed-out → sent to
   sign-in with `?next` back to where you were.
3. `/campaigns/<id>` — gallery switches, tier selection updates the subtotal,
   quantity respects the tier min/max and per-buyer cap, "Join group buy" goes
   to `/checkout?campaign=&tier=&qty=` (signed in) or sign-in (signed out), and
   is disabled with a reason once closed.
4. Signed in, save a couple of campaigns → `/saved` lists them; remove is
   instant.

## Contract gaps flagged (need backend, not blocking)

- **Category browse can't be wired.** The feed filters by `?category=<uuid>`,
  but there's no public categories endpoint and `CustomerCampaign` exposes only
  `category_name` (no id). To offer category chips/filtering, either add a
  public `GET /shop/categories/` (id + name + sort_order) or add a `category`
  id to `CustomerCampaign`. Search + status + pagination are wired now.
- **Sort is omitted.** `?ordering=` takes a field name but the orderable-field
  whitelist isn't in the contract; shipping a sort control that could 400 is
  worse than none. Confirm the whitelist (e.g. `deadline`) and it's a one-line
  add — `CampaignQuery.ordering` is already there.
- **Saved shows rows, not cards.** `GET /shop/saved/` returns
  `{id, campaign, campaign_title}` — no image or price — so Saved is a titled
  list. Embedding a campaign summary in that response (or a fetch-per-id) would
  let it use full cards.
- **`fetchSavedMap` is first-page only** — a buyer with 20+ saves may not see
  every card pre-marked on first paint; it corrects on toggle.

## Other notes

- Images use a plain `<img>` (remote CDN URLs, no `next/image` domains
  configured). Add `images.remotePatterns` to `next.config.ts` if you want
  optimization.
- The `/checkout` target is built in Phase 4.

## Next

Phase 4 — checkout & payment: the `/checkout` route, Paystack authorization
redirect, the `Idempotency-Key` flow, and wallet redemption.
