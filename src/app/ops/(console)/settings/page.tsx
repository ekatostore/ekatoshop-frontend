import { format, parseISO } from "date-fns";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { LinkArrow } from "@/components/ui/link-arrow";
import { PagePanel } from "@/components/ui";
import { can, canMoveMoney } from "@/features/auth/permissions";
import { getCatalogLookups, listDutyClasses, listFxRates } from "@/features/catalog/queries";
import { effectiveDutyClass } from "@/features/catalog/category-order";
import { listTemplates } from "@/features/messaging/queries";
import { listCampaigns } from "@/features/ops-campaigns/queries";
import { getFinancialSummary } from "@/features/ops-ledger/queries";
import { ChannelsPanel } from "@/features/platform/components/channels-panel";
import { DataPanel } from "@/features/platform/components/data-panel";
import { SettingsGroups } from "@/features/platform/components/settings-groups";
import { SettingsSchemaForm } from "@/features/platform/components/settings-schema-form";
import { getSettings, getSettingsSchema, listAudit, listChannels, listExportJobs } from "@/features/platform/queries";
import { unknownKeys } from "@/features/platform/settings/keys";
import type { PaymentMethod } from "@/features/platform/settings/payment-types";
import { SettingsScreen, type SettingsTabData } from "@/features/platform/settings/settings-screen";
import type { SettingsGroupName } from "@/features/platform/types";

type SettingsTabKey = SettingsTabData["tab"];
import { guardArea } from "@/features/ops/guard";
import { rawServerJson } from "@/lib/api/raw-server";

export const metadata = { title: "Settings" };
export const dynamic = "force-dynamic";

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const DESIGNED: SettingsTabKey[] = ["campaigns", "refunds", "money", "tax", "notifications"];
const GROUP: Record<SettingsTabKey, SettingsGroupName> = { campaigns: "campaign", refunds: "refund", money: "money", tax: "tax", notifications: "notifications" };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-/i;

function MoreSettings({ current }: { current?: string }) {
  const links = [
    { href: "/ops/settings?tab=advanced#settings-company", label: "Company profile" },
    { href: "/ops/settings/users", label: "Admin users & roles" },
    { href: "/ops/settings?tab=channels", label: "Channel providers", key: "channels" },
    { href: "/ops/settings/audit", label: "Audit log", key: "audit" },
    { href: "/ops/settings?tab=data", label: "Data import & export", key: "data" },
    { href: "/ops/settings?tab=advanced", label: "All settings (advanced)", key: "advanced" },
  ];
  return (
    <nav aria-label="More settings" className="flex flex-wrap gap-x-4 gap-y-1 px-1 text-body">
      {links.map((l) => (
        <Link key={l.href} href={l.href} aria-current={l.key === current ? "page" : undefined} className={l.key === current ? "font-semibold text-ink" : "text-accent hover:underline"}>
          {l.label}
        </Link>
      ))}
    </nav>
  );
}

async function lastEdited(): Promise<string | null> {
  const row = (await listAudit({ search: "settings" }).catch(() => null))?.results[0];
  if (!row) return null;
  // actor is a UUID; the display name comes in actor_name (null actor = a job).
  const name = row.actor_name?.trim();
  const who = name && !UUID.test(name) ? name : row.actor ? "a staff member" : "the system";
  return `${who}, ${format(parseISO(row.occurred_at), "d MMM")}`;
}

async function paymentMethods(): Promise<PaymentMethod[] | null> {
  try {
    const data = await rawServerJson<PaymentMethod[] | { results: PaymentMethod[] }>("staff", "/api/v1/finance/payment-methods/");
    return Array.isArray(data) ? data : data.results;
  } catch {
    return null;
  }
}

/**
 * /ops/settings - Campaigns · Refunds · Money · Tax & duty · Notifications
 * (wireframe 40, editors 41). `?tab=roles` moved to /ops/settings/users;
 * channels, audit, data and the raw schema form stay reachable below.
 */
export default async function SettingsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await guardArea("settings_admin");
  const canEdit = can(me, "settings_admin", "edit");
  const raw = first((await searchParams).tab) ?? "campaigns";
  if (raw === "roles") redirect("/ops/settings/users");
  if (raw === "audit") {
    const q = first((await searchParams).q);
    redirect(q ? `/ops/settings/audit?q=${encodeURIComponent(q)}` : "/ops/settings/audit");
  }

  if (!DESIGNED.includes(raw as SettingsTabKey)) {
    let body: ReactNode;
    let title = "Settings";
    if (raw === "channels") {
      title = "Channel providers";
      body = <ChannelsPanel items={await listChannels()} canEdit={canEdit} />;
    } else if (raw === "data") {
      title = "Data import & export";
      body = <DataPanel jobs={await listExportJobs()} canExportCustomers={can(me, "orders_customers", "edit")} canImport={can(me, "campaigns", "edit")} />;
    } else {
      title = "All settings (advanced)";
      const schema = await getSettingsSchema().catch(() => []);
      body = schema.length > 0 ? <SettingsSchemaForm groups={schema} canEdit={canEdit} /> : <SettingsGroups settings={await getSettings()} canEdit={canEdit} />;
    }
    return (
      <div className="flex flex-col gap-3">
        <Link href="/ops/settings" className="px-1 text-caption text-secondary-text hover:text-ink">
          <LinkArrow back />Settings
        </Link>
        <PagePanel title={title}>{body}</PagePanel>
        <MoreSettings current={raw} />
      </div>
    );
  }

  const tab = raw as SettingsTabKey;
  const [settings, schema, edited] = await Promise.all([getSettings(), getSettingsSchema().catch(() => null), lastEdited()]);
  const schemaKeys = schema ? new Set(schema.flatMap((g) => g.fields.flatMap((f) => [f.key, `${g.group}.${f.key}`]))) : null;
  const unknown = unknownKeys(GROUP[tab], schemaKeys).map((k) => `${GROUP[tab]}.${k}`);

  let data: SettingsTabData;
  if (tab === "campaigns" || tab === "refunds") data = { tab };
  else if (tab === "money") {
    const [methods, fx, fin] = await Promise.all([
      paymentMethods(),
      listFxRates({ page: 1 }).catch(() => null),
      can(me, "ledger_finance", "view") ? getFinancialSummary().catch(() => null) : Promise.resolve(null),
    ]);
    const latest = [...(fx?.results ?? [])].sort((a, b) => b.date.localeCompare(a.date))[0];
    const cover = fin?.float_cover_ratio != null ? Number(fin.float_cover_ratio) : null;
    data = {
      tab,
      methods,
      fxRate: latest ? (latest.effective_rate ?? latest.cny_to_ghs) : null,
      coverNow: cover !== null && Number.isFinite(cover) ? cover : null,
      canMoney: canMoveMoney(me),
    };
  } else if (tab === "tax") {
    const [duty, lookups, live] = await Promise.all([
      listDutyClasses().catch(() => null),
      getCatalogLookups().catch(() => null),
      listCampaigns({ status__in: ["live", "closing"] }).catch(() => null),
    ]);
    const categories = lookups?.categories ?? [];
    const liveByClass: Record<string, number> = {};
    for (const c of live?.results ?? []) {
      const cat = categories.find((x) => x.id === c.category);
      const cls = cat ? effectiveDutyClass(cat, categories) : null;
      if (cls) liveByClass[cls] = (liveByClass[cls] ?? 0) + 1;
    }
    data = { tab, dutyClasses: duty?.results ?? [], categories, liveByClass };
  } else {
    const [channels, templates] = await Promise.all([listChannels().catch(() => []), listTemplates().catch(() => [])]);
    data = { tab, channels, templates };
  }

  return (
    <div className="flex flex-col gap-3">
      <SettingsScreen data={data} settings={settings} lastEdited={edited} canEdit={canEdit} unknown={unknown} />
      <MoreSettings />
    </div>
  );
}
