/**
 * Joins class names, skipping falsy values.
 * Tiny stand-in for clsx so components can toggle Tailwind classes.
 */
export function cn(
  ...classes: Array<string | false | null | undefined>
): string {
  return classes.filter(Boolean).join(" ");
}
