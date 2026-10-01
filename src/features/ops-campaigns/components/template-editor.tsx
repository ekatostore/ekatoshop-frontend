"use client";

import { Fragment, useEffect, useRef, useState } from "react";

import { cn } from "@/lib/cn";

/** `{{ units_to_moq }}` or `{stage}` - both placeholder styles the templates use. */
const TOKEN = /(\{\{\s*[\w.]+\s*\}\}|\{[\w.]+\})/g;
/** Non-global twin for testing one part - a /g regex keeps lastIndex between calls. */
const IS_TOKEN = /^(\{\{\s*[\w.]+\s*\}\}|\{[\w.]+\})$/;

/**
 * Message body with its template variables shown as tokens, as in the nudge
 * composer design. Reading mode renders the highlighted text; clicking (or
 * focusing with Tab) swaps in a plain textarea, so editing stays native.
 */
export function TemplateEditor({
  value,
  onChange,
  label,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder?: string;
}) {
  const [editing, setEditing] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (editing) {
      const el = ref.current;
      el?.focus();
      el?.setSelectionRange(el.value.length, el.value.length);
    }
  }, [editing]);

  const box = "min-h-24 w-full rounded-box border border-border bg-surface px-4 py-3 text-body-lg leading-7 text-ink";

  if (editing) {
    return (
      <textarea
        ref={ref}
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => setEditing(false)}
        placeholder={placeholder}
        className={cn(box, "resize-y outline-none focus:border-accent focus:ring-2 focus:ring-accent/15")}
        rows={4}
      />
    );
  }

  const parts = value.split(TOKEN);
  return (
    <div
      role="textbox"
      tabIndex={0}
      aria-label={label}
      aria-multiline
      onClick={() => setEditing(true)}
      onFocus={() => setEditing(true)}
      className={cn(box, "cursor-text hover:border-muted")}
    >
      {value ? (
        parts.map((part, i) =>
          IS_TOKEN.test(part) ? (
            <span
              key={i}
              className="mx-0.5 rounded-input-sm bg-accent/10 px-1 py-0.5 font-mono text-body-sm text-accent"
            >
              {part}
            </span>
          ) : (
            <Fragment key={i}>{part}</Fragment>
          ),
        )
      ) : (
        <span className="text-muted">{placeholder}</span>
      )}
    </div>
  );
}
