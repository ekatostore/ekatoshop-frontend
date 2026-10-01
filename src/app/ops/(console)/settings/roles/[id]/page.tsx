import { notFound } from "next/navigation";

import { can } from "@/features/auth/permissions";
import { RoleMatrix } from "@/features/platform/components/role-matrix";
import { listRoles } from "@/features/platform/queries";
import type { RoleWithMatrix } from "@/features/platform/roles";
import { guardArea } from "@/features/ops/guard";

export const metadata = { title: "Role permissions" };
export const dynamic = "force-dynamic";

/** Role permissions (wireframe 38). */
export default async function RolePage({ params }: { params: Promise<{ id: string }> }) {
  const me = await guardArea("settings_admin");
  const { id } = await params;
  const role = ((await listRoles()) as RoleWithMatrix[]).find((r) => r.id === id);
  if (!role) notFound();
  return (
    <div className="mx-auto w-full max-w-3xl">
      <RoleMatrix role={role} canEdit={can(me, "settings_admin", "edit")} />
    </div>
  );
}
