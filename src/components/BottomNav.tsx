"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/app", label: "Home" },
  { href: "/app/nearby", label: "Floor" },
  { href: "/app/messages", label: "Inbox" },
  { href: "/app/settings", label: "You" },
];

export function BottomNav({ unread = 0 }: { unread?: number }) {
  const pathname = usePathname();
  return (
    <nav className="fixed bottom-0 left-1/2 z-40 w-full max-w-[430px] -translate-x-1/2 border-t border-[var(--line)] bg-[#101110]/94 px-3 py-3 backdrop-blur">
      <div className="grid grid-cols-4 gap-1">
        {items.map((item) => {
          const path = pathname.endsWith("/") && pathname !== "/" ? pathname.slice(0, -1) : pathname;
          const active = path === item.href || (item.href !== "/app" && path.startsWith(item.href));
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`rounded-2xl px-2 py-2 text-center text-xs font-bold ${
                active ? "bg-white/8 text-[var(--green)]" : "text-[var(--muted)]"
              }`}
            >
              {item.label}
              {item.href === "/app/messages" && unread > 0 ? (
                <span className="ml-1 text-[var(--green)]">{unread}</span>
              ) : null}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
