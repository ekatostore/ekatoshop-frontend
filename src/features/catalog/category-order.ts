import type { Category } from "./types";

/* Category ordering for the management table. Pure. */

export type CategoryRow = { cat: Category; depth: 0 | 1 };

/** Top-level categories by sort order, each followed by its children. */
export function flattenCategories(categories: Category[]): CategoryRow[] {
  const byOrder = (a: Category, b: Category) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.name.localeCompare(b.name);
  const ids = new Set(categories.map((c) => c.id));
  const tops = categories.filter((c) => !c.parent || !ids.has(c.parent)).sort(byOrder);
  return tops.flatMap((top) => [
    { cat: top, depth: 0 as const },
    ...categories.filter((c) => c.parent === top.id).sort(byOrder).map((cat) => ({ cat, depth: 1 as const })),
  ]);
}

/** Move `id` one place up/down among its siblings; returns the new sibling order (ids) or null. */
export function moveAmongSiblings(categories: Category[], id: string, dir: -1 | 1): string[] | null {
  const me = categories.find((c) => c.id === id);
  if (!me) return null;
  const siblings = flattenCategories(categories)
    .map((r) => r.cat)
    .filter((c) => (c.parent ?? null) === (me.parent ?? null));
  const i = siblings.findIndex((c) => c.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= siblings.length) return null;
  const order = siblings.map((c) => c.id);
  [order[i], order[j]] = [order[j] as string, order[i] as string];
  return order;
}


/**
 * The duty class that applies to a category: its own, or - for a subcategory
 * left empty - its parent's. Null only for a top-level category with none
 * (which the API refuses).
 */
export function effectiveDutyClass(category: Category, categories: readonly Category[]): string | null {
  if (category.effective_duty_class) return category.effective_duty_class;
  if (category.duty_class) return category.duty_class;
  const parent = category.parent ? categories.find((c) => c.id === category.parent) : undefined;
  return parent?.duty_class ?? null;
}
