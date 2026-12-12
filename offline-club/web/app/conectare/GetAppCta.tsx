"use client";

import Link from "next/link";
import { getAppBridge } from "@/lib/app/bridge";
import { appStep } from "./status";
import { useAppStatus } from "./useAppStatus";

/**
 * "Get the app" call to action. In a browser it links to /conectare; inside the app it asks for usage
 * access when that's missing, points to the phone status while pairing, and disappears once all is set.
 */
export function GetAppCta({ className }: { className: string }) {
  const status = useAppStatus();
  if (status.kind !== "app") {
    return (
      <Link href="/conectare" className={className}>
        Get the app
      </Link>
    );
  }
  const step = appStep(status.paired, status.usageAccess);
  if (step === "ready") return null;
  if (step === "connecting") {
    return (
      <Link href="/conectare" className={className}>
        Vezi starea telefonului
      </Link>
    );
  }
  return (
    <button type="button" onClick={() => getAppBridge()?.openUsageAccess()} className={className}>
      Permite accesul la timpul de ecran
    </button>
  );
}
