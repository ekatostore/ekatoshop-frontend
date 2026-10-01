"use client";

import { ChevronDown, LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

import { Avatar, Menu, MenuItem, MenuLabel, MenuSeparator, ThemeToggle } from "@/components/ui";
import { customerLogout } from "@/features/auth/actions";
import { staffLogout } from "@/features/auth/staff-actions";
import { cn } from "@/lib/cn";

export interface UserMenuLink {
  label: string;
  href: string;
}

/**
 * Avatar dropdown for both shells. Holds the theme control as a labelled
 * "Appearance" row (it used to sit loose in the header). Sign-out runs the
 * matching Server Action (which clears the httpOnly cookie) and then sends the
 * person to the right sign-in door.
 */
export function UserMenu({
  principal,
  name,
  subtitle,
  links = [],
  showAppearance = true,
  compactTrigger = false,
  avatarUrl,
}: {
  principal: "customer" | "staff";
  name: string;
  /** Profile photo; initials when absent. */
  avatarUrl?: string | null;
  subtitle?: string;
  links?: UserMenuLink[];
  showAppearance?: boolean;
  /** Avatar only, no chevron - the console top bar's tighter treatment. */
  compactTrigger?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function signOut() {
    startTransition(async () => {
      if (principal === "staff") {
        await staffLogout();
        router.replace("/ops/login");
      } else {
        await customerLogout();
        router.replace("/login");
      }
    });
  }

  return (
    <Menu
      className="min-w-60"
      trigger={
        <span
          className={cn(
            "flex items-center gap-1.5 rounded-full transition-colors duration-150 hover:bg-background-modal",
            compactTrigger ? "p-0.5" : "py-0.5 pr-1.5 pl-0.5",
          )}
        >
          <Avatar
            name={name}
            src={avatarUrl}
            size="sm"
            className={compactTrigger ? "bg-background-modal text-secondary-text ring-1 ring-border" : undefined}
          />
          {compactTrigger ? <span className="sr-only">Account menu</span> : <ChevronDown className="size-4 text-secondary-text" />}
        </span>
      }
    >
      <MenuLabel>
        <span className="block truncate font-medium text-body text-ink">{name}</span>
        {subtitle ? <span className="block truncate">{subtitle}</span> : null}
      </MenuLabel>
      <MenuSeparator />
      {links.map((link) => (
        <MenuItem key={link.href} href={link.href}>
          {link.label}
        </MenuItem>
      ))}
      {showAppearance ? (
        <>
          {links.length > 0 ? <MenuSeparator /> : null}
          {/* Clicks here change the theme but keep the menu open (Menu closes on any bubbled click). */}
          <div
            className="flex items-center justify-between gap-3 px-2.5 py-1.5"
            onClick={(event) => event.stopPropagation()}
          >
            <span className="text-body text-ink">Appearance</span>
            <ThemeToggle variant="inline" />
          </div>
        </>
      ) : null}
      {links.length > 0 || showAppearance ? <MenuSeparator /> : null}
      <MenuItem onSelect={signOut} danger>
        <LogOut className="size-4" />
        {pending ? "Signing out…" : "Sign out"}
      </MenuItem>
    </Menu>
  );
}
