import type { PublicConfig } from "@/features/auth/public-info";

import type { LegalFacts } from "./types";

const national = (e164: string) => {
  const d = e164.replace(/\D/g, "");
  const local = d.startsWith("233") ? `0${d.slice(3)}` : d;
  return local.replace(/^(\d{3})(\d{3})(\d{3,4})$/, "$1 $2 $3");
};

/** Live settings → the figures and contact line the legal documents quote. */
export function legalFacts(config: PublicConfig | null): LegalFacts {
  const s = config?.support;
  const ways = [
    s?.whatsapp ? `WhatsApp ${national(s.whatsapp)}` : null,
    s?.email ? `email ${s.email}` : null,
    s?.phone ? `phone ${national(s.phone)}` : null,
  ].filter(Boolean) as string[];
  const contact = ways.length
    ? `${ways.length > 1 ? `${ways.slice(0, -1).join(", ")} or ${ways[ways.length - 1]}` : ways[0]}, or Help and support in your account`
    : "Help and support in your account";
  return {
    cancelRefundDays: config?.cancelRefundDays ?? { min: 3, max: 5 },
    refundSlaDays: config?.refundSlaDays ?? 5,
    damageReportHours: config?.damageReportHours ?? 48,
    contact,
  };
}
