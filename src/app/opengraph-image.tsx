import { ImageResponse } from "next/og";

/**
 * The default link preview (WhatsApp, Facebook, X, iMessage) for every page
 * that doesn't set its own - a campaign page uses its product photo instead.
 */
export const alt = "Ekatostore: buy together, pay import prices";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const NAVY = "#0f1c33";
const MARIGOLD = "#f2b233";

/** The "E" mark: a spine and three bars stepping down (18:14:10), as in the logo. */
function Mark({ unit }: { unit: number }) {
  const bar = unit * 4.5;
  const gap = unit * 2.25;
  const bars = [18, 14, 10];
  return (
    <div style={{ display: "flex", position: "relative", width: unit * 18, height: unit * 18 }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: bar, height: unit * 18, background: MARIGOLD, borderRadius: unit * 1.25 }} />
      {bars.map((w, i) => (
        <div
          key={w}
          style={{ position: "absolute", left: 0, top: i * (bar + gap), width: unit * w, height: bar, background: MARIGOLD, borderRadius: unit * 1.25 }}
        />
      ))}
    </div>
  );
}

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: NAVY, padding: 72 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
          <Mark unit={5} />
          <div style={{ display: "flex", fontSize: 56, fontWeight: 700, color: "#ffffff", letterSpacing: -1 }}>
            Ekato<span style={{ color: MARIGOLD }}>store</span>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ fontSize: 76, fontWeight: 700, color: "#ffffff", lineHeight: 1.05, letterSpacing: -2 }}>Buy together. Pay import prices.</div>
          <div style={{ fontSize: 32, color: "rgba(255,255,255,0.72)", lineHeight: 1.35 }}>
            Group buys for phones, laptops and appliances in Ghana. Duty included. Full refund if the group doesn’t fill.
          </div>
        </div>
      </div>
    ),
    size,
  );
}
