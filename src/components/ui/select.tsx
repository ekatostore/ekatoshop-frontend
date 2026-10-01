"use client";

import { Check, ChevronDown } from "lucide-react";
import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from "react";

import { cn } from "@/lib/cn";

import {
  findByText,
  firstEnabled,
  lastEnabled,
  optionsFromChildren,
  stepIndex,
} from "./select-core";

export type { SelectOption } from "./select-core";

/**
 * What `onChange` receives. `target` is the hidden form input (with `name` and
 * the new `value`), so `(e) => set(e.target.value)` and react-hook-form's
 * `register()` keep working exactly as they did with a native <select>.
 */
export interface SelectChangeEvent {
  target: HTMLInputElement;
  currentTarget: HTMLInputElement;
  type: "change";
}

export interface SelectProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "value" | "defaultValue" | "onChange" | "children" | "type" | "name"
> {
  /** `<option>` (and `<optgroup>`) children, exactly as with a native select. */
  children?: ReactNode;
  value?: string | number;
  defaultValue?: string | number;
  onChange?: (event: SelectChangeEvent) => void;
  /** Just the new value - for new code. */
  onValueChange?: (value: string) => void;
  /** Submitted with the form (a hidden input carries the value). */
  name?: string;
  required?: boolean;
  invalid?: boolean;
  /** Shown when no option matches the value. */
  placeholder?: string;
  /** Accepted for native-select parity; the hidden input doesn't autocomplete. */
  autoComplete?: string;
  /** `field` (default) fills its container; `filter` is the compact "Label: Value ▾" chip. */
  variant?: "field" | "filter";
  /** Visible prefix for `variant="filter"` ("Campaign: All"). */
  filterLabel?: string;
  /** `variant="filter"`: show only the value, bolder. */
  bare?: boolean;
  /** Classes for the outer wrapper (layout: width, margins). */
  wrapperClassName?: string;
}

const LIST_MAX_PX = 288;
const GAP_PX = 4;

/**
 * Accessible custom select (WAI-ARIA "select-only combobox"): a button that
 * opens a listbox. Keyboard: ↑/↓, Home/End, PageUp/PageDown, Enter/Space to
 * choose, Esc to close (without closing a surrounding dialog), Tab to choose
 * and move on, and type-to-find. The list opens in the top layer (Popover
 * API), so dialogs and scroll containers never clip it; it flips above the
 * trigger when there's no room below. Themed entirely with tokens.
 */
export const Select = forwardRef<HTMLInputElement, SelectProps>(function Select(
  {
    children,
    value,
    defaultValue,
    onChange,
    onValueChange,
    onBlur,
    onKeyDown,
    name,
    id,
    required,
    invalid,
    placeholder,
    autoComplete,
    disabled,
    className,
    wrapperClassName,
    variant = "field",
    filterLabel,
    bare = false,
    ...rest
  },
  ref,
) {
  const options = useMemo(() => optionsFromChildren(children), [children]);
  const controlled = value !== undefined;
  const [inner, setInner] = useState<string>(() =>
    defaultValue !== undefined
      ? String(defaultValue)
      : (options[firstEnabled(options)]?.value ?? ""),
  );
  const current = controlled ? String(value) : inner;
  const selectedIndex = options.findIndex((o) => o.value === current);
  const selected = selectedIndex >= 0 ? options[selectedIndex] : undefined;

  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [popoverOk, setPopoverOk] = useState(false);
  const [place, setPlace] = useState<{
    top: number;
    left: number;
    minWidth: number;
    maxHeight: number;
  } | null>(null);

  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const hidden = useRef<HTMLInputElement>(null);
  const typed = useRef<{ text: string; at: number }>({ text: "", at: 0 });

  const uid = useId();
  const listId = `${uid}-listbox`;
  const optionId = (i: number) => `${uid}-opt-${i}`;
  const invalidNow = invalid || rest["aria-invalid"] === true || rest["aria-invalid"] === "true";

  // The forwarded ref is the hidden input: react-hook-form's register() reads
  // and writes its value, and FormData picks it up by `name`.
  useImperativeHandle(ref, () => hidden.current as HTMLInputElement);

  // An uncontrolled field may be given its value by a form library as the ref
  // attaches (react-hook-form writes defaultValues into the input). Read it
  // first - this effect must stay above the sync effect below.
  useLayoutEffect(() => {
    const dom = hidden.current?.value;
    if (!controlled && dom && dom !== inner && options.some((o) => o.value === dom)) setInner(dom);
    // Once, after refs attach.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the hidden input's DOM value in step with what's shown.
  useLayoutEffect(() => {
    if (hidden.current) hidden.current.value = current;
  }, [current]);

  useEffect(() => {
    setPopoverOk(typeof HTMLElement !== "undefined" && "showPopover" in HTMLElement.prototype);
  }, []);

  const commit = useCallback(
    (index: number) => {
      const o = options[index];
      if (!o || o.disabled) return;
      if (!controlled) setInner(o.value);
      const input = hidden.current;
      if (input) {
        input.value = o.value;
        if (o.value !== current)
          onChange?.({ target: input, currentTarget: input, type: "change" });
      }
      if (o.value !== current) onValueChange?.(o.value);
    },
    [options, controlled, current, onChange, onValueChange],
  );

  const position = useCallback(() => {
    const t = trigger.current;
    if (!t) return;
    const r = t.getBoundingClientRect();
    const below = window.innerHeight - r.bottom - GAP_PX - 8;
    const above = r.top - GAP_PX - 8;
    const wanted = Math.min(LIST_MAX_PX, list.current?.scrollHeight ?? LIST_MAX_PX);
    const flip = below < Math.min(wanted, 160) && above > below;
    const maxHeight = Math.max(120, Math.min(LIST_MAX_PX, flip ? above : below));
    const height = Math.min(wanted, maxHeight);
    // Never narrower than the trigger; wider when an option needs it (short triggers like the
    // time selects would otherwise truncate "00" to "0"). Keep the real width on screen.
    const minWidth = Math.max(r.width, variant === "filter" ? 192 : 0);
    const width = Math.max(minWidth, list.current?.offsetWidth ?? 0);
    const left = Math.min(r.left, window.innerWidth - width - 8);
    setPlace({
      top: flip ? r.top - GAP_PX - height : r.bottom + GAP_PX,
      left: Math.max(8, left),
      minWidth,
      maxHeight,
    });
  }, [variant]);

  const openList = useCallback(
    (at?: number) => {
      if (disabled || !options.length) return;
      setActive(
        at ??
          (selectedIndex >= 0 && !options[selectedIndex]?.disabled
            ? selectedIndex
            : firstEnabled(options)),
      );
      setOpen(true);
    },
    [disabled, options, selectedIndex],
  );

  const close = useCallback((refocus = true) => {
    setOpen(false);
    setActive(-1);
    if (refocus) trigger.current?.focus();
  }, []);

  // Show / hide in the top layer, and follow the trigger while open.
  useLayoutEffect(() => {
    const el = list.current;
    if (!open || !el) return;
    if (popoverOk && !el.matches(":popover-open")) {
      try {
        el.showPopover();
      } catch {
        /* already open */
      }
    }
    position();
    const onMove = () => position();
    window.addEventListener("resize", onMove);
    window.addEventListener("scroll", onMove, true);
    return () => {
      window.removeEventListener("resize", onMove);
      window.removeEventListener("scroll", onMove, true);
      if (popoverOk && el.matches(":popover-open")) {
        try {
          el.hidePopover();
        } catch {
          /* already closed */
        }
      }
    };
  }, [open, popoverOk, position]);

  // Click outside closes.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (trigger.current?.contains(t) || list.current?.contains(t)) return;
      close(false);
    };
    document.addEventListener("pointerdown", onDown, true);
    return () => document.removeEventListener("pointerdown", onDown, true);
  }, [open, close]);

  // Keep the highlighted option in view.
  useEffect(() => {
    if (!open || active < 0) return;
    document.getElementById(optionId(active))?.scrollIntoView?.({ block: "nearest" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, active]);

  function typeahead(key: string): boolean {
    if (key.length !== 1 || (key === " " && !typed.current.text)) return false;
    const now = Date.now();
    typed.current = {
      text: now - typed.current.at > 600 ? key : typed.current.text + key,
      at: now,
    };
    const from = open ? active : selectedIndex;
    const hit = findByText(options, typed.current.text, from);
    if (hit < 0) return true;
    if (open) setActive(hit);
    else commit(hit);
    return true;
  }

  function onKey(e: KeyboardEvent<HTMLButtonElement>) {
    onKeyDown?.(e);
    if (e.defaultPrevented || disabled) return;
    const k = e.key;
    if (!open) {
      if (k === "ArrowDown" || k === "ArrowUp" || k === "Enter" || k === " ") {
        e.preventDefault();
        openList();
        return;
      }
      if (k === "Home" || k === "End") {
        e.preventDefault();
        openList(k === "Home" ? firstEnabled(options) : lastEnabled(options));
        return;
      }
      if (!e.altKey && !e.ctrlKey && !e.metaKey && typeahead(k)) e.preventDefault();
      return;
    }
    switch (k) {
      case "ArrowDown":
      case "ArrowUp":
        e.preventDefault();
        if (e.altKey && k === "ArrowUp") {
          commit(active);
          close();
          return;
        }
        setActive((i) => stepIndex(options, i, k === "ArrowDown" ? 1 : -1));
        return;
      case "PageDown":
      case "PageUp":
        e.preventDefault();
        setActive((i) => stepIndex(options, i, k === "PageDown" ? 10 : -10));
        return;
      case "Home":
      case "End":
        e.preventDefault();
        setActive(k === "Home" ? firstEnabled(options) : lastEnabled(options));
        return;
      case "Enter":
      case " ":
        if (k === " " && typed.current.text && Date.now() - typed.current.at < 600) {
          e.preventDefault();
          typeahead(k);
          return;
        }
        e.preventDefault();
        commit(active);
        close();
        return;
      case "Escape":
        // Close just the list - not a dialog it sits in.
        e.preventDefault();
        e.stopPropagation();
        close();
        return;
      case "Tab":
        commit(active);
        close(false);
        return;
      default:
        if (!e.altKey && !e.ctrlKey && !e.metaKey && typeahead(k)) e.preventDefault();
    }
  }

  const shown = selected ? selected.label : placeholder;
  const showingPlaceholder = !selected;

  const triggerClasses =
    variant === "filter"
      ? cn(
          "inline-flex h-input-mobile max-w-full shrink-0 items-center gap-1.5 rounded-input border border-border bg-surface px-3 text-body text-ink transition-colors lg:h-input-desktop",
          "hover:bg-table-head",
          "focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent/25 focus-visible:outline-none",
          "disabled:cursor-not-allowed disabled:opacity-50",
          className,
        )
      : cn(
          "flex h-input-mobile w-full items-center gap-2 rounded-input border bg-surface pr-9 pl-3 text-left text-input-mobile text-ink transition-[border-color,box-shadow] lg:h-input-desktop lg:text-body",
          "focus-visible:ring-2 focus-visible:ring-accent/25 focus-visible:outline-none",
          invalidNow
            ? "border-callout-error-border focus-visible:border-callout-error-border"
            : "border-border hover:border-muted focus-visible:border-accent",
          open && !invalidNow && "border-accent ring-2 ring-accent/25",
          "disabled:cursor-not-allowed disabled:bg-background-modal disabled:text-muted",
          className,
        );

  return (
    <div
      className={cn(
        variant === "filter" ? "relative inline-flex max-w-full" : "relative",
        wrapperClassName,
      )}
    >
      <button
        {...rest}
        ref={trigger}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && active >= 0 ? optionId(active) : undefined}
        aria-required={required || undefined}
        aria-invalid={invalidNow || undefined}
        aria-label={rest["aria-label"] ?? (variant === "filter" ? filterLabel : undefined)}
        disabled={disabled}
        onClick={(e) => {
          rest.onClick?.(e);
          if (e.defaultPrevented) return;
          if (open) close();
          else openList();
        }}
        onKeyDown={onKey}
        onBlur={(e) => {
          onBlur?.(e);
        }}
        className={triggerClasses}
      >
        {variant === "filter" ? (
          <>
            <span className={cn("max-w-[16rem] truncate", bare && "font-semibold")}>
              {bare || !filterLabel ? (
                shown
              ) : (
                <>
                  <span className="text-secondary-text">{filterLabel}: </span>
                  {shown}
                </>
              )}
            </span>
            <ChevronDown
              className={cn(
                "size-3.5 shrink-0 text-secondary-text transition-transform",
                open && "rotate-180",
              )}
              aria-hidden
            />
          </>
        ) : (
          <>
            <span className={cn("min-w-0 flex-1 truncate", showingPlaceholder && "text-muted")}>
              {shown ?? " "}
            </span>
            <ChevronDown
              className={cn(
                "pointer-events-none absolute inset-y-0 right-3 my-auto size-4 text-muted transition-transform",
                open && "rotate-180",
              )}
              aria-hidden
            />
          </>
        )}
      </button>

      <input
        ref={hidden}
        type="hidden"
        name={name}
        defaultValue={current}
        autoComplete={autoComplete}
        data-select-value=""
      />

      <ul
        ref={list}
        id={listId}
        role="listbox"
        tabIndex={-1}
        aria-labelledby={id}
        popover={popoverOk ? "manual" : undefined}
        style={{
          position: "fixed",
          inset: "auto",
          margin: 0,
          top: place?.top ?? 0,
          left: place?.left ?? 0,
          minWidth: place?.minWidth,
          width: "max-content",
          maxWidth: "calc(100vw - 16px)",
          maxHeight: place?.maxHeight ?? LIST_MAX_PX,
          display: popoverOk ? undefined : open ? "block" : "none",
          zIndex: popoverOk ? undefined : 60,
        }}
        className="eka-dialog [scrollbar-gutter:stable] overflow-y-auto overscroll-contain rounded-box border border-border-card bg-surface p-1 text-ink shadow-modal"
        onClick={(e) => {
          // Padding / group labels: never let the click reach a surrounding <label>.
          e.preventDefault();
          e.stopPropagation();
        }}
      >
        {options.map((o, i) => {
          const isSelected = i === selectedIndex;
          const isActive = i === active;
          const header = o.group && o.group !== options[i - 1]?.group;
          return (
            <li key={`${o.value}-${i}`} role="none">
              {header ? (
                <span className="block px-2.5 pt-2 pb-1 text-caption font-semibold text-muted">
                  {o.group}
                </span>
              ) : null}
              <div
                id={optionId(i)}
                role="option"
                aria-selected={isSelected}
                aria-disabled={o.disabled || undefined}
                onPointerDown={(e) => e.preventDefault() /* keep focus on the trigger */}
                onPointerMove={() => {
                  if (!o.disabled && active !== i) setActive(i);
                }}
                onClick={(e) => {
                  // A surrounding <label> would forward this click to the trigger and reopen the list.
                  e.preventDefault();
                  e.stopPropagation();
                  if (o.disabled) return;
                  commit(i);
                  close();
                }}
                className={cn(
                  "flex min-h-10 cursor-pointer items-center gap-2 rounded-input px-2.5 py-2 text-body select-none lg:min-h-8 lg:py-1.5",
                  isActive && "bg-background-modal",
                  isSelected && "font-semibold",
                  o.disabled && "cursor-not-allowed text-muted",
                )}
              >
                <span className="min-w-0 flex-1 truncate">{o.label}</span>
                {isSelected ? (
                  <Check className="size-4 shrink-0 text-accent" aria-hidden />
                ) : (
                  <span className="size-4 shrink-0" aria-hidden />
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
});
