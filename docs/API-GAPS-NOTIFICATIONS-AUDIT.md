# API gaps — Notifications bell & Audit log

Cross-reference of the two new console designs (notifications popover, audit
log) against *Backend API Documentation · v2* (27 Sep 2026) and the generated
OpenAPI schema.

Priority key, as in the other gap docs: **P1** = a visible control does
nothing or shows wrong data · **P2** = a figure or filter is missing or
approximated · **P3** = polish / hardening.

**Summary.** The audit log is mostly an API-consumption problem: the endpoint
already returns `actor_name`, `target_id` and supports `actor` / `action` /
`target_type` filters, and the frontend was ignoring them. The bell is a
backend problem: there is **no staff notification feed at all**. The docs say
alert delivery is "part 2"; the `badge` ("Dashboard") channel in My
notifications has preferences but nothing that stores or serves alerts.

---

## 1. Notifications (bell)

### P1 · N1 — Staff alert feed: model + endpoints

Nothing in `/api/v1/` serves in-app alerts. `notifications/log/` is the
*buyer* send log (recipient = customer id) and isn't usable.

**Model** `StaffAlert` (one row per recipient — fan-out on write; staff
headcount is small, and it makes read state trivial):

| Field | Type | Notes |
|---|---|---|
| `id` | uuid | |
| `recipient` | FK staff user | indexed with `created_at` |
| `kind` | str | an alert key from My notifications (`target_reached`, `moq_action`, `po_overdue`, …) |
| `area` | str | permission area the alert belongs to (used for the read-time check, N5) |
| `tone` | `good` \| `warn` \| `bad` \| `info` \| `neutral` | the dot colour |
| `title` | str ≤ 120 | rendered **at creation** — "#2035 reached MOQ — 102/100" |
| `body` | str ≤ 240 | "Confirm to release ₵396,780 and issue the PO." |
| `target_type`, `target_id`, `target_ref` | str, uuid, str | same vocabulary as `AuditLog` (see A7); the frontend builds the link |
| `dedupe_key` | str, nullable | see N4 |
| `created_at` | datetime | bumped on a dedupe update |
| `read_at` | datetime, nullable | |

Title/body are snapshotted on purpose: "102/100" is a fact about that moment,
and it means the list endpoint is a straight read with no joins.

**Endpoints** (staff token, no area — always scoped to the caller):

| Method | Path | Body → Response |
|---|---|---|
| GET | `ops/me/alerts/` | `?unread=true`, `?page_size=` (1–50, default 20) → **cursor-paginated** `{next, previous, results: [StaffAlert]}`, newest first |
| GET | `ops/me/alerts/summary/` | → `{unread: 3, latest_at: "…"}` — the cheap call the bell polls |
| POST | `ops/me/alerts/{id}/read/` | → 204. Idempotent. 404 if not yours |
| POST | `ops/me/alerts/read-all/` | `{before: "<ISO datetime>"}` → `{marked: n}` |

Why these shapes:

- **Cursor pagination, not page numbers.** New alerts arrive at the top while
  someone is scrolling; page-number pagination would repeat or skip rows.
  DRF's `CursorPagination` on `-created_at` (tie-break on `id`) does this.
- **`read-all` takes `before`.** The client sends the `created_at` of the
  newest alert it has *shown*. An alert that lands between rendering the list
  and clicking "Mark all read" stays unread instead of being silently cleared.
- **`summary` is separate from the list** so polling costs one indexed
  `COUNT(*) WHERE recipient = ? AND read_at IS NULL`.

`ops/me/notifications/` is taken by preferences, hence `alerts`.

### P1 · N2 — Emit alerts (the `badge` channel)

For each key, create alerts for every **active** staff member whose role can
view the key's area and whose preferences have `badge: true` for it (team
defaults when `is_default`). Suggested triggers, all from events that exist
today:

| Key | Area | Tone | Fires when | Example title |
|---|---|---|---|---|
| `target_reached` | campaigns | good | campaign → `target_met` (closing job or `charge.success` crossing MOQ) | "#2035 reached MOQ — 102/100" |
| `moq_action` | purchase_orders **+ `can_move_money`** | good | same moment; only people who can actually issue | body: "Confirm to release ₵396,780 and issue the PO." |
| `closing_below_target` | campaigns | info | `campaign.t_minus_24h` with progress < 80% | "#2041 closes in 24 hours at 78%" |
| `campaign_failed` | campaigns | bad | deadline passed below MOQ (`refund_pending`) or `fail-and-refund` | |
| `po_overdue` | purchase_orders | warn | daily job over `overdue=true` POs | "PO-0455 overdue by 9 days" |
| `shipment_exception` | shipments | warn | exception flag set | |
| `refund_overdue` | refunds_payouts | warn | escalation job (day before SLA) | |
| `payout_failed` | refunds_payouts | bad | `transfer.failed` / `transfer.reversed` | "Refund RF-2188 failed again" (attempts > 1) |
| `float_cover` | ledger_finance | bad | daily cover check < `min_float_cover` | |
| `recon_unmatched` | ledger_finance | warn | reconciliation run saved with unmatched lines | |
| `new_sign_in` | — | info | the existing new-device / new-country check | |
| `mentioned` | — | info | **no @mention support exists** — defer (P3) | |

Build `badge` first: it needs no provider, no cost and no quiet-hours logic,
and it gives email/push/SMS delivery (part 2) a single fan-out point to hang
off later.

### P1 · N3 — Background polling must not keep sessions alive

The bell polls `summary/` every 60 s while the tab is visible. Today every
authenticated request slides the staff token's 8-hour idle window (and the
BFF re-stamps the cookie). A console left open on an unattended screen would
therefore **never** time out, which silently defeats the idle timeout for
money-role accounts.

- [ ] Don't slide `last_active_at` / token expiry for requests carrying
      `X-Passive-Request: 1`. (Or exempt `ops/me/alerts/summary/` by path;
      the header is more general.)
- The frontend already sends the header on polls, and the BFF no longer
  re-stamps the cookie for them (see `src/app/api/v1/[...path]/route.ts`).
- **Also:** the BFF must pass `X-Passive-Request` through, and Django must
  only honour it from `TRUSTED_PROXY_IPS` (same rule as `X-Forwarded-For`), so
  it isn't a knob a random caller can use.

### P2 · N4 — Collapse repeats (`dedupe_key`)

Without this, `po_overdue` creates a new row every day for the same PO and the
bell fills with duplicates. On emit, if an **unread** alert with the same
`recipient + dedupe_key` exists, update its title/body/tone and bump
`created_at` instead of inserting. Suggested keys: `po_overdue:<po_id>`,
`payout_failed:<refund_id>`, `refund_overdue:<refund_id>`,
`float_cover:<date>`.

### P2 · N5 — Re-check permissions at read time

Alerts are fanned out with the recipient's role *at that moment*. If someone
is moved from Finance to Support, their old `payout_failed` alerts shouldn't
keep showing money details. Filter `ops/me/alerts/` (and `summary/`) to areas
the caller can view **now**, using the stored `area`.

### P2 · N6 — Retention

Purge read alerts older than 90 days and unread older than 180 (nightly beat
task). Index: `(recipient, read_at, created_at)`.

### P3 · N7 — Push instead of poll

Polling at 60 s is fine at current staff numbers (≈ 1 req/min/open tab,
well under the 60/min throttle). Server-Sent Events need ASGI; revisit if the
team grows or alerts need to be instant.

---

## 2. Audit log

What the endpoint already gives (schema `AuditLog`): `id`, `occurred_at`,
`actor` (uuid, null = System), `actor_name`, `action`, `target_type`,
`target_id`, `target_ref`, `metadata`; filters `action`, `actor`,
`target_type`, `search`, `ordering`, `page`. The frontend now uses all of it.

### P1 · A1 — Coverage: "every money and campaign action"

The page's subtitle promises this. The docs only confirm audit rows for:
staff/role/invite actions, duty-rate changes, staff-placed orders, exports,
payout-number changes, and settings changes. **Please confirm, or add,** an
audit row (with the acting user, or `actor = null` for jobs/webhooks) for:

- **Campaigns:** publish, extend deadline, cancel, nudge (full audience),
  closing-job transitions (`→ closing`, `→ target_met`, below-MOQ close).
- **Purchase orders:** issue (escrow release), pay (deposit/balance),
  advance stage, send to supplier, manual PO.
- **Shipments:** advance stage, exception flag, costs (freight/duty bill),
  last-mile booking, receive line.
- **Refunds & money:** process, run batch, resolve, approve/reject number,
  fail-and-refund, sweep, post fees, **payout failure from the webhook**
  (System), store-credit conversion.
- **Orders:** hold/release, record payment, staff cancel, change quantity.
- **Ledger:** reconciliation accept, line resolve.

`metadata` should carry the amounts and before/after values the sentence needs
(`{"amount": "97240.00", "po_code": "PO-0489"}`, `{"from": 7, "to": 5}`).

### P1 · A2 — Make the log actually immutable

The subtitle also says "immutable". The API is read-only, but nothing in the
docs says the table is. Before shipping that word:

- [ ] Model: override `save()` to refuse updates to existing rows and
      `delete()` to refuse; register it read-only in Django admin (no
      add/change/delete permissions).
- [ ] Database: revoke `UPDATE`/`DELETE` on the table from the application
      role (or a `BEFORE UPDATE OR DELETE` trigger that raises).
- [ ] P3: a hash chain (`prev_hash`, `hash`) if you ever need to prove it to
      an auditor.

If this isn't done, change the subtitle rather than ship a false claim.

### P1 · A3 — Human-readable action (`summary`, `tone`)

The design shows sentences — "Released ₵97,240 and issued PO", "Changed
refund SLA 7d → 5 working days" — and colours money-released green and
failures red. `action` is a ≤120-char code whose vocabulary isn't documented.

- [ ] Add read-only `summary` (the sentence, rendered from `action` +
      `metadata`) and `tone` (`good` | `bad` | `neutral`) to `AuditLog`.
      The server owns the vocabulary, so the list, the CSV export and any
      future email all say the same thing.
- **Until then** the frontend humanises the code (`refund.process_failed` →
  "Refund process failed") and infers tone from keywords (`fail`, `reject`,
  `reversed` → red; `release` → green). It's readable, but it won't have
  amounts in it.
- [ ] Please send the list of `action` codes in use, so the fallback labels
      match.

### P2 · A4 — Filter by System

The Actor filter has a "System" option (the auto-cancel row in the design).
`actor` is a UUID filter, so there's no way to ask for `actor IS NULL`.

- [ ] Accept `?actor=system` (→ `actor__isnull=True`). The frontend sends it
      today; while the API rejects it, the page shows "The server can't
      filter by System yet" and keeps working.

The Actor options themselves come from `auth/staff/users/` (active and
suspended staff; invites excluded). That needs `settings_admin` view, the same
right as the audit log, so nothing new is needed there.

### P2 · A5 — Export

The design has an Export button; there's no audit export.

- [ ] `GET platform/export/audit/?format=csv` accepting the list's filters
      (`search`, `actor`, `action`, `target_type`, plus A6's date range).
      Columns: `occurred_at, actor_name, action, summary, target_type,
      target_ref, metadata` (JSON string).
- [ ] Record it as an export job and audit it, like the other exports.
      Exporting the audit trail must itself leave a trail — which is why the
      frontend does **not** build the CSV in the browser as a fallback.
- The button calls the endpoint and shows "needs a backend endpoint that
  isn't live yet" on 404/405, matching the other not-yet-live actions.

### P2 · A6 — Date range

- [ ] `occurred_after` / `occurred_before` (ISO date or datetime) on the list
      and the export. Investigations are nearly always "what happened on the
      14th"; paging back through everything doesn't scale.

### P2 · A7 — Document the `target_type` vocabulary

The Target column and the notification rows link to the object. The frontend
maps these (case-insensitive, `app.model` accepted): `campaign`, `order`,
`refund`, `purchase_order`, `shipment`, `customer`, `product`, `supplier`,
`reconciliation`, `role`, `staff_user`, `settings`, `export_job`. Unknown
types render as plain text.

- [ ] Confirm the exact strings written today (and use the same ones on
      `StaffAlert`).

### P3 · A8 — Snapshot the actor's name

Is `actor_name` a live join or stored at write time? It should be stored: a
renamed or removed staff member's past actions must still show who did them.

### P3 · A9 — Who can read the money trail?

The audit log needs `settings_admin`, so Finance — the people who move money
— can't see the money audit trail. Worth a product decision: e.g. let
`ledger_finance` view read rows whose `target_type` is refund / purchase_order
/ reconciliation / settlement.

---

## 3. Frontend issues found and fixed in this pass

- The audit table showed `actor.slice(0, 8)` (a UUID fragment) instead of
  `actor_name`.
- Settings' "last edited by" read `row.actor` (a UUID), rejected it as a UUID,
  and so always printed "a staff member". It now uses `actor_name`.
- Audit rows weren't paginated (first 25 only) and no filters but search were
  wired.

- `purchase_orders` is now in `PERMISSION_AREAS`
  (`src/features/auth/permissions.ts`), and My notifications gates
  `moq_action` / `po_overdue` on it instead of `shipments`. `can()` reads the
  flag as sent by `GET auth/staff/me/`; there is deliberately **no fallback
  to `shipments`**, so a `/me` payload without the key means no access (fails
  closed).

Still on `shipments` (not changed in this pass, flagging): the sidebar's
"Purchase orders" item (`nav.ts`) and the PO pages' guards
(`fulfillment/page.tsx`, `purchase-orders/new`, `purchase-orders/[id]`,
`[id]/document`). A role with PO rights but no shipment rights still can't
open the PO screens, even though it now gets the PO alerts.
