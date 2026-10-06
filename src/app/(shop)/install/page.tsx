import { PageHeader } from "@/components/ui";
import { InstallGuideTabs } from "@/components/pwa/install-guide-tabs";

export const metadata = {
  title: "Install the app",
  description: "Add Ekatostore to your home screen on iPhone or Android - step by step.",
};

/** Step-by-step install guide for every phone and browser (opens on the right one). */
export default function InstallPage() {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4">
      <PageHeader title="Install the app" />
      <p className="-mt-2 text-body text-secondary-text">
        Ekatostore works like an app from your home screen - no app store, no big download. Pick your phone below if it isn’t already selected.
      </p>
      <InstallGuideTabs />
    </div>
  );
}
