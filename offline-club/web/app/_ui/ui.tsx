import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";

/* Building blocks in the /demo3 look (OC31), shared by every real page. Motion lives in motion.css. */

export function Card({
  children,
  className = "",
  lift = false,
  style,
  labelledBy,
  id,
}: {
  children: ReactNode;
  className?: string;
  lift?: boolean;
  style?: CSSProperties;
  labelledBy?: string;
  id?: string;
}) {
  return (
    <section
      id={id}
      style={style}
      aria-labelledby={labelledBy}
      className={`rounded-2xl border border-white/70 bg-white/80 p-5 shadow-sm shadow-stone-900/5 backdrop-blur ${lift ? "oc-lift" : ""} ${className}`}
    >
      {children}
    </section>
  );
}

export function CardTitle({ id, children, aside }: { id?: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-3">
      <h2 id={id} className="text-sm font-semibold uppercase tracking-wide text-stone-500">
        {children}
      </h2>
      {aside}
    </div>
  );
}

/** Round green "O" mark plus the name. */
export function Logo({ href = "/", size = "md" }: { href?: string; size?: "md" | "lg" }) {
  const mark = size === "lg" ? "h-10 w-10 text-base" : "h-8 w-8 text-sm";
  return (
    <Link href={href} className="flex items-center gap-2">
      <span
        className={`oc-pulse flex items-center justify-center rounded-full bg-gradient-to-br from-green-600 to-emerald-700 font-bold text-white ${mark}`}
      >
        O
      </span>
      <span className={`font-bold tracking-tight ${size === "lg" ? "text-xl" : "text-lg"}`}>Offline Club</span>
    </Link>
  );
}

/** Soft moving colour blobs behind the page. */
export function Backdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden">
      <div className="oc-blob left-[-10%] top-[-10%] h-[28rem] w-[28rem] bg-emerald-300" />
      <div className="oc-blob right-[-8%] top-[20%] h-[24rem] w-[24rem] bg-amber-200" style={{ animationDelay: "-6s" }} />
      <div className="oc-blob bottom-[-15%] left-[30%] h-[26rem] w-[26rem] bg-sky-200" style={{ animationDelay: "-12s" }} />
    </div>
  );
}

const CONFETTI_COLORS = ["#15803d", "#f59e0b", "#ec4899", "#0ea5e9", "#8b5cf6", "#ef4444"];

/** A one-shot burst of confetti from the centre of its (relative) parent. */
export function Confetti({ pieces = 28 }: { pieces?: number }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-visible">
      {Array.from({ length: pieces }, (_, i) => {
        const angle = (i / pieces) * Math.PI * 2;
        const dist = 90 + ((i * 37) % 70);
        const style = {
          "--x": `${Math.cos(angle) * dist}px`,
          "--y": `${Math.sin(angle) * dist - 40}px`,
          "--r": `${(i * 67) % 360}deg`,
          backgroundColor: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
          animationDelay: `${(i % 5) * 30}ms`,
        } as CSSProperties;
        return <span key={i} className="oc-confetti" style={style} />;
      })}
    </div>
  );
}

/** Page title block used at the top of every signed-in page. */
export function PageTitle({ eyebrow, title, children }: { eyebrow?: string; title: string; children?: ReactNode }) {
  return (
    <div className="max-w-3xl">
      {eyebrow && <p className="text-sm font-semibold uppercase tracking-wide text-emerald-700">{eyebrow}</p>}
      <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
      {children && <p className="mt-2 text-stone-600">{children}</p>}
    </div>
  );
}
