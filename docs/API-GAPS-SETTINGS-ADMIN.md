# API gaps — Settings, admin users, import/export, My account (design pass 4)

Each item says what the screen needs, what it does today without it, and what to build.
"Proposed" endpoints are called by the frontend already; while they return 404/405 the UI
shows "needs a backend endpoint that isn't live yet" (or a sensible fallback, noted below).

---

## 1. Settings (`/ops/settings`)

### 1.1 Setting keys — add them to the settings schema
The five tabs bind to explicit keys in the existing groups. The frontend's list is
`src/features/platform/settings/keys.ts` (the contract: key, type, default, choices).
Keys the backend's `GET platform/settings/schema/` doesn't list are named at the bottom of each tab.

- [ ] Add every key below to `platform/settings/schema/` with these defaults, and make `PUT platform/settings/{group}/` accept them (partial merge, as today).
- [ ] Wire each key into the behaviour it describes (the UI saves them; they only matter once the backend reads them).

| Group | Key | Type | Default |
|---|---|---|---|
| campaign | `default_window_days` | int | 14 |
| campaign | `min_window_days` | int | 7 |
| campaign | `max_units_per_buyer` | int | 5 |
| campaign | `moq_suggestion` | choice: `supplier_min`, `supplier_min_plus_10`, `supplier_min_plus_20`, `manual` | `supplier_min_plus_10` |
| campaign | `default_tier_count` | choice: `"2"`, `"3"`, `"4"` | `"3"` |
| campaign | `auto_extend_enabled` | bool | true |
| campaign | `auto_extend_threshold_pct` | int | 90 |
| campaign | `extension_hours` | int | 48 |
| campaign | `max_extensions` | int | 1 |
| campaign | `manual_extension_min_role` | choice: `ops_manager`, `owner` | `ops_manager` |
| campaign | `keep_selling_after_moq` | bool | true |
| campaign | `auto_relaunch_failed` | bool | false |
| campaign | `publish_min_role` | choice: `ops_manager`, `owner` | `ops_manager` |
| campaign | `landed_cost_required_to_publish` | choice: `block`, `warn` | `block` |
| campaign | `thin_margin_warning_enabled` | bool | true |
| campaign | `thin_margin_pct` | number | 8 |
| refund | `sla_working_days` | int | 5 |
| refund | `free_cancellation` | choice: `until_target`, `until_24h_before_deadline`, `never` | `until_target` |
| refund | `auto_cancel_at_deadline` | choice: `cancel_and_refund`, `queue_for_review` | `cancel_and_refund` |
| refund | `destination` | choice: `original_only`, `original_or_wallet` | `original_only` |
| refund | `policy_text` | string (English, legal version) | "" |
| refund | `policy_text_i18n` | object — see 1.3 | {} |
| refund | `payout_batching` | choice: `daily_0900`, `twice_daily`, `manual` | `daily_0900` |
| refund | `payout_retry_attempts` | int | 2 |
| refund | `payout_retry_hours` | int | 24 |
| refund | `approval_role` | choice: `owner_or_finance`, `owner` | `owner_or_finance` |
| refund | `escalate_enabled` | bool | true |
| refund | `escalate_after_days` | int | 4 |
| refund | `offer_store_credit` | bool | true |
| refund | `allow_partial` | bool | false |
| refund | `damage_window_hours` | int | 48 |
| refund | `damage_default_resolution` | choice: `replacement_next_container`, `refund`, `store_credit` | `replacement_next_container` |
| money | `display_currency` | choice: `GHS` | `GHS` |
| money | `supplier_currency` | choice: `CNY`, `USD` | `CNY` |
| money | `rounding` | choice: `none`, `nearest_1`, `nearest_10_tiers`, `nearest_50_tiers` | `nearest_10_tiers` |
| money | `fx_source` | choice: `bog_daily`, `manual` | `bog_daily` |
| money | `fx_buffer_pct` | number | 2 |
| money | `fx_recheck_enabled` | bool | true |
| money | `fx_recheck_threshold_pct` | number | 3 |
| money | `bank_transfer_hold_enabled` | bool | true |
| money | `bank_transfer_hold_hours` | int | 2 |
| money | `held_account` | string (bank · account no.) | "" |
| money | `min_float_cover` | number (× refund liability) | 1.05 |
| money | `delivery_fee_accra` | number (₵) | 80 |
| money | `delivery_fee_other` | number (₵) | 150 |
| money | `free_delivery_over` | choice: `never`, `"1000"`, `"2500"`, `"5000"` | `never` |
| money | `warehouse_pickup_enabled` | bool | false |
| tax | `vat_pct` | number | 15 |
| tax | `vat_display` | choice: `included`, `added` | `included` |
| tax | `nhil_pct` | number | 2.5 |
| tax | `getfund_pct` | number | 2.5 |
| tax | `tin` | string | "" |
| tax | `receipt_format` | choice: `vat_invoice`, `simple` | `vat_invoice` |
| tax | `clearing_agent_fee` | number (₵ per container) | 950 |
| tax | `port_handling_fee` | number (₵ per container) | 420 |
| tax | `freight_allocation` | choice: `per_unit_volume`, `per_unit_weight`, `per_unit_value` | `per_unit_volume` |
| tax | `include_import_costs_in_price` | bool | true |
| tax | `recalc_landed_on_actuals` | bool | true |
| notifications | `quiet_hours_start` / `quiet_hours_end` | "HH:MM" GMT | "21:00" / "07:00" |
| notifications | `max_marketing_per_week` | int | 2 |
| notifications | `opt_out_policy` | choice: `always_except_money`, `always` | `always_except_money` |
| notifications | `batch_shipment_updates` | bool | true |
| notifications | `buyer_channel_choice` | bool | true |
| notifications | `staff_alert_target_reached` | choice (below) | `email_badge:owner,ops` |
| notifications | `staff_alert_refund_overdue` | choice | `email:finance,owner` |
| notifications | `staff_alert_po_overdue` | choice | `badge:ops` |
| notifications | `staff_alert_float_cover` | choice | `email:owner,finance` |
| notifications | `daily_digest_enabled` | bool | true |
| notifications | `daily_digest_time` | "HH:MM" | "07:00" |

Staff-alert choices are `<how>:<roles>`: `email_badge:owner,ops`, `badge:ops`,
`email:finance,owner`, `email:owner,finance`, `email_badge:all`, `off`.
Feel free to model these as structured objects instead; tell me and I'll change the select.

### 1.2 "Last edited by"
- [ ] The header shows "Campaigns · last edited by Kwesi Otoo, 11 Sep".
  - Today it's taken from the newest `platform/audit/?search=settings` row.
  - Please return `updated_by` (display name) and `updated_at` per group on `GET platform/settings/`, or make sure audit rows for settings changes carry the actor's **name**, not an id.

### 1.3 Refund policy translation (Twi)
- [ ] Accept `refund.policy_text_i18n` shaped as `{ "tw": { "text": "…", "status": "draft" | "published" } }`, max 400 characters per language.
- [ ] Serve the published translation to buyers whose app language is Twi, falling back to `policy_text` (English stays the legal version).
- [ ] "+ Add language" is disabled until more languages are supported; list supported languages if you want it enabled.

### 1.4 Channel configs — "Receipts only"
- [ ] Add `mode: "all" | "receipts_only"` to `notifications/channel-configs/`. The Notifications tab shows "Receipts only" for an active channel in that mode (the Email row in the design).

### 1.5 What triggers a message
- Nothing new needed. The matrix is built from templates' `trigger_event` and `channels`, and ticking a box updates the template's `channels`.
- [ ] Please confirm these event names, or send yours so the labels match: `campaign.moq_reached`, `campaign.t_minus_24h`, `campaign.cancelled`, `shipment.stage_change`, `refund.completed`, `shipment.out_for_delivery`.

### 1.6 Payment methods (Money tab + Add payment method dialog)
There's no endpoint today. The table shows "managed in Paystack today" until one exists.

- [ ] `GET finance/payment-methods/` returns `[{ id, provider, label, status: "on"|"off"|"manual", is_default, fee: "1.0%", settles: "Instant", allow_refunds, key_last4 }]`.
- [ ] `POST finance/payment-methods/` accepts `{ provider, merchant_id, fee, settlement, currency, api_key, enabled, allow_refunds }`.
  - `api_key` is write-only: store it encrypted and only ever return `key_last4`.
  - Reject `enabled: true` unless a test charge passed for these credentials (manual bank transfer excepted).
- [ ] `POST finance/payment-methods/test-charge/` accepts `{ provider, merchant_id, api_key, currency, amount: "1.00" }`, charges ₵1, auto-refunds it, and returns `{ reference }`.
- [ ] Permissions: settings_admin **and** can_move_money.
- [ ] Also wanted: PATCH to switch a method on/off, set the default, change the fee; DELETE.
- Provider ids the dialog sends: `paystack_momo_mtn`, `paystack_telecel`, `paystack_card`, `hubtel_momo_mtn`, `hubtel_airteltigo`, `bank_transfer`.

### 1.7 Money tab read-outs
- Rate today = newest FX row's `effective_rate`. Nothing new needed.
- Cover right now = `float_cover_ratio` from the financial summary (ledger view). Nothing new needed.

### 1.8 Duty classes (Tax & duty tab + Edit duty class dialog)
- [ ] Add `hs_codes` (string, e.g. "8517 · 8528") to duty classes. It's sent on save already and ignored until then.
- [ ] Add a live-campaign count per class (`live_campaigns`). The dialog currently counts live campaigns by their category's effective class on the frontend; a server figure would be exact.
- [ ] Freight & clearing share in the ₵1,000 CIF example is an **estimate of ₵145 per ₵1,000**.
  - Expose the real per-unit allocation, derived from `clearing_agent_fee`, `port_handling_fee` and `freight_allocation` (e.g. `GET catalog/duty-classes/{id}/landed-example/?cif=1000`), and I'll use it.
- [ ] When a class's rate changes, recalculate margin figures on live campaigns (never buyer prices), as the warning promises.

---

## 2. Admin users & roles (`/ops/settings/users`, `/ops/settings/roles/[id]`)

### 2.1 Staff list
- [ ] `GET auth/staff/users/` returns `[{ id, full_name, email, role_id, role_name, status: "active"|"invited"|"suspended", last_active_at }]`.
  - Include pending invites as `status: "invited"`.
  - Until it exists, only the signed-in user is listed.
- [ ] Row actions to follow (endpoints wanted): resend invite, cancel invite, change a user's role, suspend/reactivate. Each should be audit-logged.
- [ ] `POST auth/staff/invite/` (used as-is with `{ email, role_id }`) should return the created invite (id, expires_at), not only `detail`.

### 2.2 Role permission matrix
The design has view / create / edit / approve for 8 areas. The backend stores one level per area (`none | view | edit`).

- [ ] Accept and return `permissions_matrix: { [area]: { view, create, edit, approve } }` on `auth/staff/roles/{id}/`. It's sent on save already, alongside the legacy `permissions`.
- [ ] Add the area `purchase_orders`, split from `shipments`. Until then, PO rights fold into `shipments` (the higher level wins).
- [ ] Enforce `approve` separately from `edit`: shipment stage approvals, refund approval, ledger approval.
- [ ] Money policy, enforced server-side: `refunds_payouts` create/edit/approve and `ledger_finance` approve only for roles with `can_move_money`.
  - Expose `can_move_money` on the role; the UI currently infers it from the name Owner/Finance.
- [ ] Role `description` shows as "Key permissions" and as the invite hint. Please seed: Ops manager "Campaigns, POs, shipments", Finance "Ledger, refunds, payouts", Warehouse "Shipment stages only — no money, no customer data export", Support "Orders read, customer chat".

---

## 3. Export orders (master orders → Export)

- [ ] `GET platform/export/orders/` should accept the list filters (`status`, `campaign`, `created_after`, …) plus:
  - `format=csv|xlsx|pdf` (today it's CSV only; the dialog sends the choice)
  - `columns=order,status,payment,customer_pii`
- [ ] Require `orders_customers:edit` for `customer_pii`, and write an audit log entry for every PII export (who, filters, row count).
- [ ] Async job for large exports: `POST platform/export-jobs/ { type: "orders", format, columns, filters }` that emails a download link when ready.
  - The dialog uses it above 2,000 rows.
  - `ExportJob` should gain `format`, `columns`, `download_url`, `expires_at`.

## 4. Bulk import wizard (catalog → Bulk import)

The wizard maps the supplier's columns in the browser and uploads a **normalised** CSV to the existing `POST platform/import/catalog/` (multipart `file`).

- [ ] Accept these headers: `sku_code,title,category,default_supplier,supplier_cost_cny,landed_cost_last,warranty_note`.
  - `category` and `default_supplier` are **ids** (resolve names too, if convenient).
- [ ] Upsert by `sku_code`: existing SKUs are updated, not duplicated.
- [ ] An empty `category` goes into an "Uncategorised" category (create it if missing).
- [ ] Add a `supplier_cost_cny` field on products (also asked for in pass 2).
- [ ] Return `ImportJob` with `created`, `updated` and `errors: [{ row, sku_code, detail }]`. The wizard shows "N new, N updated, N rejected".
- [ ] Optional: `?dry_run=1` returning the same per-row result without writing.
  - The preview currently decides "update vs new" by loading up to 400 existing SKUs in the browser; a dry run would be exact at any catalog size.

## 5. My account (`/ops/account`)

Until `GET ops/me/account/` exists, the page is assembled from the live `auth/staff/me/` and `auth/staff/sessions/`, so it always renders. Phone, language, timezone and 2FA details then show defaults.

### 5.1 Profile & security
- [ ] `GET ops/me/account/` returns `{ full_name, email, phone, role, language: "en"|"tw", timezone, password_changed_at, two_factor: { method: "authenticator"|"sms"|"none", active, backup_codes_remaining, backup_codes_total, recovery_phone, required }, sessions: [...] }`.
- [ ] `PATCH ops/me/account/` accepts `{ full_name, email, phone, language, timezone }`. An email change should send a confirmation to the new address before it applies.
- [ ] `POST ops/me/password/ { current_password, new_password }`, with 12 characters minimum. Revoke other sessions on success (recommended).
- [ ] `POST ops/me/2fa/backup-codes/` returns `{ codes: string[] }` (10 codes) and invalidates the old ones.
- [ ] `POST ops/me/2fa/method/ { method: "authenticator" }` returns the setup payload (otpauth URL / QR). SMS already works via `POST auth/staff/2fa/enable/ { phone_2fa }`.
- [ ] `required` = the role mandates 2FA (the "Required for your role" label).
- [ ] Sessions: add `device` (friendly label) and `location` ("Accra, GH", from IP) to `auth/staff/sessions/`. Today the UI derives the device from `user_agent` and shows the IP.

### 5.2 My notifications (new tab — designed this pass)
Personal alert routing: which channels reach me, which alerts on each, the digest, and quiet hours.

- [ ] `GET/PUT ops/me/notifications/` with this shape:
  ```json
  {
    "channels": { "email": true, "push": true, "sms": false },
    "alerts": { "refund_overdue": { "badge": true, "email": true, "push": false, "sms": false } },
    "digest": { "enabled": true, "time": "07:00", "days": "weekdays" },
    "quiet_hours": { "enabled": true, "start": "21:00", "end": "07:00" }
  }
  ```
- [ ] Alert keys (the UI shows only those for areas the role can view): `target_reached`, `closing_below_target`, `campaign_failed`, `moq_action`, `po_overdue`, `shipment_exception`, `refund_overdue`, `payout_failed`, `float_cover`, `recon_unmatched`, `mentioned`, `new_sign_in`.
- [ ] Rules to enforce:
  - `new_sign_in` is always emailed.
  - Money and security alerts ignore quiet hours.
  - Per-person prefs override the team defaults (`notifications.staff_alert_*`) only for that person.
  - Return the team defaults on GET when nothing is saved.
- [ ] Push needs device tokens from the Ekatostore Ops app; the tab counts app sessions by user agent `EkatoshopOps/…` (current app builds) or `EkatostoreOps/…` (after the app is renamed) — both are recognised.
- [ ] Emit the alerts themselves (dashboard badge, email, push, SMS) and the daily digest email.

### 5.3 Sessions (new tab — designed this pass)
Uses the live `auth/staff/sessions/` list, `DELETE auth/staff/sessions/{id}/` and `POST auth/staff/sessions/revoke-others/`.

- [ ] `GET ops/me/login-history/?days=30` returns `[{ id, at, user_agent, device, ip, location, method: "password_2fa"|"password"|"backup_code"|"invite"|"reset", result: "success"|"failed_password"|"failed_2fa"|"blocked" }]`, newest first.
  - Record every attempt, including failures.
  - Drives the "Failed sign-ins (30d)" and "Last sign-in" figures.
- [ ] Send the `new_sign_in` security alert on a sign-in from a new device or location.
- [ ] (Recommended) Session policy: an idle timeout, and re-asking for 2FA before money actions after N minutes.

---

## Still open from pass 3
- [ ] Who owns `landed_cost_last` (set by the PO/shipment close, or by staff)?
- [ ] What `recipient` on the notification log filters by (phone, email, customer id)?
