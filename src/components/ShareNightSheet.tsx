"use client";

import { useMemo, useState } from "react";
import { enableNotifications } from "@/lib/notifications";

export function ShareNightSheet({
  firstName,
  neighborhood,
  onClose,
}: {
  firstName: string;
  neighborhood?: string;
  onClose: () => void;
}) {
  const place = neighborhood || "nearby";
  const defaultMessage = `Heading to meet ${firstName} from RUUP around ${place}. Check in on me in 45 min.`;
  const [spot, setSpot] = useState(place);
  const [when, setWhen] = useState("45 min");
  const [status, setStatus] = useState("");
  const [reminder, setReminder] = useState(false);

  const message = useMemo(
    () => `Heading to meet ${firstName} from RUUP around ${spot || place}. Check in on me in ${when || "45 min"}.`,
    [firstName, place, spot, when],
  );

  async function share() {
    try {
      if (navigator.share) {
        await navigator.share({ text: message });
        setStatus("Shared.");
      } else {
        await navigator.clipboard.writeText(message);
        setStatus("Copied.");
      }
    } catch {
      try {
        await navigator.clipboard.writeText(message);
        setStatus("Copied.");
      } catch {
        setStatus(message);
      }
    }
    if (reminder) {
      const result = await enableNotifications();
      setStatus(result.enabled ? "Reminder set for 45 min." : result.message);
      window.setTimeout(() => {
        if (result.enabled) {
          try {
            new Notification("RUUP", { body: "Check-in reminder: time to confirm you are good." });
          } catch {
            setStatus("Check in with your friend now.");
          }
        }
      }, 45 * 60 * 1000);
    }
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/70" onClick={onClose}>
      <div
        className="w-full max-w-[430px] rounded-t-[28px] bg-[#141614] px-5 pt-4 pb-6"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/20" />
        <p className="display text-2xl">Share my night</p>
        <p className="muted mt-2 text-sm leading-6">{defaultMessage}</p>
        <input className="field mt-4" value={spot} onChange={(event) => setSpot(event.target.value)} placeholder="Spot or neighborhood" />
        <input className="field mt-3" value={when} onChange={(event) => setWhen(event.target.value)} placeholder="Check-in time" />
        <p className="mt-3 text-sm leading-6">{message}</p>
        <label className="mt-3 flex items-center gap-3 text-sm">
          <input type="checkbox" checked={reminder} onChange={(event) => setReminder(event.target.checked)} />
          Remind me to check in
        </label>
        <button className="btn btn-green mt-4 w-full" type="button" onClick={() => share()}>
          Share
        </button>
        {status ? <p className="muted mt-2 text-sm">{status}</p> : null}
      </div>
    </div>
  );
}
