import type { Metadata } from "next";
import { AuthPage, type SearchParams } from "../AuthPage";

export const metadata: Metadata = { title: "Intră în cont · Offline Club" };

export default function LoginPage({ searchParams }: { searchParams: SearchParams }) {
  return <AuthPage mode="login" searchParams={searchParams} />;
}
