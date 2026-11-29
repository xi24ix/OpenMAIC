import type { SVGProps } from 'react';

/**
 * A WhatsApp-style glyph (a round speech bubble with a handset) drawn in the
 * same 24px stroke grid as the lucide icons around it, so it sits in a menu or
 * a footer without looking pasted in.
 */
export function WhatsAppIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M3.5 20.5 4.9 16.3A8.6 8.6 0 1 1 8 19.2Z" />
      <path d="M9.2 8.4c.2-.5.6-.6 1-.6l.6 1.5c0 .3-.4.7-.6 1 .5 1 1.3 1.8 2.3 2.4.3-.2.7-.6 1-.6l1.5.7c0 .4-.2.9-.6 1.1-.5.3-1.3.4-2.2 0a7 7 0 0 1-3.2-3.2c-.4-.9-.2-1.8.2-2.3Z" />
    </svg>
  );
}
