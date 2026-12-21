import type { ReactNode } from "react";

function Svg({ children, size = 20 }: { children: ReactNode; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export function IconHome({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <path d="M4 10.5 12 4l8 6.5" />
      <path d="M6.5 9.5V20h11V9.5" />
    </Svg>
  );
}

export function IconFlame({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <path d="M12 3.5c1.8 2.6 2.2 4.4 1.2 6.1 1.9-.4 3.6.8 4.3 2.7.9 2.5-.4 5.7-3.1 7.1-3.2 1.6-7.2.3-8.5-2.8-1.2-2.8.1-5.6 2.2-7.3.4 1.6 1.4 2.6 2.7 3 .2-2.6.6-5.3 1.2-8.8Z" />
    </Svg>
  );
}

export function IconMessage({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <path d="M5 18.5 4 21l3.2-1.4A8.5 8.5 0 1 0 5 18.5Z" />
    </Svg>
  );
}

export function IconUser({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <circle cx="12" cy="8" r="3.2" />
      <path d="M5.5 19.2c1.4-3 3.6-4.4 6.5-4.4s5.1 1.4 6.5 4.4" />
    </Svg>
  );
}

export function IconLeave({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <path d="M10 5H6.5A1.5 1.5 0 0 0 5 6.5v11A1.5 1.5 0 0 0 6.5 19H10" />
      <path d="M10 12h9" />
      <path d="m16 8.5 3.5 3.5L16 15.5" />
    </Svg>
  );
}

export function IconClose({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <path d="M7 7l10 10" />
      <path d="M17 7 7 17" />
    </Svg>
  );
}

export function IconChevronUp({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <path d="m6 14 6-6 6 6" />
    </Svg>
  );
}

export function IconChevronDown({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <path d="m6 10 6 6 6-6" />
    </Svg>
  );
}

export function IconChevronLeft({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <path d="m14.5 6-6 6 6 6" />
    </Svg>
  );
}

export function IconCheck({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <path d="m5.5 12.5 4 4 9-9" />
    </Svg>
  );
}

export function IconVideo({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <rect x="3.5" y="7" width="11.5" height="10" rx="2" />
      <path d="m15 10.5 5-2.5v8l-5-2.5" />
    </Svg>
  );
}

export function IconShield({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <path d="M12 3.5 19 6.2v5.3c0 4.2-2.8 7.2-7 8.5-4.2-1.3-7-4.3-7-8.5V6.2L12 3.5Z" />
    </Svg>
  );
}

export function IconBookmark({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <path d="M7 4.5h10v15l-5-3.2-5 3.2v-15Z" />
    </Svg>
  );
}

export function IconPin({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <path d="M12 21s6-5.2 6-10a6 6 0 1 0-12 0c0 4.8 6 10 6 10Z" />
      <circle cx="12" cy="11" r="1.8" />
    </Svg>
  );
}

export function IconArrowUp({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <path d="M12 19V6" />
      <path d="m6.5 11.5 5.5-5.5 5.5 5.5" />
    </Svg>
  );
}
