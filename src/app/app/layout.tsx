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
  const [previewOpen, setPreviewOpen] = useState(false);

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
      <div className="phone-shell flex h-dvh flex-col overflow-hidden">
        <header className="flex h-12 shrink-0 items-center justify-between gap-3 px-4">
          <Wordmark size="sm" />
          <div className="flex items-center gap-3">
            <button
              className="rounded-full bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-white/55"
              type="button"
              onClick={() => setPreviewOpen(true)}
            >
              Demo
            </button>
            {me?.onDanceFloor ? <LeaveDanceFloor pill onLeft={refresh} /> : null}
          </div>
        </header>
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">{children}</div>
        <BottomNav unread={me?.unreadCount ?? 0} />
        <PreviewControls trigger={false} open={previewOpen} onOpenChange={setPreviewOpen} />
      </div>
    </MeContext.Provider>
  );
}
