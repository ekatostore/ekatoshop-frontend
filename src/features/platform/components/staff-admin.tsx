"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Callout, Dialog, Field, Input, MobileRow, MobileRows, Pill, RadioCards } from "@/components/ui";
import { cn } from "@/lib/cn";

import { inviteStaff } from "../actions";
import { isOwnerRole, roleSummary, roleTone, type RoleWithMatrix } from "../roles";
import { sessionsProtected } from "../staff-sessions";
import { type SessionsTarget, StaffSessionsDrawer } from "./staff-sessions-drawer";

export interface StaffRow {
  id: string;
  name: string;
  email: string;
  roleId: string | null;
  roleName: string;
  status: "active" | "invited" | "suspended";
  you: boolean;
}

export function RolePill({ name, href }: { name: string; href?: string }) {
  const tone = roleTone(name);
  const pill =
    tone === "owner" ? (
      <span className="inline-flex items-center rounded-input-sm bg-primary px-2 py-0.5 font-semibold text-caption text-primary-foreground">{name}</span>
    ) : (
      <Pill tone={tone} className="rounded-input-sm px-2 font-semibold">
        {name}
      </Pill>
    );
  return href ? (
    <Link href={href} className="inline-flex hover:opacity-80">
      {pill}
    </Link>
  ) : (
    pill
  );
}

const STATUS: Record<StaffRow["status"], { label: string; cls: string }> = {
  active: { label: "Active", cls: "text-signal-good" },
  invited: { label: "Invited", cls: "text-signal-urgent" },
  suspended: { label: "Suspended", cls: "text-signal-bad" },
};
const HEAD = "type-table-head whitespace-nowrap px-3 py-2.5 text-left";

/** Who's looking, for the Sessions column: can they end sessions, and are they an Owner? */
export interface SessionsAccess {
  canEdit: boolean;
  viewerIsOwner: boolean;
}

/**
 * "Sessions" for a row: your own open in My account; invited people have
 * none; everyone else opens the sessions drawer.
 */
function SessionsButton({ row, onOpen, className }: { row: StaffRow; onOpen: () => void; className?: string }) {
  const cls = cn("font-semibold text-accent text-body hover:underline", className);
  if (row.status === "invited") return null;
  if (row.you)
    return (
      <Link href="/ops/account?tab=sessions" className={cls}>
        Sessions
      </Link>
    );
  return (
    <button type="button" onClick={onOpen} className={cls} aria-label={`Sessions for ${row.name}`}>
      Sessions
    </button>
  );
}

/** Admin users table (wireframe 37). */
export function StaffTable({ rows, roles, sessions }: { rows: StaffRow[]; roles: RoleWithMatrix[]; sessions?: SessionsAccess }) {
  const [target, setTarget] = useState<SessionsTarget | null>(null);
  const byId = new Map(roles.map((r) => [r.id, r]));
  const roleOf = (r: StaffRow) => (r.roleId ? byId.get(r.roleId) : roles.find((x) => x.name === r.roleName));
  const perms = (r: StaffRow) => {
    const role = roleOf(r);
    return role ? roleSummary(role) : "-";
  };
  const roleHref = (r: StaffRow) => {
    const role = roleOf(r);
    return role ? `/ops/settings/roles/${role.id}` : undefined;
  };
  const open = (r: StaffRow) => setTarget({ id: r.id, name: r.name, roleName: r.roleName });
  const targetRow = target ? rows.find((r) => r.id === target.id) : undefined;
  const heads = ["Name", "Email", "Role", "Key permissions", "Status", ...(sessions ? ["Sessions"] : [])];
  return (
    <>
      <div className="hidden overflow-hidden rounded-card border border-border-card bg-surface md:block">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-body">
            <thead className="border-border-hairline border-b bg-table-head">
              <tr>
                {heads.map((h, i) => (
                  <th key={h} className={cn(HEAD, i === 0 && "pl-4", i === heads.length - 1 && "pr-4")}>
                    {h === "Sessions" ? <span className="sr-only">{h}</span> : h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const invited = r.status === "invited";
                return (
                  <tr key={r.id} className="border-border-hairline border-b last:border-0">
                    <td className={cn("py-3 pr-3 pl-4 font-semibold", invited ? "text-muted" : "text-ink")}>
                      {r.name}
                      {r.you ? " (you)" : ""}
                    </td>
                    <td className={cn("px-3 py-3", invited ? "text-muted" : "text-secondary-text")}>{r.email}</td>
                    <td className="px-3 py-3">
                      <RolePill name={r.roleName} href={roleHref(r)} />
                    </td>
                    <td className={cn("px-3 py-3", invited ? "text-muted" : "text-secondary-text")}>{perms(r)}</td>
                    <td className={cn("py-3 pl-3 font-semibold", sessions ? "pr-3" : "pr-4", STATUS[r.status].cls)}>{STATUS[r.status].label}</td>
                    {sessions ? (
                      <td className="py-3 pr-4 pl-3 text-right">
                        <SessionsButton row={r} onOpen={() => open(r)} />
                      </td>
                    ) : null}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      <MobileRows>
        {rows.map((r) => (
          <MobileRow
            key={r.id}
            title={`${r.name}${r.you ? " (you)" : ""}`}
            trailing={<span className={STATUS[r.status].cls}>{STATUS[r.status].label}</span>}
            meta={`${r.email} · ${perms(r)}`}
            status={
              <>
                <RolePill name={r.roleName} href={roleHref(r)} />
                {sessions ? <SessionsButton row={r} onOpen={() => open(r)} className="ml-auto" /> : null}
              </>
            }
          />
        ))}
      </MobileRows>
      {sessions ? (
        <StaffSessionsDrawer
          target={target}
          onClose={() => setTarget(null)}
          canEdit={sessions.canEdit}
          protectedByRole={targetRow ? sessionsProtected(roleOf(targetRow) ?? { name: targetRow.roleName }, sessions.viewerIsOwner) : false}
        />
      ) : null}
    </>
  );
}

/** "+ Invite staff" (wireframe 38): email + role; the link is valid 72 hours. */
export function InviteStaffButton({ roles }: { roles: RoleWithMatrix[] }) {
  const router = useRouter();
  const invitable = roles.filter((r) => !isOwnerRole(r));
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [roleId, setRoleId] = useState(invitable[0]?.id ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const valid = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim()) && roleId;

  function send() {
    setError(null);
    startTransition(async () => {
      const res = await inviteStaff(email.trim().toLowerCase(), roleId);
      if (!res.ok) {
        setError(res.error.fieldErrors?.email?.[0] ?? res.error.fieldErrors?.role_id?.[0] ?? res.error.detail);
        return;
      }
      toast.success(`Invite sent to ${email.trim()} - the link is valid for 72 hours`);
      setOpen(false);
      setEmail("");
      router.refresh();
    });
  }

  return (
    <>
      <Button size="desktop" className="w-full sm:w-auto" onClick={() => setOpen(true)}>
        + Invite staff
      </Button>
      <Dialog
        open={open}
        onClose={pending ? () => undefined : () => setOpen(false)}
        size="md"
        hideClose
        title="Invite staff"
        description="They’ll get an email link, valid 72 hours."
        footer={
          <>
            <Button intent="ghost" size="desktop" disabled={pending} onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button size="desktop" loading={pending} disabled={!valid} onClick={send}>
              Send invite
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          {error ? <Callout tone="error">{error}</Callout> : null}
          <Field quiet label="Email">
            {(f) => <Input {...f} type="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@ekatostore.co" />}
          </Field>
          <div className="flex flex-col gap-1.5">
            <span className="font-medium text-label text-secondary-text">Role</span>
            {invitable.length === 0 ? (
              <p className="text-body text-secondary-text">No roles to invite into yet.</p>
            ) : (
              <RadioCards label="Role" value={roleId} onValueChange={setRoleId} options={invitable.map((r) => ({ value: r.id, title: r.name, hint: roleSummary(r) }))} />
            )}
          </div>
        </div>
      </Dialog>
    </>
  );
}
