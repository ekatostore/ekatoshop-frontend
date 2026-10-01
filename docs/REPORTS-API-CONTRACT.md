# Reports API contract (analytics)

What the ops console calls for Analytics (`/ops/analytics`) and the report
drill-downs (`/ops/analytics/{slug}`). All paths are under `/api/v1/`, called
with the staff bearer token (the Next.js BFF proxies `/api/v1/*`). None of
these are in the OpenAPI schema yet; after they land, run `bun run api:sync`.

Permission: the pages require **`ledger_finance: view`** — use the same area.

| # | Method & path | Used by | Status today |
|---|---|---|---|
| 1 | `GET ops/reports/{slug}/` | Drill-down page | **404 — page shows "isn't available yet"** |
| 2 | `GET ops/reports/{slug}/export/` | Drill-down "Export CSV" | 404 |
| 3 | `GET ops/reports/` | Analytics overview | 404 — page falls back to other endpoints |
| 4 | `POST ops/reports/schedules/` | "Schedule report" dialog | 404 — dialog shows the error |

## Report slugs

Exactly these five. Any other slug → the frontend shows its own 404 without
calling you; the API should also 404 unknown slugs.

| Slug | Page title | Linked from |
|---|---|---|
| `conversion` | View → join conversion | KPI card, "Details →" on the funnel card |
| `time-to-moq` | Time to MOQ | KPI card |
| `campaign-success` | Campaign success | KPI card |
| `categories` | Top categories | (direct URL; reserved for the category card) |
| `refund-rate` | Refund rate | (direct URL; reserved) |

Build `conversion` first; the others use the same response shape (definitions
below).

---

## 1. `GET ops/reports/{slug}/`

### Query parameters

| Param | Values | Default when absent | Meaning |
|---|---|---|---|
| `window` | `30d` · `90d` · `12m` | `30d` | Reporting window ending now |
| `channel` | `whatsapp` · `sms` · `organic` · `referral` | all | How the buyer arrived (share link, SMS/push, browse, referral link) |
| `device` | `android` · `ios` · `web` | all | Client the step happened on |
| `buyer` | `new` · `repeat` | all | New = no paid order before the window |
| `compare` | `previous` · `last_year` · `none` | `previous` | Window used for `dropDelta` |

The frontend omits a param entirely for "All". Unknown values → **400**
`{"channel": ["…"]}`. An empty window is **200** with zero counts and
`by_campaign: []`, not 404.

### Response (TypeScript, from `features/analytics/types.ts`)

```ts
interface FunnelReport {
  slug: "conversion" | "time-to-moq" | "categories" | "campaign-success" | "refund-rate";
  title: string;          // shown as the page title for non-conversion slugs
  window: string;         // HUMAN label, e.g. "Last 30 days" (not "30d")
  campaigns: number;      // campaigns included → "Last 30 days · all categories · 18 campaigns"
  steps: FunnelStep[];    // top of funnel first; ≥ 1 step
  biggest_drop?: { label: string; note: string }; // rendered as "{label} {note}" in a warning box
  by_campaign: CampaignConversionRow[];           // sorted best first; ~10 rows max
}

interface FunnelStep {
  label: string;
  count: number;          // integer
  share: number;          // count / steps[0].count, 0–1 (NOT a percentage)
  drop?: number;          // 1 − count / previous step's count, 0–1; omit on the first step
  dropDelta?: string;     // PRE-FORMATTED change in drop vs `compare` window: "+5.1 pt", "−2.4 pt"
  dropWorse?: boolean;    // true when the drop got bigger (shown red), false = green
}

interface CampaignConversionRow {
  id: string;             // campaign UUID — rows link to /ops/campaigns/{id}
  reference: string;      // campaign code, "CMP-2041" or "2041" (the UI strips "CMP-")
  title: string;          // "HP 250 G9"
  paid: number;           // integer
  rate: number;           // 0–1
}
```

Display rules the backend should know:
- Percentages are rendered from the 0–1 values with one decimal (`0.0604` → "6.0%").
- The "Drop-off by step" table names each row `{previous step} → {this step}`,
  stripping a leading "Campaign ", "Opened ", "Started " or "Reached ". Use the
  step labels below and it reads "Detail → join sheet", "Join sheet → checkout"…
- If **no** step has `drop`, the drop-off table is hidden (useful for ranked
  reports like `categories`).
- "Open campaign →" goes to the first `by_campaign` row.

### Example — `GET ops/reports/conversion/?window=30d` (the design's numbers)

```json
{
  "slug": "conversion",
  "title": "View → join conversion",
  "window": "Last 30 days",
  "campaigns": 18,
  "steps": [
    { "label": "Campaign views",     "count": 48210, "share": 1 },
    { "label": "Opened detail",      "count": 19884, "share": 0.4124, "drop": 0.5876, "dropDelta": "−0.6 pt", "dropWorse": false },
    { "label": "Started join sheet", "count": 6142,  "share": 0.1274, "drop": 0.6911, "dropDelta": "−2.4 pt", "dropWorse": false },
    { "label": "Reached checkout",   "count": 3908,  "share": 0.0811, "drop": 0.3637, "dropDelta": "+5.1 pt", "dropWorse": true },
    { "label": "Paid",               "count": 2914,  "share": 0.0604, "drop": 0.2544, "dropDelta": "−1.2 pt", "dropWorse": false }
  ],
  "biggest_drop": {
    "label": "The join sheet → checkout step",
    "note": "loses 36% of buyers. Biggest single drop in the funnel."
  },
  "by_campaign": [
    { "id": "…uuid…", "reference": "CMP-2041", "title": "HP 250 G9",   "paid": 112, "rate": 0.094 },
    { "id": "…uuid…", "reference": "CMP-1994", "title": "Hisense AC",  "paid": 88,  "rate": 0.071 },
    { "id": "…uuid…", "reference": "CMP-1961", "title": "Air fryer 6L","paid": 64,  "rate": 0.042 },
    { "id": "…uuid…", "reference": "CMP-1902", "title": "Cookware set","paid": 41,  "rate": 0.036 }
  ]
}
```

`biggest_drop` is your call. The design flags join sheet → checkout even though
detail → join sheet loses more in absolute terms — i.e. "the step whose drop
worsened most vs the comparison window". Suggest exactly that rule; omit the
field when nothing worsened.

### What each slug means (same shape)

| Slug | `steps` | `by_campaign.paid` / `rate` |
|---|---|---|
| `conversion` | Campaign views → Opened detail → Started join sheet → Reached checkout → Paid. Count **distinct visitors** per step (customer id, else device id); Paid = orders with a successful payment. | paid orders / paid ÷ that campaign's views |
| `time-to-moq` | Published → Reached 25% → Reached 50% → Reached 80% → Reached MOQ (campaigns hitting each milestone in the window). Put the median in the label: `"Reached MOQ · median 9.2 days"`. | units committed / progress (committed ÷ MOQ) |
| `campaign-success` | Published → Reached MOQ → PO issued → Delivered (campaigns). | units committed / committed ÷ MOQ |
| `categories` | One step per category, ranked by units committed (`count` = units, `share` = units ÷ top category). **Omit `drop`** so the drop table hides. | top campaigns by units / committed ÷ MOQ |
| `refund-rate` | Paid orders → Cancelled → Refund queued → Refunded (`share` vs paid orders). | refunded orders / refunded ÷ paid orders |

The overview's "Median time to MOQ" and "Campaign success rate" KPIs come from
endpoint 3; these drill-downs only need to be consistent with them.

---

## 2. `GET ops/reports/{slug}/export/`

Same query parameters as #1. The button is a plain link, so it must return the
file directly:
`Content-Type: text/csv; charset=utf-8`,
`Content-Disposition: attachment; filename="conversion-30d.csv"`.

Suggested columns (one file, two row types):

```
row_type,label,campaign_id,reference,count,share,drop,drop_delta,paid,rate
step,Campaign views,,,48210,1.0000,,,,
step,Opened detail,,,19884,0.4124,0.5876,-0.6,,
…
campaign,HP 250 G9,<uuid>,CMP-2041,,,,,112,0.0940
```

(`drop_delta` as a plain signed number of percentage points in CSV.)

---

## 3. `GET ops/reports/?window=30d|90d|12m` (overview)

Minimum today (already consumed):

```ts
interface ReportOverview {
  window: string;          // human label
  tiles: {
    slug: "conversion" | "time-to-moq" | "categories" | "campaign-success" | "refund-rate";
    label: string;
    value: string;         // pre-formatted: "6.8%", "9.2 days", "78%"
    delta?: string;        // pre-formatted, signed: "+1.2pt", "-1.4d"
    deltaGood?: boolean;
    note?: string;         // "vs prev 90d", "faster"
  }[];
}
```

Richer shape the page switches to when all three of `kpis`, `funnel` and
`top_categories` are present (otherwise it assembles them from other endpoints):

```ts
{
  kpis: { label: string; value: string; sub?: string; subTone?: "good" | "bad" | "muted"; tone?: "ink" | "good"; href?: string }[];
  // e.g. { label: "Avg order value", value: "₵ 2,140", sub: "1.9 units / order", subTone: "muted" }
  funnel: FunnelStep[];                 // same type as above
  funnel_note?: string;                 // "Biggest drop is checkout → paid (27%), concentrated in bank-transfer picks. MoMo converts at 91%."
  top_categories: { name: string; units: number }[];     // top 5
  failure_reasons?: { label: string; count: number }[];  // "MOQ too high for demand": 5
}
```

---

## 4. `POST ops/reports/schedules/`

```json
{
  "report": "conversion",
  "frequency": "daily" | "weekly" | "monthly",
  "weekday": "monday",        // weekly only, else null
  "day_of_month": 1,          // monthly only (1–28), else null
  "time": "08:00",            // 24h, in `timezone`
  "timezone": "GMT",
  "recipients": ["kwesi@ekatostore.co"],
  "attachments": ["pdf", "csv"]   // at least one
}
```

→ `201 {"id": "…"}`. Validation errors as DRF field errors
(`{"recipients": ["…"]}`); the dialog shows `detail` / the first field error.
