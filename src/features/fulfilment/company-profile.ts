import "server-only";

import { rawServerJson } from "@/lib/api/raw-server";

import { COMPANY } from "./company";

export interface CompanyProfile {
  name: string;
  address: string;
  tin: string;
  email: string;
  phone: string;
}

/** GET platform/company/ (any staff member): the company as POs print it; blanks if it can't be read. */
export async function getCompanyProfile(): Promise<CompanyProfile> {
  const c = await rawServerJson<Partial<CompanyProfile>>("staff", "/api/v1/platform/company/").catch(() => null);
  return {
    name: c?.name?.trim() || COMPANY.name,
    address: c?.address?.trim() || COMPANY.address,
    tin: c?.tin?.trim() || COMPANY.tin,
    email: c?.email?.trim() || COMPANY.email,
    phone: c?.phone?.trim() || "",
  };
}
