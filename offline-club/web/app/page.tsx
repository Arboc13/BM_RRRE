import Link from "next/link";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-8 px-6 py-16 text-center">
      <div className="flex flex-col gap-3">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
          Offline Club
        </h1>
        <p className="text-lg text-foreground/70">
          Rețeaua socială care vrea să o închizi.
        </p>
      </div>
      <Link
        href="/onboarding"
        className="w-full max-w-xs rounded-full bg-green-700 px-6 py-3 text-base font-semibold text-white transition-colors hover:bg-green-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700"
      >
        Începe
      </Link>
    </main>
  );
}
