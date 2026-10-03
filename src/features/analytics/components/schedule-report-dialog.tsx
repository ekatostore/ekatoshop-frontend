"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { AddChip, Button, Callout, Checkbox, Dialog, Field, OptionGrid, Select, TimePicker, TokenChip } from "@/components/ui";
import { rawJson } from "@/lib/api/raw";

import type { ReportSlug } from "../types";

type Frequency = "daily" | "weekly" | "monthly";

const FREQUENCIES: { value: Frequency; label: string }[] = [
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
];

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
/** 1–28 so every month has the date. */
const MONTH_DAYS = Array.from({ length: 28 }, (_, i) => String(i + 1));
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/**
 * POST /api/v1/ops/reports/schedules/ - not in the API yet (see the backend
 * gap list). This is the shape the backend is asked to accept.
 */
interface ScheduleBody {
  report: ReportSlug;
  frequency: Frequency;
  /** Weekly only, lower-case English weekday. */
  weekday: string | null;
  /** Monthly only, 1–28. */
  day_of_month: number | null;
  /** 24h HH:MM in `timezone`. */
  time: string;
  timezone: "GMT";
  recipients: string[];
  attachments: ("pdf" | "csv")[];
}

/**
 * Schedule this report - reached from Analytics and from a drill-down.
 * Frequency picks the cadence; Day is a weekday for weekly and a date for
 * monthly (disabled for daily); at least one attachment must stay ticked or
 * the email would be empty.
 */
export function ScheduleReportDialog({
  slug,
  title,
  window,
  defaultRecipients = [],
  triggerIntent = "primary",
}: {
  slug: ReportSlug;
  title: string;
  window: string;
  defaultRecipients?: string[];
  /** The analytics overview shows this as a secondary (white) button. */
  triggerIntent?: "primary" | "ghost";
}) {
  const [open, setOpen] = useState(false);
  const [frequency, setFrequency] = useState<Frequency>("weekly");
  const [weekday, setWeekday] = useState("Monday");
  const [monthDay, setMonthDay] = useState("1");
  const [time, setTime] = useState("07:00");
  const [recipients, setRecipients] = useState<string[]>(defaultRecipients);
  const [adding, setAdding] = useState(false);
  const [entry, setEntry] = useState("");
  const [pdf, setPdf] = useState(true);
  const [csv, setCsv] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const entryRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (adding) entryRef.current?.focus();
  }, [adding]);

  function addRecipient() {
    const email = entry.trim().toLowerCase();
    if (!email) {
      setAdding(false);
      return;
    }
    if (!EMAIL.test(email)) {
      setError(`"${email}" isn't an email address.`);
      return;
    }
    setError(null);
    if (!recipients.includes(email)) setRecipients([...recipients, email]);
    setEntry("");
    setAdding(false);
  }

  async function submit() {
    if (recipients.length === 0) {
      setError("Add at least one recipient.");
      return;
    }
    if (!pdf && !csv) {
      setError("Attach the PDF summary, the CSV data, or both.");
      return;
    }
    setError(null);
    setSaving(true);
    const attachments: ScheduleBody["attachments"] = [];
    if (pdf) attachments.push("pdf");
    if (csv) attachments.push("csv");
    const body: ScheduleBody = {
      report: slug,
      frequency,
      weekday: frequency === "weekly" ? weekday.toLowerCase() : null,
      day_of_month: frequency === "monthly" ? Number(monthDay) : null,
      time,
      timezone: "GMT",
      recipients,
      attachments,
    };
    try {
      await rawJson("/api/v1/ops/reports/schedules/", { method: "POST", body: JSON.stringify(body) });
      toast.success(`Scheduled: ${title}, ${frequency}.`);
      setOpen(false);
    } catch {
      setError("The schedule wasn't saved. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Button intent={triggerIntent} size="desktop" className="flex-1 sm:flex-none" onClick={() => setOpen(true)}>
        Schedule report
      </Button>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        size="md"
        hideClose
        title="Schedule this report"
        description={`${title} · ${window}`}
        footer={
          <>
            <Button intent="ghost" size="desktop" onClick={() => setOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button size="desktop" onClick={submit} loading={saving}>
              Schedule
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          {error ? <Callout tone="error">{error}</Callout> : null}

          <div className="flex flex-col gap-1.5">
            <span className="font-medium text-label text-secondary-text">Frequency</span>
            <OptionGrid
              label="Frequency"
              options={FREQUENCIES}
              value={frequency}
              onValueChange={setFrequency}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field quiet label={frequency === "monthly" ? "Date" : "Day"}>
              {(f) =>
                frequency === "monthly" ? (
                  <Select {...f} value={monthDay} onChange={(e) => setMonthDay(e.target.value)}>
                    {MONTH_DAYS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </Select>
                ) : (
                  <Select
                    {...f}
                    value={frequency === "daily" ? "" : weekday}
                    disabled={frequency === "daily"}
                    onChange={(e) => setWeekday(e.target.value)}
                  >
                    {frequency === "daily" ? <option value="">Every day</option> : null}
                    {WEEKDAYS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </Select>
                )
              }
            </Field>
            <Field quiet label="Time">
              {() => (
                <div className="flex items-center gap-2">
                  <TimePicker label="Send at" value={time} onValueChange={setTime} />
                  <span className="text-body text-secondary-text">GMT</span>
                </div>
              )}
            </Field>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="font-medium text-label text-secondary-text">Send to</span>
            <div className="flex flex-wrap items-center gap-1.5">
              {recipients.map((email) => (
                <TokenChip
                  key={email}
                  onRemove={() => setRecipients(recipients.filter((r) => r !== email))}
                  removeLabel={`Remove ${email}`}
                >
                  {email}
                </TokenChip>
              ))}
              {adding ? (
                <input
                  ref={entryRef}
                  type="email"
                  value={entry}
                  onChange={(e) => setEntry(e.target.value)}
                  onBlur={addRecipient}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === ",") {
                      e.preventDefault();
                      addRecipient();
                    }
                    if (e.key === "Escape") {
                      // Cancel the entry only - don't let Esc close the whole dialog.
                      e.preventDefault();
                      e.stopPropagation();
                      setEntry("");
                      setAdding(false);
                    }
                  }}
                  placeholder="name@ekatostore.com"
                  aria-label="Recipient email"
                  className="h-7 w-52 rounded-chip border border-accent px-3 text-body-sm text-ink outline-none"
                />
              ) : (
                <AddChip onClick={() => setAdding(true)}>Add</AddChip>
              )}
            </div>
          </div>

          <fieldset className="flex flex-col">
            <legend className="mb-1.5 font-medium text-label text-secondary-text">Attach as</legend>
            <div className="flex flex-wrap gap-x-6 gap-y-2">
              <Checkbox size="compact" checked={pdf} onChange={(e) => setPdf(e.target.checked)}>
                PDF summary
              </Checkbox>
              <Checkbox size="compact" checked={csv} onChange={(e) => setCsv(e.target.checked)}>
                CSV data
              </Checkbox>
            </div>
          </fieldset>
        </div>
      </Dialog>
    </>
  );
}
