"use client";

import type { AlertDef } from "../notification-prefs";
import type { AccountSource, LoginEvent, MyNotificationPrefs, StaffAccount } from "../types";
import { MyNotifications } from "./my-notifications";
import { ProfileSecurity } from "./profile-security";
import { SessionsTab } from "./sessions-tab";

export type AccountScreenData =
  | { tab: "profile"; account: StaffAccount; source: AccountSource }
  | {
      tab: "notifications";
      initial: MyNotificationPrefs;
      saved: boolean;
      alerts: AlertDef[];
      email: string;
      phone: string | null;
      appDevices: number;
      canTeamSettings: boolean;
    }
  | { tab: "sessions"; sessions: StaffAccount["sessions"]; history: LoginEvent[] | null };

/** The only client entry for /ops/account - renders the selected tab. */
export function AccountScreen({ subtitle, data }: { subtitle: string; data: AccountScreenData }) {
  if (data.tab === "notifications") {
    return (
      <MyNotifications
        subtitle={subtitle}
        initial={data.initial}
        saved={data.saved}
        alerts={data.alerts}
        email={data.email}
        phone={data.phone}
        appDevices={data.appDevices}
        canTeamSettings={data.canTeamSettings}
      />
    );
  }
  if (data.tab === "sessions") return <SessionsTab subtitle={subtitle} sessions={data.sessions} history={data.history} />;
  return <ProfileSecurity account={data.account} source={data.source} subtitle={subtitle} />;
}
