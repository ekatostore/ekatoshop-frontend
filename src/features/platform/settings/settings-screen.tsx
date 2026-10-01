"use client";

import type { Category, DutyClass } from "@/features/catalog/types";
import type { MessageTemplate } from "@/features/messaging/types";

import type { ChannelConfig, Settings } from "../types";
import { CampaignsTab } from "./campaigns-tab";
import { MoneyTab } from "./money-tab";
import { NotificationsTab } from "./notifications-tab";
import type { PaymentMethod } from "./payment-types";
import { RefundsTab } from "./refunds-tab";
import { type SettingsTabKey, SettingsShell } from "./settings-shell";
import { TaxTab } from "./tax-tab";

/** Per-tab data the server page loads. Everything here is plain JSON. */
export type SettingsTabData =
  | { tab: "campaigns" }
  | { tab: "refunds" }
  | { tab: "money"; methods: PaymentMethod[] | null; fxRate: string | null; coverNow: number | null; canMoney: boolean }
  | { tab: "tax"; dutyClasses: DutyClass[]; categories: Category[]; liveByClass: Record<string, number> }
  | { tab: "notifications"; channels: ChannelConfig[]; templates: MessageTemplate[] };

/**
 * The only client entry for /ops/settings: the shell plus the selected tab.
 * Keeping one boundary per route means the server page never imports a
 * client module that other client modules import too.
 */
export function SettingsScreen({
  data,
  settings,
  lastEdited,
  canEdit,
  unknown,
}: {
  data: SettingsTabData;
  settings: Settings;
  lastEdited: string | null;
  canEdit: boolean;
  unknown: string[];
}) {
  const tab: SettingsTabKey = data.tab;
  return (
    <SettingsShell
      key={tab}
      tab={tab}
      settings={settings}
      templates={data.tab === "notifications" ? data.templates : []}
      lastEdited={lastEdited}
      canEdit={canEdit}
      unknown={unknown}
    >
      {data.tab === "campaigns" ? <CampaignsTab /> : null}
      {data.tab === "refunds" ? <RefundsTab /> : null}
      {data.tab === "money" ? <MoneyTab methods={data.methods} fxRate={data.fxRate} coverNow={data.coverNow} canMoney={data.canMoney} /> : null}
      {data.tab === "tax" ? <TaxTab dutyClasses={data.dutyClasses} categories={data.categories} liveByClass={data.liveByClass} canEditDuty={canEdit} /> : null}
      {data.tab === "notifications" ? <NotificationsTab channels={data.channels} templates={data.templates} /> : null}
    </SettingsShell>
  );
}
