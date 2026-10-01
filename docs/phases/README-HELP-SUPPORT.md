# Phase: help, support chat and failed refunds

Four designs, responsive, in the app's existing visual language. Backend contract: `docs/API-GAPS-HELP-SUPPORT.md` (H1–H12).

## Screens → routes

| Design | Route | Notes |
|---|---|---|
| How it works | `/how-it-works` | Three steps, refund policy with its three tiles, and a sidebar (Talk to us, common questions, my support tickets). The sidebar stacks under the content on phones. |
| Help & support | `/support` | Public. Live search (results replace the sections as you type), "About an order", "How group buying works", "Still need a human?". Signed-in buyers also see **Your conversations**. |
| Support thread | `/support/[id]` | Full-screen on phones, a card on desktop. Context line, navy/white bubbles, action cards, event chips, composer. |
| Failed refund | `/account/refunds/[id]/destination` | Why it failed, number (+233), network (detected from the number, overridable), name on account, info note, "Confirm — retry refund", "Take it as store credit instead". |

Supporting routes:

- **`/support/help/[slug]`:** help articles.
- **`/support/pick?for=tracking|address|damaged`:** "which order?", listing only orders that fit the flow.
- **`/support/new?topic=&order=`:** start a conversation.
- **Redirect:** `/support?order=` now forwards to `/support/new?order=`, so older "Contact support" links keep working.
- **Refunds list:** a failed refund shows **Needs attention · Fix it** and opens the form.

## Decisions

- **D8:** only support staff redirect a failed refund. The destination form is a **request**: support checks the name and retries. Nothing is sent automatically, and the success screen says so.
- **D9:** the request is protected by a name match (staff check it) and a code sent to the phone on the account. The code sheet appears when the API answers `403 step_up_required`.
- **D10:** help articles live in the frontend (`src/features/support/help-content.ts`). Answers state only how the product works.

## Chat behaviour

- **Live updates:** it polls every **4s** while visible and **30s** when hidden, and immediately when the tab comes back or after you send. Polls are marked `x-passive-request`, so they don't keep an idle session alive.
- **Optimistic send:** each message carries a `client_id` and appears at once as "Sending…". The confirmed copy swaps in quietly; a failure shows "Not sent · Retry".
- **Scrolling:** it stays at the newest message while you're at the bottom. Otherwise it shows an "N new messages" pill.
- **Animation:** only new messages animate, rising from their own side; history doesn't replay on load. Event chips pop in.
- **Action cards:** the button's destination is decided by the frontend from `action.type`. It never follows a URL from the message.
- **Composer:** Enter sends, Shift+Enter adds a line, and the box grows to five lines. There's a note when the conversation is resolved.
- **Security:** only `body` and `client_id` are ever sent (see H1). The backend must still ignore `author_type` from customers.

## Until the backend lands

| Item | Today |
|---|---|
| H2 failure details | Generic "Last attempt failed" copy |
| H3 destination request | Details are sent as a message in the refund's conversation (an open thread for that order, or a new "Refund for …" one); no code step |
| H4 contact details | Buttons only for configured contacts (`NEXT_PUBLIC_SUPPORT_PHONE` now exists); the reply-time and hours line is hidden until configured |
| H5/H6 thread fields | Context line built from the order; presence from opening hours ("Support team · online"); text messages only |
| H7 live updates | Polls the whole thread |
| H8 topic in one call | Create, then reply (as before) |
| H10 damage window | Neutral "report it with photos" copy |

## Deliberate differences from the designs

- **Brand:** "Ekatostore", not "Ekatoshop".
- **Step 2 copy:** "we place the order" rather than "we order the same day", which is an operational promise the backend doesn't guarantee.
- **Damage window:** the tile shows the hours only when configured.
- **Help hub:** shows your conversations when signed in.
- **Tab bar:** hidden on the chat and forms.
- **Phone headers:** the phone back bar is now solid (no translucency), matching the other navigation fixes.
