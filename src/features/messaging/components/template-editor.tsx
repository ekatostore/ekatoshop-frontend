"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Select, Switch } from "@/components/ui";
import { cn } from "@/lib/cn";

import { deleteTemplate, saveTemplate, saveTranslation, sendTemplateTest } from "../actions";
import { CHANNEL_LABEL, CHANNEL_LIMIT, channelsOf, renderSample, SAMPLE_VALUES, SMS_COST_PER_SEGMENT, smsCount, tokenize } from "../sms";
import { hasWording, pickTranslation } from "../translations";
import type { MessageTemplate } from "../types";

const INSERTABLE = ["first_name", "product", "eta", "link", "order_code", "amount"];

/**
 * Template editor (wireframe 34, right): channel tabs, the body with
 * `{{ variables }}` highlighted, length/segments/cost, a device preview with
 * sample data, Send test and Save. The highlight is a mirror layer behind a
 * transparent textarea, so editing stays a plain, accessible textarea.
 */
export function TemplateEditor({ template, canEdit }: { template: MessageTemplate; canEdit: boolean }) {
  const router = useRouter();
  const channels = useMemo(() => {
    const list = channelsOf(template.channels);
    return list.length ? list : ["sms"];
  }, [template.channels]);
  const [language, setLanguage] = useState<"en" | "tw">("en");
  const [channel, setChannel] = useState(channels[0] ?? "sms");
  const { translation, exact } = pickTranslation(template.translations, language, channel);
  const [body, setBody] = useState(translation?.body ?? "");
  const [live, setLive] = useState(template.state === "active");
  const [pending, startTransition] = useTransition();
  const [testing, startTest] = useTransition();
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setChannel(channels[0] ?? "sms");
    setLive(template.state === "active");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [template.id]);

  useEffect(() => {
    setBody(pickTranslation(template.translations, language, channel).translation?.body ?? "");
  }, [template.id, template.translations, language, channel]);

  const preview = renderSample(body);
  const count = smsCount(preview);
  const limit = CHANNEL_LIMIT[channel];
  // Shared wording counts as unsaved for this channel until it has its own row.
  const dirty = body !== (translation?.body ?? "") || (!exact && body.trim() !== "");

  /** Switching tab or language reloads the body - ask before dropping typed changes. */
  function leave(): boolean {
    if (body === (translation?.body ?? "")) return true;
    return window.confirm("Discard your unsaved changes to this message?");
  }

  function insert(name: string) {
    const el = ref.current;
    const token = `{{ ${name} }}`;
    const start = el?.selectionStart ?? body.length;
    const end = el?.selectionEnd ?? body.length;
    setBody(body.slice(0, start) + token + body.slice(end));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(start + token.length, start + token.length);
    });
  }

  function save() {
    startTransition(async () => {
      const res = await saveTranslation(
        { template: template.id, language, channel, subject: translation?.subject ?? "", body },
        exact ? translation?.id : undefined,
      );
      if (!res.ok) {
        toast.error(res.error.fieldErrors?.body?.[0] ?? res.error.detail);
        return;
      }
      toast.success(`${template.key} · ${CHANNEL_LABEL[channel] ?? channel} saved`);
      router.refresh();
    });
  }

  function toggleLive(next: boolean) {
    setLive(next);
    startTransition(async () => {
      const res = await saveTemplate(
        { key: template.key, name: template.name, trigger_event: template.trigger_event, channels, state: next ? "active" : "draft" },
        template.id,
      );
      if (!res.ok) {
        setLive(!next);
        toast.error(res.error.detail);
        return;
      }
      toast.success(next ? `${template.key} is live` : `${template.key} moved to draft`);
      router.refresh();
    });
  }

  function remove() {
    if (!window.confirm(`Delete ${template.key}? This can't be undone.`)) return;
    startTransition(async () => {
      const res = await deleteTemplate(template.id);
      if (!res.ok) {
        toast.error(res.error.detail);
        return;
      }
      toast.success(`${template.key} deleted`);
      router.push("/ops/messaging");
      router.refresh();
    });
  }

  function test() {
    startTest(async () => {
      const res = await sendTemplateTest(template.id, channel, body);
      if (res.ok) toast.success(`Test sent${res.data.sent_to ? ` to ${res.data.sent_to}` : " to your phone"}`);
      else toast.error(res.error.detail);
    });
  }

  return (
    <aside id="template-editor" className="flex scroll-mt-20 flex-col gap-4 rounded-card border border-border-card bg-surface p-4 sm:p-5 lg:sticky lg:top-20">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate font-bold font-mono text-title-lg text-ink">{template.key}</h2>
          <p className="truncate text-caption text-secondary-text">{template.trigger_event || "No trigger - sent manually"}</p>
        </div>
        {canEdit ? (
          <label className="flex shrink-0 items-center gap-2 text-caption text-secondary-text">
            <Switch checked={live} onCheckedChange={toggleLive} disabled={pending} tone="success" label="Live" />
            {live ? "Live" : "Draft"}
          </label>
        ) : null}
      </div>

      <div className="flex items-end justify-between gap-3 border-border-hairline border-b">
      <div role="tablist" aria-label="Channel" className="flex gap-4">
        {channels.map((c) => (
          <button
            key={c}
            type="button"
            role="tab"
            aria-selected={c === channel}
            onClick={() => {
              if (c !== channel && leave()) setChannel(c);
            }}
            className={cn("-mb-px border-b-2 pb-2 font-semibold text-body", c === channel ? "border-accent text-accent" : "border-transparent text-muted hover:text-ink")}
          >
            {CHANNEL_LABEL[c] ?? c}
          </button>
        ))}
      </div>
        <Select
          variant="filter"
          aria-label="Language"
          value={language}
          onChange={(e) => {
            if (leave()) setLanguage(e.target.value as "en" | "tw");
          }}
          wrapperClassName="mb-1.5"
          className="h-7 px-2 text-caption text-secondary-text lg:h-7"
        >
          <option value="en">English{hasWording(template.translations, "en", channel) ? "" : " (new)"}</option>
          <option value="tw">Twi{hasWording(template.translations, "tw", channel) ? "" : " (new)"}</option>
        </Select>
      </div>

      {translation && !exact ? (
        <p className="-mb-2 text-caption text-secondary-text">
          Showing the shared {language === "tw" ? "Twi" : "English"} wording. Saving creates a {CHANNEL_LABEL[channel] ?? channel}-only version; other channels keep the shared one.
        </p>
      ) : null}
      <div className="relative rounded-box border border-border bg-surface focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15">
        <div aria-hidden className="pointer-events-none min-h-28 whitespace-pre-wrap break-words px-3.5 py-3 text-body text-ink leading-7">
          {tokenize(body).map((part, i) =>
            part.variable ? (
              <span key={i} className="rounded-[3px] bg-accent/10 text-accent">
                {part.text}
              </span>
            ) : (
              <span key={i}>{part.text}</span>
            ),
          )}
          {"\u200b"}
        </div>
        <textarea
          ref={ref}
          aria-label={`${CHANNEL_LABEL[channel] ?? channel} message body`}
          value={body}
          readOnly={!canEdit}
          onChange={(e) => setBody(e.target.value)}
          spellCheck
          className="absolute inset-0 size-full resize-none overflow-hidden bg-transparent px-3.5 py-3 text-body text-transparent leading-7 caret-ink outline-none selection:bg-accent/20"
        />
      </div>

      {canEdit ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-caption text-secondary-text">Insert:</span>
          {INSERTABLE.map((v) => (
            <button key={v} type="button" onClick={() => insert(v)} className="rounded-[3px] bg-accent/10 px-1.5 py-0.5 font-mono text-accent text-caption hover:bg-accent/20">
              {v}
            </button>
          ))}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-caption text-secondary-text">
        {channel === "sms" ? (
          <>
            <span>
              {count.chars} chars · {count.segments} SMS segment{count.segments === 1 ? "" : "s"}
              {count.encoding === "Unicode" ? <span className="text-signal-urgent"> · Unicode ({count.unicodeChars.slice(0, 3).join(" ")})</span> : null}
            </span>
            <span>₵{(count.segments * SMS_COST_PER_SEGMENT).toFixed(2)} / recipient</span>
          </>
        ) : (
          <span className={cn(limit && count.chars > limit && "text-signal-bad")}>
            {count.chars}
            {limit ? ` / ${limit}` : ""} chars{limit && count.chars > limit ? " - will be cut off" : ""}
          </span>
        )}
      </div>
      {channel === "sms" && count.encoding === "Unicode" ? (
        <p className="-mt-2 text-caption text-secondary-text">
          Characters like “ - ” or “₵” switch the SMS to Unicode (70 characters per segment). Use “-” and “GHS” to keep it to one segment.
        </p>
      ) : null}

      <div className="flex flex-col gap-1.5">
        <span className="font-bold text-body text-ink">Preview on device</span>
        <div className="rounded-box bg-table-head p-3">
          <div className={cn("rounded-box px-3.5 py-3 text-body text-ink shadow-sm", channel === "whatsapp" ? "bg-callout-success" : "bg-surface")}>
            {channel === "push" ? <p className="mb-0.5 font-semibold text-caption text-secondary-text">Ekatostore</p> : null}
            <p className={cn("whitespace-pre-wrap break-words", channel === "push" && "line-clamp-3")}>{preview || "Start typing to preview."}</p>
          </div>
        </div>
        <p className="text-caption text-muted">Sample data: {SAMPLE_VALUES.first_name}, {SAMPLE_VALUES.product}.</p>
      </div>

      {canEdit ? (
        <div className="grid grid-cols-2 gap-2">
          <Button intent="ghost" size="desktop" loading={testing} disabled={!body.trim()} onClick={test}>
            Send test
          </Button>
          <Button size="desktop" loading={pending} disabled={!dirty || !body.trim()} onClick={save}>
            Save
          </Button>
        </div>
      ) : null}
      {canEdit && !live ? (
        <button type="button" onClick={remove} disabled={pending} className="self-start text-caption text-danger hover:underline disabled:opacity-50">
          Delete draft
        </button>
      ) : null}
    </aside>
  );
}
