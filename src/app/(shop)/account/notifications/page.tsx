import { NotifPrefsCard } from "@/features/account/components/account-cards";
import { Panel } from "@/features/account/components/ui";
import { fetchNotifPrefs } from "@/features/account/server";
import { MobileBar } from "@/features/shop/components/mobile-bar";

export const dynamic = "force-dynamic";
export const metadata = { title: "Notification settings" };

export default async function NotifSettingsPage() {
  const prefs = await fetchNotifPrefs();
  return (
    <>
      <MobileBar title="Notifications" backHref="/account" />
      {prefs ? (
        <NotifPrefsCard prefs={prefs} />
      ) : (
        <Panel title="Notify me about">
          <p className="text-body text-secondary-text">Choosing which updates you get isn’t available yet. For now we send every update about your orders and refunds by SMS.</p>
        </Panel>
      )}
    </>
  );
}
