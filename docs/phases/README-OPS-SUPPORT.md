# Phase: ops support inbox

Staff answer customer conversations in the Ops console. It matches the backend contract of 28 Sep 2026 (`engagement/support/`).

## Screens

| Where | What |
|---|---|
| **Side nav → Ops → Support** (`/ops/support`) | Needs `messaging: view`. The unread badge counts open conversations with unread customer messages. |
| **Inbox** | Tabs: Open · Waiting for customer · Resolved, with counts. Search covers customer, phone and order code; filters cover topic, Unread, Has refund, and Mine (shown once the API returns `assigned_to`). Rows show subject, customer, order code, the last message ("You:" for staff) and time, and a **waiting** timer coloured against the configured reply promise (grey, then amber at 75%, red when late). The list refreshes every 15s while visible. |
| **Conversation** (`/ops/support/[id]`) | The customer on the left, staff on the right (navy), grey event chips and action cards. Reply with Enter (Shift+Enter for a new line), attach up to 5 images or PDFs (10 MB each) through the Cloudinary sign flow (`platform/uploads/sign/`, folder `misc`), and use **Send action card** ("Update your payout number" when a refund is linked, or "See your refunds"), **Resolve**, and **Assign to me / Unassign**. It polls every 4s while visible and marks the thread read. Replies are optimistic, with a `client_id`. A side panel shows the customer (with a link to the profile), the order, the refund and their other conversations. |
| **Customer profile** | A new **Support** tab lists that customer's threads. |
| **Order detail** | A **Support** card lists the order's threads. |
| **Refund detail** | A **Conversation** card with **Open conversation** when the refund has a thread. |
| **Staff alerts** | Alert targets of type `supportthread`, `support`, `thread` or `conversation` open `/ops/support/{id}`. |

Resolving a failed refund stays on the Refunds screen. After **Resolve** succeeds there, the frontend posts an **event** to the refund's thread: "Payout number updated · refund re-sent to Telecel 055 •• •• 043", "₵5,400 added to your store credit" or "Refund re-sent". This is best effort and never fails the refund action.

## Contract the frontend assumes (please confirm)

**List** `GET engagement/support/`

- **Query parameters:**
  - `status`
  - `search` (customer name, phone, order code)
  - `topic`
  - `unread=true`
  - `has_refund=true`
  - `assigned=me`
  - `customer=<id>`, `order=<id>`, `refund=<id>`
  - `ordering=-last_activity_at`
  - `page`, `page_size`
- **Response:** paginated (`count`, `next`, `results`).
- **Scoped lists:** customer, order and refund lists are re-filtered on our side as a safety net.

**Row / detail fields:**

- **Customer:** `customer: {id, full_name, phone}`.
- **Links:** `order`, `order_code`, `refund`, `refund_code`.
- **Topic:** `topic`.
- **Activity:** `last_message: {preview, author_type, at}` and `last_activity_at`.
- **Waiting:** `unread_count` and `waiting_since`, the time of the first customer message after the last staff reply.
- **Assignment:** `assigned_to: {id, name} | null`. Omit the field entirely while assignment doesn't exist.

`customer`, `order` and `refund` may each be an **id string or an object** (`{id, code, …}`). Both shapes are read through `refId()` and `refCode()`, and links always use the id. This was fixed after `order` arrived as an object. When summary fields are missing, they're derived from `messages`.

**Messages:**

- **Common fields:** `kind: text|event|action`, `author_type: customer|staff|system`, `author_name` (staff first name), `body`, `created_at`.
- **Action cards:** `action: {type, refund_id, title, body, cta}`.
- **Attachments:** `attachments: [{url, name, content_type, size}]`.
- **Deduplication:** `client_id`, echoed back.

**Actions:**

- **`POST support/{id}/reply/ {body, kind?, action?, attachments?, client_id}`:** reply.
- **`POST support/{id}/resolve/`:** a 403 is shown as "An Owner can grant Messaging: edit in Settings → Roles".
- **`POST support/{id}/read/`:** staff read state; best effort.
- **`POST support/{id}/assign/ {assignee: "me" | null}`:** optional.

**Other:**

- **Badge count:** `GET support/?status=open&unread=true&page_size=1`.
- **Action types the customer app routes:** `update_refund_destination` (with `refund_id`) goes to `/account/refunds/{id}/destination`, and `view_refunds` goes to `/account/refunds`. Anything else renders without a button.
- **Customer-side chat:** it now shows attachments sent by staff.
