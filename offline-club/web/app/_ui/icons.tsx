import type { SVGProps } from "react";

/* OC39: line icons in place of emoji. They take the text colour and size (1em) of where they sit. */

function base(props: SVGProps<SVGSVGElement>) {
  return {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
    ...props,
    className: `inline-block h-[1em] w-[1em] shrink-0 align-[-0.125em] ${props.className ?? ""}`,
  };
}

export function PhoneIcon(props: SVGProps<SVGSVGElement>) {
  return <svg {...base(props)}><rect x="7" y="2" width="10" height="20" rx="2.5" /><path d="M11 18h2" /></svg>;
}

export function DiceIcon(props: SVGProps<SVGSVGElement>) {
  return <svg {...base(props)}><rect x="3" y="3" width="18" height="18" rx="4" /><circle cx="8.5" cy="8.5" r="1" fill="currentColor" /><circle cx="15.5" cy="15.5" r="1" fill="currentColor" /><circle cx="15.5" cy="8.5" r="1" fill="currentColor" /><circle cx="8.5" cy="15.5" r="1" fill="currentColor" /></svg>;
}

export function PeopleIcon(props: SVGProps<SVGSVGElement>) {
  return <svg {...base(props)}><circle cx="9" cy="8" r="3" /><circle cx="17" cy="9" r="2.5" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M15 14.5c3 0 6 2 6 5.5" /></svg>;
}

export function ClockIcon(props: SVGProps<SVGSVGElement>) {
  return <svg {...base(props)}><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2.5M10 2h4" /></svg>;
}

export function GamepadIcon(props: SVGProps<SVGSVGElement>) {
  return <svg {...base(props)}><rect x="2" y="7" width="20" height="11" rx="5" /><path d="M7 10.5v4M5 12.5h4" /><circle cx="16" cy="11.5" r="1" fill="currentColor" /><circle cx="18" cy="13.5" r="1" fill="currentColor" /></svg>;
}

export function PhonePairIcon(props: SVGProps<SVGSVGElement>) {
  return <svg {...base(props)}><rect x="9" y="2" width="10" height="20" rx="2.5" /><path d="M2 12h7m-3-3 3 3-3 3" /></svg>;
}

export function UnlockIcon(props: SVGProps<SVGSVGElement>) {
  return <svg {...base(props)}><rect x="4" y="11" width="16" height="10" rx="2.5" /><path d="M8 11V7a4 4 0 0 1 7.5-2" /></svg>;
}

export function HashIcon(props: SVGProps<SVGSVGElement>) {
  return <svg {...base(props)}><path d="M5 9h15M4 15h15M10 3 8 21M16 3l-2 18" /></svg>;
}

export function LockIcon(props: SVGProps<SVGSVGElement>) {
  return <svg {...base(props)}><rect x="4" y="11" width="16" height="10" rx="2.5" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>;
}

export function PhoneOffIcon(props: SVGProps<SVGSVGElement>) {
  return <svg {...base(props)}><rect x="7" y="2" width="10" height="20" rx="2.5" /><path d="M3 3l18 18" /></svg>;
}

export function ShieldIcon(props: SVGProps<SVGSVGElement>) {
  return <svg {...base(props)}><path d="M12 3 4 6v6c0 4.5 3.4 8.2 8 9 4.6-.8 8-4.5 8-9V6z" /></svg>;
}

export function MoonIcon(props: SVGProps<SVGSVGElement>) {
  return <svg {...base(props)}><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z" /></svg>;
}

export function SparkleIcon(props: SVGProps<SVGSVGElement>) {
  return <svg {...base(props)}><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18" /></svg>;
}

export function CloseIcon(props: SVGProps<SVGSVGElement>) {
  return <svg {...base(props)}><path d="M6 6l12 12M18 6 6 18" /></svg>;
}
