export type NotifyResult = {
  enabled: boolean;
  message: string;
};

function isIosSafari() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const standalone = "standalone" in navigator && Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
  return ios && !standalone;
}

export async function enableNotifications(): Promise<NotifyResult> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return {
      enabled: false,
      message: "Add RUUP to your Home Screen for instant pings",
    };
  }
  try {
    const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
    if (permission === "granted") {
      return { enabled: true, message: "Notifications are on." };
    }
    return {
      enabled: false,
      message: isIosSafari()
        ? "Add RUUP to your Home Screen for instant pings"
        : "Notifications are blocked in this browser.",
    };
  } catch {
    return {
      enabled: false,
      message: "Add RUUP to your Home Screen for instant pings",
    };
  }
}

export function scheduleTenPmPing() {
  if (typeof window === "undefined" || !("Notification" in window) || Notification.permission !== "granted") return;
  const now = new Date();
  const target = new Date(now);
  target.setHours(22, 0, 0, 0);
  if (target.getTime() <= now.getTime()) target.setDate(target.getDate() + 1);
  const delay = Math.min(target.getTime() - now.getTime(), 2_147_000_000);
  window.setTimeout(() => {
    try {
      new Notification("RUUP", { body: "Doors are open. Your night isn’t over." });
    } catch {
      // Preview browsers can deny Notification construction even after permission.
    }
  }, delay);
}
