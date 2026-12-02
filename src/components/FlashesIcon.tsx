import type { SVGProps } from "react";

export function FlashesIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <circle cx="12" cy="12" r="7" />
      <ellipse cx="12" cy="12" rx="11" ry="3.5" transform="rotate(-30 12 12)" />
      <path d="m13 6-5 7h4l-1 5 5-8h-4z" fill="currentColor" strokeWidth="0.7" />
    </svg>
  );
}