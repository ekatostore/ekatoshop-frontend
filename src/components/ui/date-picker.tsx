"use client";

import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type KeyboardEvent,
} from "react";

import { cn } from "@/lib/cn";

import {
  addDays,
  addMonths,
  clampYmd,
  displayDate,
  formatTime,
  formatYmd,
  isOutOfRange,
  MONTHS,
  monthGrid,
  parseTime,
  parseYmd,
  sameYmd,
  spokenDate,
  todayYmd,
  weekday,
  WEEKDAYS,
  type Ymd,
} from "./date-picker-core";
import { Select, type SelectChangeEvent } from "./select";

/** Same shape as <Select>'s onChange event: `target` is the hidden form input. */
export type DatePickerChangeEvent = SelectChangeEvent;

export interface DatePickerProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "value" | "defaultValue" | "onChange" | "children" | "type" | "name" | "min" | "max"
> {
  /** `date` → "YYYY-MM-DD"; `datetime` → "YYYY-MM-DDTHH:mm" - the native input formats. */
  mode?: "date" | "datetime";
  value?: string;
  defaultValue?: string;
  onChange?: (event: DatePickerChangeEvent) => void;
  onValueChange?: (value: string) => void;
  name?: string;
  /**
   * Earliest / latest selectable day ("YYYY-MM-DD" or a datetime; the date part
   * is used). Typed string | number because react-hook-form's register() passes
   * its min/max through with that type.
   */
  min?: string | number;
  max?: string | number;
  required?: boolean;
  invalid?: boolean;
  placeholder?: string;
  /** Minute step for the time select (datetime mode). Default 1: every minute, 00–59. */
  minuteStep?: number;
  /** `field` (default) fills its container; `filter` is the compact toolbar chip. */
  variant?: "field" | "filter";
  /** `variant="filter"`: visible prefix ("From: 1 Sep 2026"). */
  filterLabel?: string;
  wrapperClassName?: string;
}

const PANEL_GAP = 4;

/**
 * Accessible date (and date + time) picker, styled exactly like <Select>:
 * the same trigger, the same panel surface, opened in the top layer so
 * dialogs and scroll areas never clip it. Keyboard (WAI-ARIA date picker):
 * ←/→ day, ↑/↓ week, PageUp/PageDown month (Shift: year), Home/End week
 * start/end, Enter/Space choose, Esc close. Values are the native input
 * strings, and a hidden input carries them, so `onChange={(e) =>
 * set(e.target.value)}` and react-hook-form's `register()` work unchanged.
 *
 * Invalid / required state: `aria-invalid` and `aria-required` are not
 * supported on the button role, so the trigger doesn't carry them. `invalid`
 * (or `aria-invalid`) drives the error styling; announce the error by passing
 * `aria-describedby` pointing at the error message, and show "required" in the
 * visible label.
 */
export const DatePicker = forwardRef<HTMLInputElement, DatePickerProps>(function DatePicker(
  {
    mode = "date",
    value,
    defaultValue,
    onChange,
    onValueChange,
    onBlur,
    name,
    id,
    min,
    max,
    required,
    invalid,
    placeholder,
    minuteStep = 1,
    disabled,
    className,
    wrapperClassName,
    variant = "field",
    filterLabel,
    "aria-invalid": ariaInvalid,
    ...rest
  },
  ref,
) {
  const controlled = value !== undefined;
  const [inner, setInner] = useState(defaultValue ?? "");
  const current = controlled ? (value ?? "") : inner;
  const selected = parseYmd(current);
  const time = parseTime(current);
  const minYmd = parseYmd(min == null ? null : String(min));
  const maxYmd = parseYmd(max == null ? null : String(max));

  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState<Ymd>(() =>
    clampYmd(selected ?? todayYmd(), minYmd, maxYmd),
  );
  const [popoverOk, setPopoverOk] = useState(false);
  const [place, setPlace] = useState<{ top: number; left: number } | null>(null);

  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  /** Move focus to the focused day on the next render (on open, and while moving through the grid). */
  const focusDay = useRef(false);
  const hidden = useRef<HTMLInputElement>(null);
  const uid = useId();
  const panelId = `${uid}-panel`;
  const invalidNow = invalid || ariaInvalid === true || ariaInvalid === "true";

  useImperativeHandle(ref, () => hidden.current as HTMLInputElement);

  // A form library may set the value as the ref attaches - read it before syncing (see <Select>).
  useLayoutEffect(() => {
    const dom = hidden.current?.value;
    if (!controlled && dom && dom !== inner) setInner(dom);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useLayoutEffect(() => {
    if (hidden.current) hidden.current.value = current;
  }, [current]);
  useEffect(() => {
    setPopoverOk(typeof HTMLElement !== "undefined" && "showPopover" in HTMLElement.prototype);
  }, []);

  const emit = useCallback(
    (next: string) => {
      if (!controlled) setInner(next);
      const input = hidden.current;
      if (input) {
        input.value = next;
        if (next !== current) onChange?.({ target: input, currentTarget: input, type: "change" });
      }
      if (next !== current) onValueChange?.(next);
    },
    [controlled, current, onChange, onValueChange],
  );

  const close = useCallback((refocus = true) => {
    setOpen(false);
    if (refocus) trigger.current?.focus();
  }, []);

  function openPanel() {
    if (disabled) return;
    setFocused(clampYmd(selected ?? todayYmd(), minYmd, maxYmd));
    focusDay.current = true;
    setOpen(true);
  }

  // Position under the trigger (flip above when there's no room), in the top layer.
  const position = useCallback(() => {
    const t = trigger.current;
    const p = panel.current;
    if (!t || !p) return;
    const r = t.getBoundingClientRect();
    const h = p.offsetHeight;
    const w = p.offsetWidth;
    const below = window.innerHeight - r.bottom - PANEL_GAP - 8;
    const flip = below < h && r.top - PANEL_GAP - 8 > below;
    const left = Math.max(8, Math.min(r.left, window.innerWidth - w - 8));
    setPlace({ top: flip ? Math.max(8, r.top - PANEL_GAP - h) : r.bottom + PANEL_GAP, left });
  }, []);

  useLayoutEffect(() => {
    const el = panel.current;
    if (!open || !el) return;
    if (popoverOk && !el.matches(":popover-open")) {
      try {
        el.showPopover();
      } catch {
        /* already open */
      }
    }
    position();
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    return () => {
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
      if (popoverOk && el.matches(":popover-open")) {
        try {
          el.hidePopover();
        } catch {
          /* already closed */
        }
      }
    };
  }, [open, popoverOk, position]);

  // Click outside closes. The time <Select>s render inside the panel, so their lists count as inside.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (trigger.current?.contains(t) || panel.current?.contains(t)) return;
      close(false);
    };
    document.addEventListener("pointerdown", onDown, true);
    return () => document.removeEventListener("pointerdown", onDown, true);
  }, [open, close]);

  // Focus follows the focused day - on open and during grid keyboard moves, never
  // when the month buttons are used (focus stays on the button you pressed).
  useEffect(() => {
    if (!open || !focusDay.current) return;
    focusDay.current = false;
    panel.current?.querySelector<HTMLButtonElement>(`[data-ymd="${formatYmd(focused)}"]`)?.focus();
  }, [open, focused]);

  function choose(day: Ymd) {
    if (isOutOfRange(day, minYmd, maxYmd)) return;
    setFocused(day);
    if (mode === "date") {
      emit(formatYmd(day));
      close();
      return;
    }
    const t = time ?? { h: 12, min: 0 };
    emit(`${formatYmd(day)}T${formatTime(t.h, t.min)}`);
  }

  function setTime(h: number, m: number) {
    const day = selected ?? clampYmd(todayYmd(), minYmd, maxYmd);
    emit(`${formatYmd(day)}T${formatTime(h, m)}`);
  }

  function onGridKey(e: KeyboardEvent<HTMLDivElement>) {
    const moves: Record<string, () => Ymd> = {
      ArrowLeft: () => addDays(focused, -1),
      ArrowRight: () => addDays(focused, 1),
      ArrowUp: () => addDays(focused, -7),
      ArrowDown: () => addDays(focused, 7),
      PageUp: () => addMonths(focused, e.shiftKey ? -12 : -1),
      PageDown: () => addMonths(focused, e.shiftKey ? 12 : 1),
      Home: () => addDays(focused, -weekday(focused)),
      End: () => addDays(focused, 6 - weekday(focused)),
    };
    const move = moves[e.key];
    if (move) {
      e.preventDefault();
      focusDay.current = true;
      setFocused(clampYmd(move(), minYmd, maxYmd));
    }
  }

  function onPanelKey(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === "Escape") {
      // Close just the picker - not a dialog it sits in.
      e.preventDefault();
      e.stopPropagation();
      close();
    }
  }

  const shown = selected
    ? mode === "datetime" && time
      ? `${displayDate(selected)}, ${formatTime(time.h, time.min)}`
      : displayDate(selected)
    : null;
  const fallback = placeholder ?? (mode === "datetime" ? "Choose date and time" : "Choose a date");
  const today = todayYmd();
  const grid = monthGrid(focused.y, focused.m);
  const monthIndex = (v: Ymd) => v.y * 12 + v.m;
  const prevDisabled = Boolean(minYmd && monthIndex(focused) <= monthIndex(minYmd));
  const nextDisabled = Boolean(maxYmd && monthIndex(focused) >= monthIndex(maxYmd));

  const triggerClasses =
    variant === "filter"
      ? cn(
          "inline-flex h-input-mobile max-w-full shrink-0 items-center gap-1.5 rounded-input border border-border bg-surface px-3 text-body text-ink transition-colors lg:h-input-desktop",
          "hover:bg-table-head focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent/25 focus-visible:outline-none",
          "disabled:cursor-not-allowed disabled:opacity-50",
          className,
        )
      : cn(
          "relative flex h-input-mobile w-full items-center gap-2 rounded-input border bg-surface pr-9 pl-3 text-left text-input-mobile text-ink transition-[border-color,box-shadow] lg:h-input-desktop lg:text-body",
          "focus-visible:ring-2 focus-visible:ring-accent/25 focus-visible:outline-none",
          invalidNow
            ? "border-callout-error-border focus-visible:border-callout-error-border"
            : "border-border hover:border-muted focus-visible:border-accent",
          open && !invalidNow && "border-accent ring-2 ring-accent/25",
          "disabled:cursor-not-allowed disabled:bg-background-modal disabled:text-muted",
          className,
        );

  const minutes = Array.from(
    { length: Math.ceil(60 / minuteStep) },
    (_, i) => i * minuteStep,
  ).filter((m) => m < 60);
  if (time && !minutes.includes(time.min)) minutes.push(time.min);
  minutes.sort((a, b) => a - b);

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
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={rest["aria-label"] ?? (variant === "filter" ? filterLabel : undefined)}
        disabled={disabled}
        onClick={(e) => {
          rest.onClick?.(e);
          if (e.defaultPrevented) return;
          if (open) close();
          else openPanel();
        }}
        onKeyDown={(e) => {
          rest.onKeyDown?.(e);
          if (!open && (e.key === "ArrowDown" || (e.altKey && e.key === "ArrowDown"))) {
            e.preventDefault();
            openPanel();
          }
        }}
        onBlur={onBlur}
        className={triggerClasses}
      >
        {variant === "filter" ? (
          <>
            <span className="max-w-[16rem] truncate">
              {filterLabel ? <span className="text-secondary-text">{filterLabel}: </span> : null}
              <span className={cn("font-mono", !shown && "text-muted")}>{shown ?? fallback}</span>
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
            <span className={cn("min-w-0 flex-1 truncate", shown ? "font-mono" : "text-muted")}>
              {shown ?? fallback}
            </span>
            <CalendarDays
              className="pointer-events-none absolute inset-y-0 right-3 my-auto size-4 text-muted"
              aria-hidden
            />
          </>
        )}
      </button>

      <input ref={hidden} type="hidden" name={name} defaultValue={current} data-date-value="" />

      <div
        ref={panel}
        id={panelId}
        role="dialog"
        aria-modal="false"
        aria-label={mode === "datetime" ? "Choose date and time" : "Choose a date"}
        popover={popoverOk ? "manual" : undefined}
        onKeyDown={onPanelKey}
        onClick={(e) => {
          // A surrounding <label> must never reopen/toggle the picker (see <Select>).
          e.preventDefault();
          e.stopPropagation();
        }}
        style={{
          position: "fixed",
          inset: "auto",
          margin: 0,
          top: place?.top ?? 0,
          left: place?.left ?? 0,
          display: popoverOk ? undefined : open ? "block" : "none",
          zIndex: popoverOk ? undefined : 60,
        }}
        className="eka-dialog w-[19.5rem] max-w-[calc(100vw-1rem)] rounded-box border border-border-card bg-surface p-3 text-ink shadow-modal"
      >
        {open ? (
          <>
            <div className="mb-2 flex items-center justify-between gap-2">
              <p aria-live="polite" className="pl-1 text-body-lg font-semibold text-ink">
                {MONTHS[focused.m]} {focused.y}
              </p>
              <div className="flex gap-1">
                <button
                  type="button"
                  aria-label="Previous month"
                  disabled={prevDisabled}
                  onClick={() => setFocused(clampYmd(addMonths(focused, -1), minYmd, maxYmd))}
                  className="grid size-8 place-items-center rounded-input text-secondary-text transition-colors hover:bg-background-modal hover:text-ink focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none disabled:opacity-40"
                >
                  <ChevronLeft className="size-4" aria-hidden />
                </button>
                <button
                  type="button"
                  aria-label="Next month"
                  disabled={nextDisabled}
                  onClick={() => setFocused(clampYmd(addMonths(focused, 1), minYmd, maxYmd))}
                  className="grid size-8 place-items-center rounded-input text-secondary-text transition-colors hover:bg-background-modal hover:text-ink focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none disabled:opacity-40"
                >
                  <ChevronRight className="size-4" aria-hidden />
                </button>
              </div>
            </div>

            <div role="grid" aria-label={`${MONTHS[focused.m]} ${focused.y}`} onKeyDown={onGridKey}>
              <div role="row" className="grid grid-cols-7">
                {WEEKDAYS.map((w) => (
                  <span
                    key={w.short}
                    role="columnheader"
                    aria-label={w.long}
                    className="grid h-8 place-items-center text-caption text-muted"
                  >
                    {w.short}
                  </span>
                ))}
              </div>
              {grid.map((week) => (
                <div
                  role="row"
                  key={formatYmd(week[0] as Ymd)}
                  className="grid grid-cols-7 gap-y-0.5"
                >
                  {week.map((day) => {
                    const key = formatYmd(day);
                    const inMonth = day.m === focused.m;
                    const isSelected = sameYmd(day, selected);
                    const isToday = sameYmd(day, today);
                    const off = isOutOfRange(day, minYmd, maxYmd);
                    const isFocused = sameYmd(day, focused);
                    return (
                      <span
                        role="gridcell"
                        key={key}
                        aria-selected={isSelected || undefined}
                        className="grid place-items-center"
                      >
                        <button
                          type="button"
                          data-ymd={key}
                          tabIndex={isFocused ? 0 : -1}
                          disabled={off}
                          aria-label={spokenDate(day)}
                          aria-current={isToday ? "date" : undefined}
                          onClick={() => choose(day)}
                          className={cn(
                            "grid size-10 place-items-center rounded-input font-mono text-body tabular-nums transition-colors lg:size-9",
                            "focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 focus-visible:ring-offset-surface focus-visible:outline-none",
                            isSelected
                              ? "bg-accent font-semibold text-accent-foreground hover:bg-accent/90"
                              : cn(
                                  "hover:bg-background-modal",
                                  inMonth ? "text-ink" : "text-muted",
                                  isToday && "font-semibold ring-1 ring-border ring-inset",
                                ),
                            off && "cursor-not-allowed opacity-35 hover:bg-transparent",
                          )}
                        >
                          {day.d}
                        </button>
                      </span>
                    );
                  })}
                </div>
              ))}
            </div>

            {mode === "datetime" ? (
              <div className="mt-3 flex items-center gap-2 border-t border-border-hairline pt-3">
                <span className="mr-auto pl-1 text-body text-secondary-text">Time</span>
                <TimeSelects
                  hour={time?.h ?? 12}
                  minute={time?.min ?? 0}
                  minutes={minutes}
                  onChange={setTime}
                  disabled={disabled}
                />
              </div>
            ) : null}

            <div className="mt-3 flex items-center justify-between gap-2 border-t border-border-hairline pt-3">
              {!required && current ? (
                <button
                  type="button"
                  onClick={() => {
                    emit("");
                    close();
                  }}
                  className="rounded-input px-2 py-1 text-body font-medium text-secondary-text hover:bg-background-modal hover:text-ink focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none"
                >
                  Clear
                </button>
              ) : (
                <span />
              )}
              <div className="flex gap-1.5">
                {!isOutOfRange(today, minYmd, maxYmd) ? (
                  <button
                    type="button"
                    onClick={() => choose(today)}
                    className="rounded-input px-2.5 py-1 text-body font-medium text-accent hover:bg-background-modal focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none"
                  >
                    Today
                  </button>
                ) : null}
                {mode === "datetime" ? (
                  <button
                    type="button"
                    onClick={() => close()}
                    className="rounded-input bg-primary px-3 py-1 text-body font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 focus-visible:ring-offset-surface focus-visible:outline-none"
                  >
                    Done
                  </button>
                ) : null}
              </div>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
});

const pad2 = (n: number) => String(n).padStart(2, "0");

/** Hour : minute as two <Select>s - shared by the date-time panel and <TimePicker>. */
function TimeSelects({
  hour,
  minute,
  minutes,
  onChange,
  disabled,
  labelPrefix = "",
  className,
}: {
  hour: number;
  minute: number;
  minutes: number[];
  onChange: (h: number, m: number) => void;
  disabled?: boolean;
  labelPrefix?: string;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center gap-1.5", className)}>
      <Select
        aria-label={`${labelPrefix}Hour`}
        value={pad2(hour)}
        disabled={disabled}
        wrapperClassName="w-[4.75rem]"
        className="font-mono"
        onChange={(e) => onChange(Number(e.target.value), minute)}
      >
        {Array.from({ length: 24 }, (_, h) => (
          <option key={h} value={pad2(h)}>
            {pad2(h)}
          </option>
        ))}
      </Select>
      <span aria-hidden className="font-mono text-muted">
        :
      </span>
      <Select
        aria-label={`${labelPrefix}Minute`}
        value={pad2(minute)}
        disabled={disabled}
        wrapperClassName="w-[4.75rem]"
        className="font-mono"
        onChange={(e) => onChange(hour, Number(e.target.value))}
      >
        {minutes.map((m) => (
          <option key={m} value={pad2(m)}>
            {pad2(m)}
          </option>
        ))}
      </Select>
    </div>
  );
}

export interface TimePickerProps {
  /** "HH:mm" (24-hour), like a native time input. */
  value: string;
  onValueChange: (value: string) => void;
  disabled?: boolean;
  /** Default 1: every minute, 00–59. */
  minuteStep?: number;
  /** Prefix for the two selects' accessible names, e.g. "Quiet hours start" → "Quiet hours start hour". */
  label: string;
  className?: string;
}

/** A time of day as hour : minute selects - the same look as every other dropdown. */
export function TimePicker({
  value,
  onValueChange,
  disabled,
  minuteStep = 1,
  label,
  className,
}: TimePickerProps) {
  const t = parseTime(value) ?? { h: 0, min: 0 };
  const minutes = Array.from(
    { length: Math.ceil(60 / minuteStep) },
    (_, i) => i * minuteStep,
  ).filter((m) => m < 60);
  if (!minutes.includes(t.min)) minutes.push(t.min);
  minutes.sort((a, b) => a - b);
  return (
    <div role="group" aria-label={label} className={cn("inline-flex", className)}>
      <TimeSelects
        hour={t.h}
        minute={t.min}
        minutes={minutes}
        disabled={disabled}
        labelPrefix={`${label} `}
        onChange={(h, m) => onValueChange(formatTime(h, m))}
      />
    </div>
  );
}
