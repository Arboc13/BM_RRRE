import type { Metadata } from "next";
import { PageShell } from "../_ui/PageShell";
import { ShopView } from "./ShopView";

export const metadata: Metadata = { title: "Magazinul hamsterului · Offline Club" };

export default function ShopPage() {
  return (
    <PageShell active="/magazin">
      <ShopView />
    </PageShell>
  );
}
