import type { SVGProps } from "react";

/**
 * Navigation icons: an outline at rest, solid where you are.
 *
 * `filled` is the active state, so one component carries both and the shape
 * does not shift between them.
 */
export type NavIconProps = SVGProps<SVGSVGElement> & { filled?: boolean };

function Base({ filled, children, ...props }: NavIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  );
}

export const NavHome = (p: NavIconProps) => (
  <Base {...p}>
    <path d="M3.5 10.2 12 3.2l8.5 7v9.3a1.3 1.3 0 0 1-1.3 1.3H4.8a1.3 1.3 0 0 1-1.3-1.3z" />
    <path d="M9.4 20.5v-5.2a2.6 2.6 0 0 1 5.2 0v5.2" fill={p.filled ? "var(--color-bg)" : "none"} stroke={p.filled ? "none" : "currentColor"} />
  </Base>
);
export const NavSearch = ({ filled, ...p }: NavIconProps) => (
  <Base {...p} strokeWidth={filled ? 3 : 2}>
    <circle cx="10.5" cy="10.5" r="7.2" />
    <path d="m16 16 5 5" />
  </Base>
);
export const NavBell = (p: NavIconProps) => (
  <Base {...p}>
    <path d="M5.3 9.6a6.7 6.7 0 0 1 13.4 0c0 4 1.1 5.7 1.8 7.2h-17c.7-1.5 1.8-3.2 1.8-7.2z" />
    <path d="M9 19.6a3.2 3.2 0 0 0 6 0" fill="none" />
  </Base>
);
export const NavFollow = (p: NavIconProps) => (
  <Base {...p}>
    <circle cx="9" cy="7.6" r="3.9" />
    <path d="M2.2 20.2c.2-4 2.9-6.2 6.8-6.2s6.6 2.2 6.8 6.2z" />
    <path d="M19.3 8.3v6M16.3 11.3h6" />
  </Base>
);
export const NavChat = (p: NavIconProps) => (
  <Base {...p}>
    <path d="M12 3.4c-5 0-9 3.7-9 8.3 0 2.1.8 4 2.2 5.4l-.7 3.7 4-1.4c1.1.4 2.3.6 3.5.6 5 0 9-3.7 9-8.3s-4-8.3-9-8.3z" />
  </Base>
);
export const NavBookmark = (p: NavIconProps) => (
  <Base {...p}>
    <path d="M6 3.3h12a.8.8 0 0 1 .8.8v16.7L12 16l-6.8 4.8V4.1a.8.8 0 0 1 .8-.8z" />
  </Base>
);
export const NavArticle = (p: NavIconProps) => (
  <Base {...p}>
    <rect x="4" y="3.2" width="16" height="17.6" rx="2.2" />
    <path d="M8 8h8M8 12h8M8 16h4.5" stroke={p.filled ? "var(--color-bg)" : "currentColor"} />
  </Base>
);
export const NavPeople = (p: NavIconProps) => (
  <Base {...p}>
    <circle cx="8.5" cy="8" r="3.5" />
    <path d="M2 19.8c.2-3.7 2.7-5.7 6.5-5.7s6.3 2 6.5 5.7z" />
    <path d="M15.5 4.8a3.5 3.5 0 0 1 0 6.4M17.8 14.6c2.5.6 4 2.4 4.2 5.2h-3" fill="none" />
  </Base>
);
export const NavProfile = (p: NavIconProps) => (
  <Base {...p}>
    <circle cx="12" cy="7.3" r="4" />
    <path d="M4 20.6c.2-4.5 3.2-7 8-7s7.8 2.5 8 7z" />
  </Base>
);
export const NavMore = ({ filled, ...p }: NavIconProps) => (
  <Base {...p} strokeWidth={filled ? 2.5 : 1.9}>
    <circle cx="12" cy="12" r="9" />
    <path d="M8 12h.01M12 12h.01M16 12h.01" strokeWidth="2.6" />
  </Base>
);
export const LinkIcon = (p: NavIconProps) => (
  <Base {...p}>
    <path d="m10 14 4-4M11.5 7.5l1.8-1.8a3.7 3.7 0 0 1 5.2 5.2l-1.8 1.8M12.5 16.5l-1.8 1.8a3.7 3.7 0 0 1-5.2-5.2l1.8-1.8" />
  </Base>
);
export const CalendarIcon = (p: NavIconProps) => (
  <Base {...p}>
    <rect x="3.5" y="4.8" width="17" height="15.7" rx="2" />
    <path d="M8 2.8v4M16 2.8v4M7.5 11h1M11.5 11h1M15.5 11h1M7.5 15.5h1M11.5 15.5h1" />
  </Base>
);
export const PinIcon = (p: NavIconProps) => (
  <Base {...p}>
    <path d="M12 21.5s7-6.2 7-11.7a7 7 0 0 0-14 0c0 5.5 7 11.7 7 11.7z" />
    <circle cx="12" cy="9.8" r="2.4" />
  </Base>
);
export const CakeIcon = (p: NavIconProps) => (
  <Base {...p}>
    <path d="M4 20.5V13a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v7.5zM4 15.5c2.7 2 5.3-1.5 8 0s5.3 2 8 0M12 11V7M12 3.5v.5" />
  </Base>
);
export const ActReply = (p: NavIconProps) => (
  <Base {...p}>
    <path d="M10.2 4h3.6a7.2 7.2 0 0 1 1.4 14.3L10.5 21v-2.6h-.3a7.2 7.2 0 0 1 0-14.4z" />
  </Base>
);
export const ActRepost = ({ filled, ...p }: NavIconProps) => (
  <Base {...p} strokeWidth={filled ? 2.4 : 1.9}>
    <path d="M2.5 8 6 4.5 9.5 8M6 5v10.5a2.5 2.5 0 0 0 2.5 2.5H13M21.5 16 18 19.5 14.5 16M18 19V8.5A2.5 2.5 0 0 0 15.5 6H11" />
  </Base>
);
export const ActLike = (p: NavIconProps) => (
  <Base {...p}>
    <path d="M12 20.5C6.5 16.8 3 13.3 3 9.2A4.9 4.9 0 0 1 7.9 4.2c1.7 0 3.2.9 4.1 2.3.9-1.4 2.4-2.3 4.1-2.3A4.9 4.9 0 0 1 21 9.2c0 4.1-3.5 7.6-9 11.3z" />
  </Base>
);
export const ActShare = (p: NavIconProps) => (
  <Base {...p}>
    <path d="M12 15.5V3.5M7.5 8 12 3.5 16.5 8M4 14.5v4A2 2 0 0 0 6 20.5h12a2 2 0 0 0 2-2v-4" />
  </Base>
);
