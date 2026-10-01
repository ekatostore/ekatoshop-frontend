"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Callout } from "@/components/ui";
import { cn } from "@/lib/cn";

import { saveRole } from "../actions";
import {
  isMoneyCell,
  isMoneyRole,
  isOwnerRole,
  MATRIX_ACTIONS,
  MATRIX_AREAS,
  matrixFromRole,
  type RoleWithMatrix,
  sameMatrix,
  toggleCell,
  triStateFromMatrix,
} from "../roles";

const HEAD = "type-table-head whitespace-nowrap px-3 py-2.5 text-left";

/** Role permissions (wireframe 38): areas × view / create / edit / approve. */
export function RoleMatrix({ role, canEdit }: { role: RoleWithMatrix; canEdit: boolean }) {
  const router = useRouter();
  const saved = matrixFromRole(role);
  const [matrix, setMatrix] = useState(saved);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const owner = isOwnerRole(role);
  const money = isMoneyRole(role);
  const locked = !canEdit || owner;
  const dirty = !sameMatrix(saved, matrix);

  function save() {
    setError(null);
    startTransition(async () => {
      const res = await saveRole({ permissions: triStateFromMatrix(matrix), permissions_matrix: matrix }, role.id);
      if (!res.ok) {
        setError(res.error.detail);
        return;
      }
      toast.success(`${role.name} saved`);
      router.refresh();
    });
  }

  return (
    <section className="overflow-hidden rounded-card border border-border-card bg-surface">
      <header className="flex flex-wrap items-center justify-between gap-3 border-border-hairline border-b px-4 py-4 sm:px-6">
        <div className="min-w-0">
          <p className="text-caption text-secondary-text">
            <Link href="/ops/settings/users" className="hover:text-ink hover:underline">
              Admin users
            </Link>{" "}
            / Roles
          </p>
          <h1 className="font-bold text-heading text-ink">Role permissions - {role.name}</h1>
        </div>
        {!locked ? (
          <Button size="desktop" loading={pending} disabled={!dirty} onClick={save} className="w-full sm:w-auto">
            Save role
          </Button>
        ) : null}
      </header>
      <div className="flex flex-col gap-4 bg-background-desktop p-3 sm:p-6">
        {error ? <Callout tone="error">{error}</Callout> : null}
        <div className="overflow-x-auto rounded-card border border-border-card bg-surface">
          <table className="w-full min-w-[480px] border-collapse text-body">
            <thead className="border-border-hairline border-b bg-table-head">
              <tr>
                <th className={`${HEAD} pl-4`}>Area</th>
                {MATRIX_ACTIONS.map((a) => (
                  <th key={a} className={cn(HEAD, "w-20 text-center")}>
                    {a}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {MATRIX_AREAS.map((area) => (
                <tr key={area.key} className="border-border-hairline border-b last:border-0">
                  <td className="py-3 pr-3 pl-4 text-ink">{area.label}</td>
                  {MATRIX_ACTIONS.map((action) => {
                    const policy = !money && isMoneyCell(area.key, action);
                    return (
                      <td key={action} className="px-3 py-3 text-center">
                        <input
                          type="checkbox"
                          aria-label={`${area.label}: ${action}`}
                          checked={matrix[area.key]?.[action] ?? false}
                          disabled={locked || policy}
                          title={policy ? "Money movement is Owner/Finance only" : undefined}
                          onChange={(e) => setMatrix((m) => toggleCell(m, area.key, action, e.target.checked, money))}
                          className="size-3.5 accent-accent disabled:opacity-40"
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {owner ? (
          <p className="rounded-box border border-callout-info-border bg-callout-info px-3.5 py-3 text-body text-callout-info-fg">The Owner role always has every permission.</p>
        ) : !money ? (
          <p className="rounded-box border border-callout-warn-border bg-callout-warn px-3.5 py-3 text-body text-callout-warn-fg">
            ! Money movement (release, refund, payout) cannot be granted to {role.name} - it is Owner/Finance only by policy.
          </p>
        ) : (
          <p className="text-caption text-secondary-text">This role can move money. Every release, refund and payout is still written to the audit log.</p>
        )}
        <p className="text-caption text-secondary-text">Create, edit and approve include view. Changes apply at each person’s next page load.</p>
      </div>
    </section>
  );
}
