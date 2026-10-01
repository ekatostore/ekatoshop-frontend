"use client";

import { ChevronDown, Trash2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button, Dialog, Field, Input, Menu, MenuItem, MenuLabel, MenuSeparator } from "@/components/ui";
import { buttonVariants } from "@/components/ui/variants";
import { useOpsFiltersStore, type SavedView } from "@/stores";

/**
 * "Saved views ▾" - named filter sets for Master orders, kept per browser in
 * the ops-filters store (the backend has no saved-view model yet; see gaps).
 */
export function SavedViewsMenu({ basePath = "/ops/orders" }: { basePath?: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const allViews = useOpsFiltersStore((s) => s.views);
  const saveView = useOpsFiltersStore((s) => s.saveView);
  const removeView = useOpsFiltersStore((s) => s.removeView);
  const [mounted, setMounted] = useState(false);
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState("");

  // Views come from localStorage - render them only after hydration.
  useEffect(() => setMounted(true), []);
  const views: SavedView[] = mounted ? allViews.filter((v) => v.area === "orders") : [];
  const current = params.toString();

  function save() {
    const trimmed = name.trim();
    if (!trimmed) return;
    saveView({ name: trimmed, area: "orders", query: current });
    toast.success(`Saved view "${trimmed}"`);
    setName("");
    setNaming(false);
  }

  return (
    <>
      <Menu
        trigger={
          <span className={buttonVariants({ intent: "ghost", size: "desktop" })}>
            Saved views <ChevronDown className="size-3.5" aria-hidden />
          </span>
        }
      >
        {views.length === 0 ? (
          <MenuLabel>No saved views yet</MenuLabel>
        ) : (
          views.map((view) => (
            <div key={view.id} className="flex items-center gap-1">
              <div className="min-w-0 flex-1">
                <MenuItem onSelect={() => router.push(view.query ? `${basePath}?${view.query}` : basePath)}>
                  <span className="truncate">{view.name}</span>
                </MenuItem>
              </div>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  removeView(view.id);
                }}
                aria-label={`Delete view ${view.name}`}
                className="grid size-7 shrink-0 place-items-center rounded-input-sm text-muted hover:bg-background-modal hover:text-danger"
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
          ))
        )}
        <MenuSeparator />
        <MenuItem onSelect={() => setNaming(true)}>Save current view…</MenuItem>
      </Menu>

      <Dialog
        open={naming}
        onClose={() => setNaming(false)}
        hideClose
        title="Save this view"
        description="Keeps the current tab, search and filters under a name."
        footer={
          <>
            <Button intent="ghost" size="desktop" onClick={() => setNaming(false)}>
              Cancel
            </Button>
            <Button size="desktop" disabled={!name.trim()} onClick={save}>
              Save view
            </Button>
          </>
        }
      >
        <Field quiet label="Name">
          {(f) => (
            <Input
              {...f}
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  save();
                }
              }}
              placeholder="e.g. Accra orders at customs"
            />
          )}
        </Field>
      </Dialog>
    </>
  );
}
