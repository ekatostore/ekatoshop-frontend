"use client";

import { useState } from "react";
import { toast } from "sonner";

import {
  Button,
  Checkbox,
  Field,
  Input,
  OtpInput,
  PasswordInput,
  PhoneInput,
  ResendButton,
} from "@/components/ui";
import { toE164 } from "@/lib/format/phone";

/**
 * Every stateful primitive in every state the auth screens need. If a control
 * misbehaves it shows up here before it reaches a real form.
 */
export function KitInteractive() {
  const [phone, setPhone] = useState("24 551 7788");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [wrongCode, setWrongCode] = useState("418206");
  const [resendAt, setResendAt] = useState(38);

  const e164 = toE164(phone);

  return (
    <div className="grid gap-8 md:grid-cols-2">
      <section className="flex flex-col gap-3">
        <h3 className="font-semibold text-title">Phone</h3>
        <Field
          label="Mobile Money number"
          hint={e164 ? `Sends as ${e164}` : "Not a valid Ghana number yet"}
        >
          {(field) => (
            <PhoneInput {...field} value={phone} onValueChange={setPhone} invalid={!e164} />
          )}
        </Field>
      </section>

      <section className="flex flex-col gap-3">
        <h3 className="font-semibold text-title">Password</h3>
        <Field label="Create password">
          {(field) => (
            <PasswordInput
              {...field}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              showStrength
              showRules
              autoComplete="new-password"
            />
          )}
        </Field>
      </section>

      <section className="flex flex-col gap-3">
        <h3 className="font-semibold text-title">Code - entry</h3>
        <OtpInput value={code} onValueChange={setCode} onComplete={() => toast("Code complete")} />
        <ResendButton availableIn={resendAt} onResend={() => setResendAt(38)} />
      </section>

      <section className="flex flex-col gap-3">
        <h3 className="font-semibold text-title">Code - wrong</h3>
        <OtpInput value={wrongCode} onValueChange={setWrongCode} invalid />
        <p className="text-body text-danger">
          Wrong or expired code. You have 2 attempts left before we lock verification for 15
          minutes.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h3 className="font-semibold text-title">Checkbox &amp; text input</h3>
        <Field label="Full name" error="This field is required.">
          {(field) => <Input {...field} invalid placeholder="Ama Kyei" />}
        </Field>
        <Checkbox defaultChecked>I accept the group-buy terms and the refund policy</Checkbox>
        <Checkbox>Send me WhatsApp alerts about new group buys</Checkbox>
      </section>

      <section className="flex flex-col gap-3">
        <h3 className="font-semibold text-title">Buttons</h3>
        <Button block onClick={() => toast.success("Primary tapped")}>
          Create account
        </Button>
        <Button intent="ghost" block>
          Send me a code instead
        </Button>
        <Button intent="danger" block>
          Cancel pre-order
        </Button>
        <Button loading block>
          Signing in
        </Button>
        <Button disabled block>
          Disabled
        </Button>
      </section>
    </div>
  );
}
