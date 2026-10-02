import type { ChannelConfig } from "./types";

/**
 * Channel status pill: Off, On, a restricted mode ("Receipts only") - or "Not
 * connected" when no provider is set up (WhatsApp and push today; email/SMS
 * without their API key). Such a channel can't be switched on, and its messages
 * fail rather than show as sent.
 */
export function channelStatus(c: ChannelConfig): { label: string; tone: "good" | "warn" | "neutral" } {
  if (c.connected === false) return c.is_active ? { label: "On · not connected", tone: "warn" } : { label: "Not connected", tone: "neutral" };
  if (!c.is_active) return { label: "Off", tone: "neutral" };
  if (c.mode === "receipts_only") return { label: "Receipts only", tone: "warn" };
  return { label: "On", tone: "good" };
}
