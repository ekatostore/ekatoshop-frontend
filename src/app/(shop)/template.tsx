import type { ReactNode } from "react";

/** Re-mounts per navigation: a quick fade so page changes feel continuous, not jumpy. */
export default function ShopTemplate({ children }: { children: ReactNode }) {
  return <div className="eka-fade">{children}</div>;
}
