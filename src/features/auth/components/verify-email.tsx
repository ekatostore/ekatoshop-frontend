"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import { Button, Callout, Spinner } from "@/components/ui";
import { buttonVariants } from "@/components/ui/variants";
import { cn } from "@/lib/cn";

import { confirmEmail, sendEmailVerification } from "../actions";
import { emailLinkOutcome } from "../flow";
import type { ActionError } from "../types";
import { AuthFormError } from "./auth-form-error";
import { AuthHeading } from "./auth-shell";

type View = "checking" | "confirmed" | "invalid" | "retry" | "missing" | "resend";

const primary = cn(buttonVariants({ size: "mobile", block: true }), "lg:h-11");
const ghost = cn(buttonVariants({ intent: "ghost", size: "mobile", block: true }), "lg:h-11");

/**
 * The page behind the confirmation link in the email. Posts the token once
 * on load (public - the link may be opened on another device), then shows
 * confirmed / invalid / retry. A signed-in buyer can ask for a fresh link
 * here; a signed-out one is sent to sign in and brought back (`?resend=1`).
 */
export function VerifyEmail({ token, signedIn, resendMode }: { token: string | null; signedIn: boolean; resendMode: boolean }) {
  const router = useRouter();
  const [view, setView] = useState<View>(token ? "checking" : resendMode && signedIn ? "resend" : "missing");
  const [email, setEmail] = useState<string | null>(null);
  const [resent, setResent] = useState<"sent" | "no_email" | null>(null);
  const [error, setError] = useState<ActionError | null>(null);
  const [checking, startCheck] = useTransition();
  const [sending, startSend] = useTransition();
  const posted = useRef(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  function check() {
    if (!token) return;
    setView("checking");
    startCheck(async () => {
      const res = await confirmEmail(token);
      const outcome = emailLinkOutcome(res);
      setView(outcome);
      if (res.ok) {
        setEmail(res.data.email);
        // Signed in: re-render server data so `me.email_verified` (and email sign-in options) update.
        if (signedIn) router.refresh();
      }
      // Keep the token out of history and screenshots once it's been used.
      if (outcome !== "retry") window.history.replaceState(null, "", "/verify-email");
    });
  }

  // Post once on load - guarded so React's dev double-effect doesn't post twice.
  useEffect(() => {
    if (posted.current) return;
    posted.current = true;
    check();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (view !== "checking") headingRef.current?.focus();
  }, [view]);

  function resend() {
    setError(null);
    startSend(async () => {
      const res = await sendEmailVerification();
      if (res.ok) {
        if (res.data.alreadyConfirmed) {
          setView("confirmed");
          router.refresh();
        } else setResent("sent");
        return;
      }
      if (res.error.code === "no_email") {
        setResent("no_email");
        return;
      }
      setError(res.error);
    });
  }

  if (view === "checking") {
    return (
      <div className="flex flex-col items-center gap-4 py-10 text-center" role="status" aria-live="polite">
        <Spinner className="size-7 text-accent" />
        <p className="font-semibold text-body-lg text-ink">Confirming your email…</p>
      </div>
    );
  }

  if (view === "confirmed") {
    return (
      <div className="flex flex-col gap-5">
        <span aria-hidden className="grid size-12 place-items-center rounded-full bg-signal-good text-on-solid">
          <Check className="size-6" strokeWidth={3} />
        </span>
        <AuthHeading
          ref={headingRef}
          title="Email confirmed"
          subtitle={
            <>
              {email ? <span className="break-all text-ink">{email}</span> : "Your email"} is confirmed. You can now get sign-in and
              password-reset codes by email.
            </>
          }
        />
        <Link href={signedIn ? "/account" : "/login/password"} className={primary}>
          {signedIn ? "Go to my account" : "Sign in"}
        </Link>
        <Link href="/browse" className="self-center font-semibold text-accent text-body-lg hover:underline">
          Browse group buys
        </Link>
      </div>
    );
  }

  if (view === "retry") {
    return (
      <div className="flex flex-col gap-5">
        <AuthHeading ref={headingRef} title="We couldn’t check the link" subtitle="That’s on our side or your connection - the link itself may be fine." />
        <Button size="mobile" block loading={checking} onClick={check} className="lg:h-11">
          Try again
        </Button>
      </div>
    );
  }

  const heading =
    view === "resend"
      ? { title: "Get a new confirmation link", subtitle: "We’ll email a fresh link to the address on your account. It works for 48 hours." }
      : view === "missing"
        ? { title: "This link is incomplete", subtitle: "Open the link from the email again - the whole link, including everything after “token=”." }
        : {
            title: "This link doesn’t work any more",
            subtitle: "Links last 48 hours, and if you asked for more than one, only the newest works.",
          };

  const signInForLink = `/login/password?next=${encodeURIComponent("/verify-email?resend=1")}`;

  return (
    <div className="flex flex-col gap-5">
      <span aria-hidden className="grid size-12 place-items-center rounded-full bg-callout-warn font-bold text-callout-warn-fg text-heading">
        !
      </span>
      <AuthHeading ref={headingRef} title={heading.title} subtitle={heading.subtitle} />
      <AuthFormError error={error} />
      {resent === "sent" ? (
        <Callout tone="success" title="Link sent">
          Check your inbox - and your spam or promotions folder. The new link replaces any older ones.
        </Callout>
      ) : resent === "no_email" ? (
        <Callout tone="info" title="No email on your account yet">
          <Link href="/account" className="font-semibold underline">Add one in your account</Link>, and we’ll send a link to confirm it.
        </Callout>
      ) : null}
      {signedIn ? (
        resent === "sent" ? (
          <Button intent="ghost" size="mobile" block loading={sending} onClick={resend} className="lg:h-11">
            Send it again
          </Button>
        ) : resent === "no_email" ? null : (
          <Button size="mobile" block loading={sending} onClick={resend} className="lg:h-11">
            Send a new link
          </Button>
        )
      ) : (
        <>
          <Link href={signInForLink} className={primary}>
            Sign in to get a new link
          </Link>
          <Link href="/browse" className={ghost}>
            Browse group buys
          </Link>
        </>
      )}
    </div>
  );
}
