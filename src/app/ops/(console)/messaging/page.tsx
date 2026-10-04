import Link from "next/link";

import { LinkArrow } from "@/components/ui/link-arrow";
import { PageLinks, PagePanel } from "@/components/ui";
import { can } from "@/features/auth/permissions";
import { LogPanel } from "@/features/messaging/components/log-panel";
import { NewTemplateButton } from "@/features/messaging/components/new-template-dialog";
import { TemplateEditor } from "@/features/messaging/components/template-editor";
import { TemplatesTable } from "@/features/messaging/components/templates-table";
import { listLog, listTemplates } from "@/features/messaging/queries";
import type { LogChannel, LogQuery, LogStatus } from "@/features/messaging/types";
import { guardArea } from "@/features/ops/guard";

export const metadata = { title: "Messaging" };
export const dynamic = "force-dynamic";

const PAGE_SIZE = 25;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/**
 * Messaging (wireframe 34): templates on the left, the selected template's
 * editor on the right (`?template=`). The send log stays at `?tab=log`.
 */
export default async function MessagingPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await guardArea("messaging");
  const canEdit = can(me, "messaging", "edit");
  const sp = await searchParams;

  if (first(sp.tab) === "log") {
    const pageParam = Number.parseInt(first(sp.page) ?? "1", 10);
    const page = Number.isFinite(pageParam) && pageParam > 0 ? pageParam : 1;
    const query: LogQuery = {
      page,
      ...(first(sp.channel) ? { channel: first(sp.channel) as LogChannel } : {}),
      ...(first(sp.status) ? { status: first(sp.status) as LogStatus } : {}),
    };
    const data = await listLog(query);
    const href = (p: number) => {
      const q = new URLSearchParams({ tab: "log" });
      for (const k of ["channel", "status"]) {
        const v = first(sp[k]);
        if (v) q.set(k, v);
      }
      q.set("page", String(p));
      return `/ops/messaging?${q.toString()}`;
    };
    return (
      <div className="flex flex-col gap-3">
        <Link href="/ops/messaging" className="px-1 text-caption text-secondary-text hover:text-ink">
          <LinkArrow back />Templates
        </Link>
        <PagePanel title="Send log">
          <LogPanel rows={data.results} canDrain={canEdit} />
          {data.count > PAGE_SIZE ? <PageLinks page={page} totalPages={Math.ceil(data.count / PAGE_SIZE)} hrefFor={href} /> : null}
        </PagePanel>
      </div>
    );
  }

  const templates = await listTemplates();
  const sorted = [...templates].sort((a, b) => (a.state === b.state ? a.key.localeCompare(b.key) : a.state === "active" ? -1 : 1));
  const selected = sorted.find((t) => t.id === first(sp.template)) ?? sorted[0] ?? null;

  return (
    <div className="flex flex-col gap-3">
      <PagePanel title="Messaging" actions={canEdit ? <NewTemplateButton /> : null}>
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
          <TemplatesTable templates={sorted} selectedId={selected?.id ?? null} hrefFor={(id) => `/ops/messaging?template=${id}`} />
          {selected ? <TemplateEditor key={selected.id} template={selected} canEdit={canEdit} /> : null}
        </div>
      </PagePanel>
      <Link href="/ops/messaging?tab=log" className="px-1 text-body text-accent hover:underline">
        Send log<LinkArrow />
      </Link>
    </div>
  );
}
