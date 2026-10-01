import { InfoNote, PagePanel } from "@/components/ui";
import { requireStaffMe } from "@/features/auth/staff-session";
import { can } from "@/features/auth/permissions";
import { InviteStaffButton, RolePill, type StaffRow, StaffTable } from "@/features/platform/components/staff-admin";
import { listRoles } from "@/features/platform/queries";
import { isOwnerRole, type RoleWithMatrix } from "@/features/platform/roles";
import { listStaffUsers } from "@/features/platform/staff";
import { guardArea } from "@/features/ops/guard";

export const metadata = { title: "Admin users" };
export const dynamic = "force-dynamic";

/**
 * Admin users (wireframe 37). Staff list from the proposed
 * GET auth/staff/users/; until it exists only you are listed. Roles open
 * their permission matrix. "Sessions" shows where each person is signed in;
 * edit access can sign them out (Owners and Finance only by an Owner).
 */
export default async function AdminUsersPage() {
  await guardArea("settings_admin");
  const me = await requireStaffMe();
  const [roles, staff] = await Promise.all([listRoles().catch(() => [] as RoleWithMatrix[]), listStaffUsers()]);
  const roleList = roles as RoleWithMatrix[];
  const viewerIsOwner = me.is_superuser || isOwnerRole({ name: me.role ?? "" });

  const rows: StaffRow[] = (
    staff ?? [{ id: me.id, full_name: me.full_name, email: me.email, role_id: null, role_name: me.role, status: "active" as const }]
  )
    .map((u) => ({
      id: u.id,
      name: u.full_name || u.email,
      email: u.email,
      roleId: u.role_id,
      roleName: u.role_name ?? (me.is_superuser && u.id === me.id ? "Owner" : "No role"),
      status: u.status,
      you: u.id === me.id || u.email === me.email,
    }))
    .sort((a, b) => Number(b.you) - Number(a.you) || (a.status === "invited" ? 1 : 0) - (b.status === "invited" ? 1 : 0) || a.name.localeCompare(b.name));

  return (
    <PagePanel title="Admin users" actions={can(me, "settings_admin", "edit") ? <InviteStaffButton roles={roleList} /> : null}>
      <StaffTable rows={rows} roles={roleList} sessions={{ canEdit: can(me, "settings_admin", "edit"), viewerIsOwner }} />
      {staff === null ? (
        <p className="px-1 text-caption text-secondary-text">Only you are listed - the staff list needs the backend’s users endpoint.</p>
      ) : null}
      <InfoNote>Refund approval and fund release always require an Owner or Finance role - Ops cannot move money. Every action is written to the audit log.</InfoNote>
      {roleList.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 px-1">
          <span className="text-body text-secondary-text">Roles:</span>
          {roleList.map((r) => (
            <RolePill key={r.id} name={r.name} href={`/ops/settings/roles/${r.id}`} />
          ))}
        </div>
      ) : null}
    </PagePanel>
  );
}
