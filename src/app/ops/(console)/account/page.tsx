import { can } from "@/features/auth/permissions";
import { requireStaffMe } from "@/features/auth/staff-session";
import { AccountScreen } from "@/features/staff-account/components/account-screen";
import { defaultPrefs, visibleAlerts } from "@/features/staff-account/notification-prefs";
import { getLoginHistory, getMyNotificationPrefs, getStaffAccount } from "@/features/staff-account/queries";
import { sessionDevice } from "@/features/staff-account/ua";

export const metadata = { title: "My account" };
export const dynamic = "force-dynamic";

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/**
 * My account (wireframe 42): Profile & security (default), My notifications
 * (?tab=notifications) and Sessions (?tab=sessions). No guardArea - every
 * staff member manages their own account.
 */
export default async function OpsAccountPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requireStaffMe();
  const tab = first((await searchParams).tab);
  const { account, source } = await getStaffAccount();
  const subtitle = [account.full_name || me.full_name, account.role ?? me.role, account.email].filter(Boolean).join(" · ");

  if (tab === "notifications") {
    const saved = await getMyNotificationPrefs();
    const appDevices = account.sessions.filter((s) => sessionDevice(s).kind === "app" || /Ekato(?:shop|store) ?Ops/i.test(s.device ?? "")).length;
    return (
      <AccountScreen
        subtitle={subtitle}
        data={{
          tab: "notifications",
          initial: saved ?? defaultPrefs(appDevices > 0, Boolean(account.phone)),
          saved: saved !== null,
          alerts: visibleAlerts((area) => can(me, area, "view")),
          email: account.email,
          phone: account.phone ?? null,
          appDevices,
          canTeamSettings: can(me, "settings_admin", "view"),
        }}
      />
    );
  }

  if (tab === "sessions") {
    return <AccountScreen subtitle={subtitle} data={{ tab: "sessions", sessions: account.sessions, history: await getLoginHistory() }} />;
  }

  return <AccountScreen subtitle={subtitle} data={{ tab: "profile", account, source }} />;
}
