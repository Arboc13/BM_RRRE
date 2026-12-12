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

export function CalendarIcon(props: SVGProps<SVGSVGElement>) {
  return <svg {...base(props)}><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>;
}

export function PinIcon(props: SVGProps<SVGSVGElement>) {
  return <svg {...base(props)}><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></svg>;
}

export function CompassIcon(props: SVGProps<SVGSVGElement>) {
  return <svg {...base(props)}><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2 5-5 2 2-5z" /></svg>;
}

export function LandmarkIcon(props: SVGProps<SVGSVGElement>) {
  return <svg {...base(props)}><path d="m3 10 9-6 9 6M5 10v8M10 10v8M14 10v8M19 10v8M3 21h18" /></svg>;
}

export function MegaphoneIcon(props: SVGProps<SVGSVGElement>) {
  return <svg {...base(props)}><path d="M3 11v2a1 1 0 0 0 1 1h3l6 4V6l-6 4H4a1 1 0 0 0-1 1zM17 9a4 4 0 0 1 0 6" /></svg>;
}

export function SproutIcon(props: SVGProps<SVGSVGElement>) {
  return <svg {...base(props)}><path d="M12 21v-9M12 12c0-4-3-6-7-6 0 4 3 6 7 6zM12 10c0-3 2.5-5 6-5 0 3-2.5 5-6 5z" /></svg>;
}

export function ChatIcon(props: SVGProps<SVGSVGElement>) {
  return <svg {...base(props)}><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" /></svg>;
}

export function TvIcon(props: SVGProps<SVGSVGElement>) {
  return <svg {...base(props)}><rect x="3" y="7" width="18" height="13" rx="2" /><path d="m8 3 4 4 4-4" /></svg>;
}

export function HeadphonesIcon(props: SVGProps<SVGSVGElement>) {
  return <svg {...base(props)}><path d="M4 17v-4a8 8 0 0 1 16 0v4" /><rect x="3" y="15" width="4" height="6" rx="1.5" /><rect x="17" y="15" width="4" height="6" rx="1.5" /></svg>;
}

export function FilmIcon(props: SVGProps<SVGSVGElement>) {
  return <svg {...base(props)}><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4" /></svg>;
}

export function MusicIcon(props: SVGProps<SVGSVGElement>) {
  return <svg {...base(props)}><path d="M9 18V5l11-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="17" cy="16" r="3" /></svg>;
}

export function RepeatIcon(props: SVGProps<SVGSVGElement>) {
  return <svg {...base(props)}><path d="m17 2 3 3-3 3M4 11V9a4 4 0 0 1 4-4h12M7 22l-3-3 3-3M20 13v2a4 4 0 0 1-4 4H4" /></svg>;
}

export function MedalIcon(props: SVGProps<SVGSVGElement>) {
  return <svg {...base(props)}><circle cx="12" cy="15" r="5" /><path d="M8.5 10.5 6 3h4l2 4 2-4h4l-2.5 7.5" /></svg>;
}

export function TrophyIcon(props: SVGProps<SVGSVGElement>) {
  return <svg {...base(props)}><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4" /></svg>;
}

export function PencilIcon(props: SVGProps<SVGSVGElement>) {
  return <svg {...base(props)}><path d="M4 20h4L19 9l-4-4L4 16z" /></svg>;
}
