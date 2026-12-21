"use client";

import { useEffect } from "react";
import { BASE_PATH } from "@/lib/base-path";

export function ServiceWorkerRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const swUrl = `${BASE_PATH}/sw.js`;
    navigator.serviceWorker.register(swUrl).catch(() => undefined);
  }, []);
  return null;
}
