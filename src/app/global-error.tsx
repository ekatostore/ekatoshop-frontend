"use client";

/**
 * Last-resort error page: shown when even the root layout fails, so it can't
 * rely on the app's styles or components. Reports the error to Sentry.
 */
import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="en-GH">
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeItems: "center", background: "#0f1c33", color: "#ffffff", fontFamily: "system-ui, sans-serif" }}>
        <main style={{ maxWidth: 420, padding: 24, textAlign: "center" }}>
          <p style={{ margin: 0, color: "#f2b233", fontWeight: 700, letterSpacing: "0.08em", fontSize: 13 }}>EKATOSTORE</p>
          <h1 style={{ margin: "12px 0 8px", fontSize: 24 }}>Something went wrong</h1>
          <p style={{ margin: 0, color: "#b0bcd2", lineHeight: 1.5 }}>
            We’ve been notified and are looking into it. Please try again.
          </p>
          {error.digest ? <p style={{ marginTop: 12, color: "#6c7c96", fontSize: 12 }}>Reference: {error.digest}</p> : null}
          <button
            type="button"
            onClick={reset}
            style={{ marginTop: 20, height: 44, padding: "0 20px", borderRadius: 8, border: 0, background: "#f2b233", color: "#0f1c33", fontWeight: 700, cursor: "pointer" }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
