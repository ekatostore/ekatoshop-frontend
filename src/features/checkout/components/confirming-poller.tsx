"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Re-checks every 2.5s for ~45s while the payment webhook lands, then stops. */
export function ConfirmingPoller() {
  const router = useRouter();
  useEffect(() => {
    let n = 0;
    const id = window.setInterval(() => {
      n += 1;
      if (n > 18) window.clearInterval(id);
      else router.refresh();
    }, 2500);
    return () => window.clearInterval(id);
  }, [router]);
  return null;
}
