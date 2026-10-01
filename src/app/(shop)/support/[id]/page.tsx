import { notFound, redirect } from "next/navigation";

import { fetchOrderX } from "@/features/account/server";
import { getPublicConfig } from "@/features/auth/public-info";
import { Chat } from "@/features/support/components/chat";
import { fetchTicket } from "@/features/support/server";
import { availability } from "@/features/support/support-view";
import { hasSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const t = await fetchTicket((await params).id).catch(() => null);
  return { title: t?.subject ?? "Conversation" };
}

/** Support thread (design). */
export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!(await hasSession("customer"))) redirect(`/login?next=${encodeURIComponent(`/support/${id}`)}`);
  const [ticket, config] = await Promise.all([fetchTicket(id), getPublicConfig()]);
  if (!ticket) notFound();

  // "Ticket opened about order KG-09944 · Dell Latitude 5420" - from the API (H6) or the order itself.
  let context: string | null = ticket.context ? `Ticket opened about order ${ticket.context.order_code} · ${ticket.context.campaign_title}` : null;
  if (!context && ticket.order) {
    const o = await fetchOrderX(ticket.order).catch(() => null);
    if (o) context = `Ticket opened about order ${o.code} · ${o.campaign_title}`;
  }
  const serverNow = new Date().toISOString();
  const open = availability(config.support.hours, new Date(serverNow));
  const presence = ticket.agent
    ? { label: `${ticket.agent.first_name} from support · ${ticket.agent.online ? "online" : "away"}`, online: ticket.agent.online }
    : open
      ? { label: `Support team · ${open.open ? "online" : open.label.charAt(0).toLowerCase() + open.label.slice(1)}`, online: open.open }
      : { label: "Support team", online: false };

  return <Chat ticket={ticket} context={context} presence={presence} serverNow={serverNow} />;
}
