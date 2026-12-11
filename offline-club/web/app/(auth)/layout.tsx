import Link from "next/link";
import type { ReactNode } from "react";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="flex flex-1 flex-col items-center px-6 py-10">
      <Link href="/" className="mb-10 text-lg font-bold tracking-tight text-green-700">
        Offline Club
      </Link>
      <div className="w-full max-w-sm">{children}</div>
    </main>
  );
}
