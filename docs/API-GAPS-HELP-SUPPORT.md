# Help, support chat and failed refunds: backend gaps

Four designs: **How it works** (desktop, with a support sidebar), **Help & support** (the help hub), **Support thread** (chat), and **Where should we send ₵5,400?** (a failed refund). The designs say "Ekatoshop"; the app ships as **Ekatostore**.

## Decisions (28 Sep 2026)

| # | Question | Decision |
|---|---|---|
| D8 | Who can redirect a failed refund? | **Only support staff** (current behaviour). The buyer's "Where should we send…" form becomes a **request** to support: number, network and registered name. Staff check the name and resolve with `manual_number`. Nothing is sent automatically. |
| D9 | Protecting that request | Name match (staff check it with Paystack's resolve) **plus a code sent to the phone on the account** before the request is accepted, so a stolen session can't redirect a refund. |
| D10 | Help articles | **Written in the frontend** for now (`src/features/support/help-content.ts`); H11(b) is deferred. |

Compared against today's API (`shop/support/`, `shop/refunds/`, `shop/config/`). Numbers are `H1…`. Priorities: **P0** blocks the screens or is a security issue, **P1** a screen needs it, **P2** polish.

---

## P0

### H1: Customer replies must not be able to pose as staff

`SupportMessageRequest` (the body of `POST shop/support/{id}/reply/`) accepts `author_type` and `author_staff`. On the customer endpoints the server must **ignore both**: always set `author_type = customer` and `author_staff = null`. Otherwise a customer can post a message that renders as "Gifty from support". Please add a test for this. Also cap `body` length (for example 4,000 characters) and rate-limit replies per thread.

### H2: Failed refunds, what the buyer sees

The "Last attempt failed" banner and the "Update your payout number" card need to know why a refund failed and what the buyer can do. Add to `CustomerRefund` (list and detail):

| Field | Example | Use |
|---|---|---|
| `status` | `failed` (already in the enum) | Show the failed state |
| `failure` | `{code: "not_momo_registered", message, destination_masked: "024 •• •• 788", method: "momo_transfer", at}` | The red banner, in plain words (not the gateway's raw text) |
| `next_action` | `update_destination` · `store_credit_only` · `wait` · `none` | Which buttons to show |
| `retry_at` | date-time or null | "We retry within an hour" |
| `ticket` | `{id, subject}` or null | Link back to the conversation |

`failure.code` values we'd map to copy: `not_momo_registered`, `name_mismatch`, `account_closed`, `limit_exceeded`, `provider_unavailable`, `card_reversal_failed`, `unknown`.

### H3: Buyer requests a new destination for a failed refund (staff apply it)

Per D8 and D9, the buyer proposes and staff dispose:

```
POST shop/refunds/{id}/destination-request/   {phone, provider: mtn|vod|atl, account_name, challenge_id?, code?}
  → 403 step_up_required {challenge_id, masked_phone}   // first call: a code is sent to the phone on the account
  → 202 {request_id, ticket_id, refund: <CustomerRefund>}   // second call, with the code
  400 invalid_number | invalid_code | code_expired
  409 not_failed | request_pending
  429 too_many_attempts
```

- **What it creates:** a **destination request** on the refund (pending, approved or rejected), linked to the refund's ticket, or a new ticket "Refund for KG-…". It also posts an `event` message to that ticket: "Payout number submitted · support will check it".
- **What staff see:** the request with Paystack's resolved account name next to the one the buyer typed, and one button: **Apply & retry**. That resolves the refund with `manual_number` and posts "Payout number updated · refund re-queued for today", or rejects it with a reason.
- **Owner alert:** SMS the phone on file when a request is made.
- **Limits and audit:** at most 3 requests per refund, and every step goes to the audit log.

Until this exists, the frontend sends the same details as a message in the refund's conversation (no code step). Staff can act on it exactly as in the chat design.

### H4: Support contact details and hours

The designs show "Replies within 2 hours, 8am–7pm", "Message on WhatsApp" and "Call 030 290 1188". Add to `shop/config/`:

```
support: {
  whatsapp: "+233…",            // exists
  email: "…",                   // exists
  phone: "+233302901188",       // new
  hours: { days: [1,2,3,4,5,6], open: "08:00", close: "19:00", tz: "Africa/Accra" },
  reply_within_minutes: 120
}
```

The frontend works out "online" and "we reply within 2 hours" from these. Outside hours it says "We're back at 8am".

---

## P1

### H5: Thread list rows

The "My support tickets" rows (subject + Resolved / Open pill) and the help hub need, per thread:

- **Existing fields:** `subject`, `status`, `order`.
- **Order context:** `order_code`, `campaign_title`.
- **Latest message:** `last_message: {preview, author_type, at}`.
- **Unread:** `unread_count`, for customer-visible staff messages not yet read.
- **Ordering and filtering:** sort by latest activity, and filter with `?status=open|resolved`.

Status words: `open` → Open, `pending` → "Waiting for you" (support asked the buyer something), `resolved` → Resolved.

### H6: Thread detail for a chat view

Add to `SupportThread`:

- **Context line:** `context: {order_code, campaign_title}`, for "Ticket opened about order KG-09944 · Dell Latitude 5420".
- **Header agent:** `agent: {first_name: "Gifty", online: bool}` or null before anyone picks it up. First name only; never staff surnames or IDs.

Add to each message:

- **`kind`:** `text` · `event` · `action`.
  - **`event`:** the centred system chip, such as "Payout number updated · refund re-queued for today".
  - **`action`:** a structured card from support, such as `action: {type: "update_refund_destination", refund_id, title: "Update your payout number", body, cta: "Open secure form"}`. The frontend decides where the button goes and never follows a URL from the message.
- **`author_name`:** the staff first name, for staff messages.
- **`attachments`:** `[{url, name, content_type, size}]` (see H9).
- **`client_id`:** echoed back, so an optimistic message can be matched and never shown twice.

### H7: Live updates and read state

Chat must update without a reload.

- **Minimum:** `GET shop/support/{id}/messages/?after=<message_id>` returning only new messages, with `ETag` / `304`. The frontend polls every 4s while the thread is visible and backs off to 30s when hidden.
- **Better:** server-sent events at `GET shop/support/{id}/stream/`.
- **Read state:** `POST shop/support/{id}/read/` marks messages read, and `GET shop/support/unread-count/` drives the badge.
- **Replies in the feed:** a staff reply creates a feed item (A1) with `kind: support_reply` and `link {type: "ticket", id}`, so it appears in Updates and on the bell.

### H8: Start a conversation in one call, with a topic

The help hub's rows open a thread about a specific problem. Extend `POST shop/support/`:

```
{subject?, order?, topic: delivery|refund|address|damaged|payment|other, body, attachments?: [upload_id], client_id}
```

The server writes the first message and a subject if none is given ("Refund for KG-09944"). Please also dedupe: an open thread with the same order and topic returns the existing thread (`200 {id, existing: true}`) instead of opening a duplicate.

### H9: Attachments

Photos for damage reports and screenshots. Reuse the signed upload flow (`shop/uploads/sign/`) with `purpose: "support"`:

- **Types and sizes:** images (JPEG, PNG, WebP, HEIC) and PDF, at most 10 MB each and 5 per message.
- **Safety:** strip EXIF location and scan uploads.
- **Access:** the URLs returned are short-lived and signed.

### H10: Damage reports within the window

"Damaged on arrival: report within 48 hours for replacement or refund." Add:

- **Window:** `damage_report_hours: 48` in `shop/config/`.
- **Delivery time:** `delivered_at` on orders.
- **Report:** `topic: damaged` on H8 with **at least one photo required**. The server rejects a report after the window with `409 window_closed {closed_at}`, and the frontend then offers "Contact support" instead.
- **Resolution:** `replacement` or `refund`, surfaced as an event message.

---

## P2

### H11: Help articles

The help hub has search and two sections: "About an order" and "How group buying works". **This needs a decision:**

- **(a) Written in the frontend.** It ships now; editing needs a deploy.
- **(b) Managed in the backend.** Add `GET shop/help/?q=` returning sections with articles `{slug, title, summary, body_markdown, related_actions}` and `GET shop/help/{slug}/`. Ops can then edit without a deploy, and search can match synonyms ("parcel" finds "delivery").

In either case, several rows open a **flow** rather than an article:

- **Where is my delivery?** Pick an order, then its tracking.
- **My refund hasn't arrived.** The refunds list, then the failed refund.
- **Change my delivery address.** Pick an order, then change the address (A11).
- **The item arrived damaged.** The damage report (H10).

### H12: Store credit instead

`POST shop/refunds/{id}/accept-store-credit/` exists. Please make sure it:

- **Returns** the new wallet balance.
- **Posts an event** to the linked ticket.
- **Refuses conflicts** with `409 already_requeued` if a destination change is in flight.

---

## Frontend plan (after the decisions)

| Design | Route | Notes |
|---|---|---|
| How it works | `/how-it-works` | Steps and refund policy on the left; "Talk to us", common questions and my tickets on the right (stacked on phones) |
| Help & support | `/support` | Search, two sections, "Still need a human?" |
| Support thread | `/support/[id]` | Chat: context line, bubbles, event chips, action cards, optimistic send, live updates |
| Failed refund | `/account/refunds/[id]/destination` | Banner, number, network, name, "Confirm — retry refund", "Take it as store credit instead" |

Until each item lands, the screens fall back as in earlier phases:

- **Contact details:** hidden unless configured.
- **Chat:** shows `text` messages and polls the whole thread.
- **Refund destination form:** shows "Contact support" instead of the form.
