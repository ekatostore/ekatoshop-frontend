import Link from "next/link";

import { MobileRow, MobileRows } from "@/components/ui";
import { cn } from "@/lib/cn";

import { CHANNEL_LABEL, channelsOf } from "../sms";
import type { MessageTemplate } from "../types";

const HEAD = "type-table-head whitespace-nowrap px-3 py-2.5 text-left";
const n = new Intl.NumberFormat("en-GH");

/** Templates table (wireframe 34, left). Rows select the editor. */
export function TemplatesTable({
  templates,
  selectedId,
  hrefFor,
}: {
  templates: MessageTemplate[];
  selectedId: string | null;
  hrefFor: (id: string) => string;
}) {
  const channels = (t: MessageTemplate) => channelsOf(t.channels).map((c) => CHANNEL_LABEL[c] ?? c).join(" · ") || "-";
  if (templates.length === 0) {
    return (
      <p className="rounded-card border border-border-card bg-surface px-5 py-8 text-center text-body text-secondary-text">
        No templates yet. Create the first one with New template.
      </p>
    );
  }
  return (
    <>
      <div className="hidden overflow-hidden rounded-card border border-border-card bg-surface md:block">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-body">
            <thead className="border-border-hairline border-b bg-table-head">
              <tr>
                <th className={`${HEAD} pl-4`}>Template</th>
                <th className={HEAD}>Channels</th>
                <th className={HEAD}>Trigger</th>
                <th className={HEAD}>Sent 30d</th>
                <th className={`${HEAD} pr-4`}>State</th>
              </tr>
            </thead>
            <tbody>
              {templates.map((t) => {
                const live = t.state === "active";
                const on = t.id === selectedId;
                return (
                  <tr key={t.id} aria-selected={on} className={cn("border-border-hairline border-b last:border-0", on ? "bg-accent/5" : "hover:bg-table-head", !live && "text-muted")}>
                    <td className="py-3 pr-3 pl-4">
                      <Link href={hrefFor(t.id)} scroll={false} className={cn("font-bold hover:underline", live ? "text-ink" : "text-muted")}>
                        {t.key}
                      </Link>
                      <span className="block text-caption text-secondary-text">{t.name}</span>
                    </td>
                    <td className="px-3 py-3 font-mono text-secondary-text">{channels(t)}</td>
                    <td className={cn("px-3 py-3", live ? "text-ink" : "text-muted")}>{t.trigger_event || "-"}</td>
                    <td className={cn("px-3 py-3 font-mono", live ? "text-ink" : "text-muted")}>{typeof t.sent_30d === "number" ? n.format(t.sent_30d) : "-"}</td>
                    <td className={cn("py-3 pr-4 pl-3 font-semibold", live ? "text-signal-good" : "text-muted")}>{live ? "Live" : "Draft"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      <MobileRows>
        {templates.map((t) => (
          <MobileRow
            key={t.id}
            href={`${hrefFor(t.id)}#template-editor`}
            selected={t.id === selectedId}
            title={<span className="font-mono">{t.key}</span>}
            trailing={<span className={t.state === "active" ? "text-signal-good" : "text-muted"}>{t.state === "active" ? "Live" : "Draft"}</span>}
            meta={`${t.name} · ${channels(t)} · ${t.trigger_event || "no trigger"}`}
          />
        ))}
      </MobileRows>
    </>
  );
}
