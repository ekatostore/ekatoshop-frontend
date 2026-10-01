"use client";

import { Bookmark, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { Card, EmptyState } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";

import type { SavedCampaign } from "../types";

/**
 * Saved list. The saved endpoint returns titles + ids only (no image/price), so
 * these are rows rather than full cards - richer cards would need the endpoint
 * to embed a campaign summary, or a fetch per id. Removal is optimistic.
 */
export function SavedList({ initial }: { initial: SavedCampaign[] }) {
  const [rows, setRows] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);

  async function remove(row: SavedCampaign) {
    setBusy(row.id);
    const snapshot = rows;
    setRows((current) => current.filter((item) => item.id !== row.id));
    try {
      await unwrap(api.DELETE("/api/v1/shop/saved/{id}/", { params: { path: { id: row.id } } }));
    } catch {
      setRows(snapshot);
      toast.error("Couldn't remove that. Try again.");
    } finally {
      setBusy(null);
    }
  }

  if (rows.length === 0) {
    return (
      <EmptyState
        icon={Bookmark}
        title="Nothing saved yet"
        description="Tap the bookmark on any group buy to keep it here."
        action={
          <Link
            href="/browse"
            className="font-medium text-accent hover:underline"
          >
            Browse group buys
          </Link>
        }
      />
    );
  }

  return (
    <Card>
      <ul className="divide-y divide-border-hairline">
        {rows.map((row) => (
          <li key={row.id} className="flex items-center gap-3 px-4 py-3">
            <Link
              href={`/campaigns/${row.campaign}`}
              className="min-w-0 flex-1 truncate font-medium text-body text-ink hover:text-accent"
            >
              {row.campaign_title}
            </Link>
            <button
              type="button"
              onClick={() => remove(row)}
              disabled={busy === row.id}
              aria-label={`Remove ${row.campaign_title}`}
              className="grid size-9 shrink-0 place-items-center rounded-btn-desktop text-secondary-text hover:bg-background-modal hover:text-danger disabled:opacity-50"
            >
              <Trash2 className="size-4" />
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}
