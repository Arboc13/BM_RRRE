import type { CSSProperties, ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";

/* Building blocks in the OC39 theme (OutThere brand), shared by every real page. Motion lives in motion.css. */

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
      className={`oc-reveal rounded-3xl border border-stone-200 bg-white p-5 ${lift ? "oc-lift" : ""} ${className}`}
    >
      {children}
    </section>
  );
}

export function CardTitle({ id, children, aside }: { id?: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-3">
      <h2 id={id} className="text-xs font-bold uppercase tracking-wider text-stone-500">
        {children}
      </h2>
      {aside}
    </div>
  );
}

/** The OutThere logo: the hamster peeking over the wordmark. The word is live text, so it takes the colour of its background. */
export function Logo({ href = "/", size = "md" }: { href?: string; size?: "md" | "lg" }) {
  const lg = size === "lg";
  return (
    <Link href={href} aria-label="OutThere" className="flex shrink-0 flex-col items-center leading-none">
      <Image src="/brand/hamster-peek.png" alt="" width={485} height={297} priority className={lg ? "relative z-10 -mb-2.5 h-10 w-auto" : "relative z-10 -mb-2 h-7 w-auto"} />
      <span className={`font-[family-name:var(--font-display)] font-bold tracking-tight ${lg ? "text-4xl" : "text-2xl"}`}>OutThere</span>
    </Link>
  );
}

/** Kept so existing pages still compile; the OC39 theme has a plain white ground. */
export function Backdrop() {
  return null;
}

const CONFETTI_COLORS = ["#fda245", "#bfe8d2", "#fde68a", "#ffb8a3", "#1e3d30", "#7a3e12"];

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
      <h1 className="mt-1 text-4xl font-bold sm:text-5xl">{title}</h1>
      {children && <p className="mt-2 text-stone-600">{children}</p>}
    </div>
  );
}
