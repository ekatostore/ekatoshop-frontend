"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

import { Button, EmptyState, Pill, Select, Table, TableScroll, TBody, Td, Th, THead, Tr } from "@/components/ui";
import { formatDateTime } from "@/lib/format/date";

import { drainOutbox } from "../actions";
import type { NotificationLog } from "../types";

function statusTone(status?: string): "good" | "warn" | "bad" | "neutral" {
  if (status === "sent") return "good";
  if (status === "failed") return "bad";
  if (status === "skipped") return "neutral";
  return "warn";
}

export function LogPanel({ rows, canDrain }: { rows: NotificationLog[]; canDrain: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();

  function setParam(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    next.set("tab", "log");
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete("page");
    router.push(`/ops/messaging?${next.toString()}`);
  }

  function drain() {
    startTransition(async () => {
      const res = await drainOutbox();
      if (!res.ok) {
        toast.error(res.error.detail);
        return;
      }
      toast.success(`Drained - ${res.data.processed} sent`);
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-2">
          <div className="w-36">
            <Select value={params.get("channel") ?? ""} onChange={(e) => setParam("channel", e.target.value)} aria-label="Channel">
              <option value="">All channels</option><option value="sms">SMS</option><option value="push">Push</option><option value="whatsapp">WhatsApp</option><option value="email">Email</option>
            </Select>
          </div>
          <div className="w-36">
            <Select value={params.get("status") ?? ""} onChange={(e) => setParam("status", e.target.value)} aria-label="Status">
              <option value="">All statuses</option><option value="queued">Queued</option><option value="sent">Sent</option><option value="failed">Failed</option><option value="skipped">Skipped</option>
            </Select>
          </div>
        </div>
        {canDrain ? <Button intent="ghost" size="desktop" loading={pending} onClick={drain}>Drain outbox</Button> : null}
      </div>

      {rows.length === 0 ? (
        <EmptyState title="No messages" description="Sent notifications appear here." />
      ) : (
        <TableScroll className="rounded-card border border-border-card bg-surface">
          <Table>
            <THead><Tr><Th>When</Th><Th>Channel</Th><Th>Subject</Th><Th>Status</Th><Th className="text-right">Cost</Th></Tr></THead>
            <TBody>
              {rows.map((row) => (
                <Tr key={row.id}>
                  <Td className="whitespace-nowrap text-secondary-text">{formatDateTime(row.sent_at ?? row.created_at)}</Td>
                  <Td className="capitalize">{row.channel}</Td>
                  <Td className="max-w-xs truncate text-ink">{row.subject || "-"}</Td>
                  <Td><Pill tone={statusTone(row.status)}>{row.status ?? "queued"}</Pill></Td>
                  <Td className="text-right font-mono">{row.cost ?? "-"}</Td>
                </Tr>
              ))}
            </TBody>
          </Table>
        </TableScroll>
      )}
    </div>
  );
}
