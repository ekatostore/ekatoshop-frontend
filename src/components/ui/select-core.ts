import { Children, Fragment, isValidElement, type ReactNode } from "react";

/**
 * Pure helpers behind <Select>: read `<option>` / `<optgroup>` children the way
 * a native select does, and move through the options with the keyboard.
 */
export interface SelectOption {
  value: string;
  /** What the list and trigger show. */
  label: ReactNode;
  /** Plain text, for type-to-find and the accessible name. */
  text: string;
  disabled: boolean;
  /** The <optgroup> label, when grouped. */
  group?: string;
}

/** Plain text of a React node (strings, numbers, nested elements). */
export function textOf(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return "";
}

type OptionProps = { value?: string | number; disabled?: boolean; children?: ReactNode; label?: string };

/**
 * `<option>` children → options. Like the browser, an option with no `value`
 * uses its text. Fragments, arrays and `.map()` output are flattened.
 */
export function optionsFromChildren(children: ReactNode, group?: string, groupDisabled = false): SelectOption[] {
  const out: SelectOption[] = [];
  Children.forEach(children, (child: ReactNode) => {
    if (!isValidElement<OptionProps>(child)) return;
    if (child.type === Fragment) {
      out.push(...optionsFromChildren(child.props.children, group, groupDisabled));
      return;
    }
    if (child.type === "optgroup") {
      out.push(...optionsFromChildren(child.props.children, child.props.label, Boolean(child.props.disabled)));
      return;
    }
    if (child.type === "option") {
      const text = textOf(child.props.children).trim();
      out.push({
        value: child.props.value !== undefined ? String(child.props.value) : text,
        label: child.props.children ?? text,
        text,
        disabled: groupDisabled || Boolean(child.props.disabled),
        group,
      });
    }
  });
  return out;
}

/** Next enabled index from `from`, stepping `step` (±1, ±10). Clamps at the ends; -1 if none. */
export function stepIndex(options: SelectOption[], from: number, step: number): number {
  if (!options.some((o) => !o.disabled)) return -1;
  const dir = step >= 0 ? 1 : -1;
  let i = Math.min(Math.max(from + step, 0), options.length - 1);
  while (i >= 0 && i < options.length && options[i]?.disabled) i += dir;
  if (i < 0 || i >= options.length) {
    // Ran off the end: stay on the nearest enabled option in the other direction.
    i = Math.min(Math.max(from, 0), options.length - 1);
    while (i >= 0 && i < options.length && options[i]?.disabled) i -= dir;
  }
  return i >= 0 && i < options.length ? i : -1;
}

export function firstEnabled(options: SelectOption[]): number {
  return options.findIndex((o) => !o.disabled);
}

export function lastEnabled(options: SelectOption[]): number {
  for (let i = options.length - 1; i >= 0; i--) if (!options[i]?.disabled) return i;
  return -1;
}

/**
 * Type-to-find: the next enabled option (after `from`, wrapping) whose text
 * starts with `query`. Repeating one letter cycles through matches, like a
 * native select.
 */
export function findByText(options: SelectOption[], query: string, from: number): number {
  const q = query.toLowerCase();
  if (!q) return -1;
  const same = q.split("").every((c) => c === q[0]);
  const needle = same ? q[0] ?? "" : q;
  const start = same ? from + 1 : from;
  for (let n = 0; n < options.length; n++) {
    const i = (Math.max(start, 0) + n) % options.length;
    const o = options[i];
    if (o && !o.disabled && o.text.toLowerCase().startsWith(needle)) return i;
  }
  return -1;
}
