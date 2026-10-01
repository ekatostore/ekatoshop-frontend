import { describe, expect, it } from "vitest";

import { bellLabel, cursorFrom, dayLabel, groupByDay, newestCreatedAt, relativeTime, toneOf } from "./format";
import type { StaffAlert } from "./types";

// Labels follow the viewer's local calendar, so fixtures are built in local
// time - the tests then hold on any machine's time zone. Midday keeps every
// case clear of midnight.
const local = (month: number, day: number, hour = 12, year = 2026) => new Date(year, month - 1, day, hour).toISOString();
const NOW = new Date(2026, 8, 27, 12);
const ago = (minutes: number) => new Date(NOW.getTime() - minutes * 60_000).toISOString();

function alert(id: string, created_at: string, extra: Partial<StaffAlert> = {}): StaffAlert {
  return { id, kind: "po_overdue", tone: "warn", title: id, body: "", target_type: null, target_id: null, target_ref: null, created_at, read_at: null, ...extra };
}

describe("relativeTime", () => {
  it("matches the design's labels", () => {
    expect(relativeTime(ago(0), NOW)).toBe("just now");
    expect(relativeTime(ago(18), NOW)).toBe("18m ago");
    expect(relativeTime(ago(59), NOW)).toBe("59m ago");
    expect(relativeTime(ago(120), NOW)).toBe("2h ago");
    expect(relativeTime(ago(23 * 60 + 59), NOW)).toBe("23h ago");
    expect(relativeTime(local(9, 26, 8), NOW)).toBe("yesterday");
  });

  it("falls back to a date, with the year only when it differs", () => {
    expect(relativeTime(local(9, 15), NOW)).toBe("15 Sep");
    expect(relativeTime(local(9, 15, 12, 2025), NOW)).toBe("15 Sep 2025");
  });

  it("treats a slightly-future server clock as just now and ignores junk", () => {
    expect(relativeTime(new Date(NOW.getTime() + 30_000).toISOString(), NOW)).toBe("just now");
    expect(relativeTime("not a date", NOW)).toBe("");
  });
});

describe("day grouping", () => {
  it("labels today, yesterday and older days", () => {
    expect(dayLabel(ago(60), NOW)).toBe("Today");
    expect(dayLabel(local(9, 26), NOW)).toBe("Yesterday");
    expect(dayLabel(local(9, 14), NOW)).toBe("Monday 14 Sep");
  });

  it("keeps feed order and merges consecutive days", () => {
    const groups = groupByDay(
      [alert("a", ago(10)), alert("b", ago(90)), alert("c", local(9, 26, 9)), alert("d", local(9, 14, 9))],
      NOW,
    );
    expect(groups.map((g) => [g.label, g.items.map((i) => i.id)])).toEqual([
      ["Today", ["a", "b"]],
      ["Yesterday", ["c"]],
      ["Monday 14 Sep", ["d"]],
    ]);
  });
});

describe("cursorFrom", () => {
  it("pulls the cursor out of DRF's absolute next URL", () => {
    expect(cursorFrom("http://api:8000/api/v1/ops/me/alerts/?cursor=cD0yMDI2&page_size=8")).toBe("cD0yMDI2");
    expect(cursorFrom("/api/v1/ops/me/alerts/?cursor=abc")).toBe("abc");
  });
  it("is undefined at the end of the feed", () => {
    expect(cursorFrom(null)).toBeUndefined();
    expect(cursorFrom("http://api/alerts/?page_size=8")).toBeUndefined();
  });
});

describe("newestCreatedAt (read-all cut-off)", () => {
  it("is the newest alert shown, whatever the order", () => {
    expect(newestCreatedAt([alert("a", ago(90)), alert("b", ago(5)), alert("c", ago(30))])).toBe(ago(5));
  });
  it("is null when nothing has been shown", () => {
    expect(newestCreatedAt([])).toBeNull();
  });
});

describe("labels and tones", () => {
  it("names the bell with its unread count", () => {
    expect(bellLabel(0)).toBe("Notifications");
    expect(bellLabel(3)).toBe("Notifications, 3 unread");
    expect(bellLabel(140)).toBe("Notifications, 99+ unread");
  });
  it("maps an unknown tone to neutral", () => {
    expect(toneOf({ tone: "bad" })).toBe("bad");
    expect(toneOf({ tone: "purple" as StaffAlert["tone"] })).toBe("neutral");
  });
});
