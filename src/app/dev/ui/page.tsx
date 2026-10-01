import { notFound } from "next/navigation";

import { UiShowcase } from "./showcase";

export const metadata = { title: "UI kit - Phase 2" };

/** Dev-only gallery for the Phase 2 kit. 404s in production. */
export default function UiKitPage() {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <main className="mx-auto flex max-w-desktop-frame flex-col gap-5 bg-background-modal p-4 lg:p-8">
      <header>
        <h1 className="font-semibold text-display-lg text-ink">Phase 2 UI kit</h1>
        <p className="text-secondary-text">
          The app-level components the shells and later phases build on. Check each at 390px and
          1180px.
        </p>
      </header>
      <UiShowcase />
    </main>
  );
}
