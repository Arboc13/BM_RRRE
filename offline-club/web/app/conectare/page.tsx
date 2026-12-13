import type { Metadata } from "next";
import { PageShell } from "../_ui/PageShell";
import { GetAppPanel } from "./GetAppPanel";

export const metadata: Metadata = { title: "Get the app · OutThere" };

export default function GetAppPage() {
  return (
    <PageShell active="/conectare">
      <GetAppPanel />
    </PageShell>
  );
}
