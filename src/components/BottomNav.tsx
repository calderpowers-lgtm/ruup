"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconFlame, IconHome, IconMessage, IconUser } from "@/components/Icons";

const items = [
  { href: "/app", label: "Home", icon: IconHome },
  { href: "/app/nearby", label: "Floor", icon: IconFlame },
  { href: "/app/messages", label: "Inbox", icon: IconMessage },
  { href: "/app/settings", label: "You", icon: IconUser },
];

export function BottomNav({ unread = 0 }: { unread?: number }) {
  const pathname = usePathname();
  return (
    <nav className="z-40 w-full shrink-0 border-t border-white/[0.07] bg-[#0B0C0B]/85 px-2 pt-1.5 pb-2 backdrop-blur-xl">
      <div className="grid grid-cols-4">
        {items.map((item) => {
          const path = pathname.endsWith("/") && pathname !== "/" ? pathname.slice(0, -1) : pathname;
          const active =
            path === item.href ||
            (item.href === "/app/messages" && path.startsWith("/app/thread")) ||
            (item.href !== "/app" && item.href !== "/app/messages" && path.startsWith(item.href));
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`relative flex flex-col items-center gap-0.5 py-1 ${active ? "text-[var(--green)]" : "text-white/45"}`}
            >
              <span className="relative">
                <Icon size={20} />
                {item.href === "/app/messages" && unread > 0 ? (
                  <span className="absolute -top-0.5 -right-1 h-1.5 w-1.5 rounded-full bg-[var(--green)]" />
                ) : null}
              </span>
              <span className="text-[10px] font-medium tracking-[-0.01em]">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
