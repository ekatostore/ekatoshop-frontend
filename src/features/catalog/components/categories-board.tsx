"use client";

import { ArrowDown, ArrowUp, CornerDownRight, GripVertical } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui";
import { cn } from "@/lib/cn";

import { reorderCategories } from "../actions";
import { dutyLabel } from "../format";
import { effectiveDutyClass, flattenCategories, moveAmongSiblings } from "../category-order";
import type { Category, DutyClass } from "../types";
import { CategoryDrawer } from "./category-drawer";

export interface CategoryCounts {
  products: Record<string, number>;
  live: Record<string, number>;
}

/**
 * Category management (wireframe 29). Drag a row (or use the arrows - the
 * keyboard and touch path) to reorder within its level; the order drives the
 * customer Category Browse screen. Rows open the edit drawer.
 */
export function CategoriesBoard({
  categories,
  duty,
  counts,
  canEdit,
}: {
  categories: Category[];
  duty: DutyClass[];
  counts: CategoryCounts;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [list, setList] = useState(categories);
  const [dragId, setDragId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Category | "new" | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => setList(categories), [categories]);

  const rows = useMemo(() => flattenCategories(list), [list]);
  const dutyById = useMemo(() => new Map(duty.map((d) => [d.id, d])), [duty]);
  const byId = useMemo(() => new Map(list.map((c) => [c.id, c])), [list]);

  function apply(order: string[]) {
    const next = list.map((c) => {
      const i = order.indexOf(c.id);
      return i >= 0 ? { ...c, sort_order: (i + 1) * 10 } : c;
    });
    setList(next);
    startTransition(async () => {
      const res = await reorderCategories(
        order.map((id, i) => ({ id, sort_order: (i + 1) * 10, parent: byId.get(id)?.parent ?? null })),
      );
      if (!res.ok) {
        toast.error(`Order not saved: ${res.error.detail}`);
        setList(categories);
        return;
      }
      router.refresh();
    });
  }

  function move(id: string, dir: -1 | 1) {
    const order = moveAmongSiblings(list, id, dir);
    if (order) apply(order);
  }

  function dropOn(targetId: string) {
    if (!dragId || dragId === targetId) return;
    const a = byId.get(dragId);
    const b = byId.get(targetId);
    if (!a || !b || (a.parent ?? null) !== (b.parent ?? null)) {
      toast.info("Rows reorder within the same level. Change the parent in the editor to move a category.");
      return;
    }
    const siblings = flattenCategories(list)
      .map((r) => r.cat.id)
      .filter((cid) => (byId.get(cid)?.parent ?? null) === (a.parent ?? null) && cid !== dragId);
    const at = siblings.indexOf(targetId);
    siblings.splice(at, 0, dragId);
    apply(siblings);
  }

  const HEAD = "type-table-head whitespace-nowrap px-3 py-2.5 text-left";

  return (
    <section className="overflow-hidden rounded-card border border-border-card bg-surface">
      <header className="flex flex-wrap items-center justify-between gap-3 border-border-hairline border-b px-4 py-4 sm:px-6">
        <h1 className="font-bold text-heading text-ink">Categories</h1>
        {canEdit ? (
          <Button size="desktop" onClick={() => setEditing("new")} className="w-full sm:w-auto">
            + Add category
          </Button>
        ) : null}
      </header>

      <div className="flex flex-col gap-3 bg-background-desktop p-3 sm:p-6">
        <div className="overflow-hidden rounded-card border border-border-card bg-surface">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-body" aria-busy={pending}>
              <thead className="border-border-hairline border-b bg-table-head">
                <tr>
                  <th className={`${HEAD} w-10 pl-4`}>
                    <span className="sr-only">Reorder</span>
                  </th>
                  <th className={HEAD}>Category</th>
                  <th className={HEAD}>Products</th>
                  <th className={`${HEAD} hidden sm:table-cell`}>Live camps</th>
                  <th className={`${HEAD} hidden md:table-cell`}>Duty class</th>
                  <th className={`${HEAD} pr-4`}>Visible</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ cat, depth }) => {
                  const visible = cat.is_visible !== false;
                  const parent = cat.parent ? byId.get(cat.parent) : undefined;
                  // Empty duty class on a subcategory = inherits the parent's.
                  const inherits = depth === 1 && !cat.duty_class;
                  const effective = dutyById.get(effectiveDutyClass(cat, list) ?? "");
                  const siblings = rows.filter((r) => (r.cat.parent ?? null) === (cat.parent ?? null));
                  const pos = siblings.findIndex((r) => r.cat.id === cat.id);
                  return (
                    <tr
                      key={cat.id}
                      draggable={canEdit}
                      onDragStart={() => setDragId(cat.id)}
                      onDragEnd={() => setDragId(null)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        dropOn(cat.id);
                        setDragId(null);
                      }}
                      className={cn(
                        "border-border-hairline border-b last:border-0",
                        dragId === cat.id ? "opacity-50" : "hover:bg-table-head",
                        !visible && "text-muted",
                      )}
                    >
                      <td className="py-2.5 pr-1 pl-3">
                        {canEdit ? (
                          <span className="flex items-center gap-0.5">
                            <GripVertical className="hidden size-4 cursor-grab text-muted md:block" aria-hidden />
                            <span className="flex flex-col md:sr-only md:focus-within:not-sr-only">
                              <button type="button" aria-label={`Move ${cat.name} up`} disabled={pos <= 0 || pending} onClick={() => move(cat.id, -1)} className="grid size-5 place-items-center rounded text-muted hover:text-ink disabled:opacity-30">
                                <ArrowUp className="size-3" />
                              </button>
                              <button type="button" aria-label={`Move ${cat.name} down`} disabled={pos >= siblings.length - 1 || pending} onClick={() => move(cat.id, 1)} className="grid size-5 place-items-center rounded text-muted hover:text-ink disabled:opacity-30">
                                <ArrowDown className="size-3" />
                              </button>
                            </span>
                          </span>
                        ) : null}
                      </td>
                      <td className={cn("px-3 py-2.5", depth === 1 && "pl-8")}>
                        <button
                          type="button"
                          disabled={!canEdit}
                          onClick={() => setEditing(cat)}
                          className={cn("inline-flex items-center gap-1.5 text-left hover:underline disabled:no-underline", depth === 0 ? "font-semibold" : "text-secondary-text", visible ? "text-ink" : "text-muted")}
                        >
                          {depth === 1 ? <CornerDownRight className="size-3.5 text-signal-urgent" aria-hidden /> : null}
                          {cat.name}
                          {!visible ? <span className="font-normal">(hidden)</span> : null}
                        </button>
                      </td>
                      <td className="px-3 py-2.5 font-mono">{cat.product_count ?? counts.products[cat.id] ?? "-"}</td>
                      <td className="hidden px-3 py-2.5 font-mono sm:table-cell">{cat.live_campaign_count ?? counts.live[cat.id] ?? 0}</td>
                      <td className="hidden px-3 py-2.5 font-mono text-secondary-text md:table-cell">
                        {inherits ? (
                          <span title={effective ? `${dutyLabel(effective)} from ${parent?.name ?? "parent"}` : undefined}>inherits</span>
                        ) : cat.duty_class && dutyById.get(cat.duty_class) ? (
                          dutyLabel(dutyById.get(cat.duty_class))
                        ) : (
                          (cat.duty_class_name ?? "-")
                        )}
                      </td>
                      <td className={cn("py-2.5 pr-4 pl-3 font-semibold", visible ? "text-signal-good" : "text-muted")}>{visible ? "On" : "Off"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
        <p className="px-1 text-caption text-secondary-text">
          Drag to reorder - this order drives the customer Category Browse screen. Duty class feeds landed-cost estimates on campaign creation.
        </p>
      </div>

      {editing ? (
        <CategoryDrawer
          open
          onClose={() => setEditing(null)}
          category={editing === "new" ? null : editing}
          categories={list}
          duty={duty}
          productCount={editing === "new" ? 0 : (editing.product_count ?? counts.products[editing.id] ?? 0)}
          nextSortOrder={(list.filter((c) => !c.parent).length + 1) * 10}
        />
      ) : null}
    </section>
  );
}
