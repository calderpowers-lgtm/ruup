"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import { BottomNav } from "@/components/BottomNav";
import { LeaveDanceFloor } from "@/components/LeaveDanceFloor";
import { PreviewControls } from "@/components/PreviewControls";
import { Wordmark } from "@/components/Wordmark";
import { api } from "@/lib/client";
import type { MeResponse } from "@/lib/types";

const MeContext = createContext<{ me: MeResponse | null; refresh: () => Promise<void> }>({
  me: null,
  refresh: async () => undefined,
});

export function useMe() {
  return useContext(MeContext);
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [me, setMe] = useState<MeResponse | null>(null);

  async function refresh() {
    try {
      const next = await api<MeResponse>("/api/me");
      if (!next.profileComplete) {
        router.push("/onboarding/");
        return;
      }
      setMe(next);
    } catch {
      router.push("/login/");
    }
  }

  useEffect(() => {
    const start = window.setTimeout(() => {
      void refresh();
    }, 0);
    const timer = setInterval(refresh, 20000);
    const beat = setInterval(() => {
      api("/api/heartbeat", { method: "POST" }).catch(() => undefined);
    }, 45000);
    return () => {
      window.clearTimeout(start);
      clearInterval(timer);
      clearInterval(beat);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <MeContext.Provider value={{ me, refresh }}>
      <div className="phone-shell pb-28">
        <header className="px-6 pt-5">
          <div className="flex items-center gap-2">
            <Wordmark size="sm" />
            {me?.id === "preview-guest" ? (
              <span className="badge bg-[var(--green)] text-[#101110]">DEMO</span>
            ) : null}
          </div>
          <p className="muted mt-2 text-xs">Browser-only preview · fictional profiles</p>
          {me?.onDanceFloor ? (
            <div className="mt-3">
              <LeaveDanceFloor compact onLeft={refresh} />
            </div>
          ) : null}
        </header>
        {children}
        <BottomNav unread={me?.unreadCount ?? 0} />
        <PreviewControls />
      </div>
    </MeContext.Provider>
  );
}
