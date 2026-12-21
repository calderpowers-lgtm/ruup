"use client";

import { useEffect, useRef, useState } from "react";

export function VibeCheckModal({
  name,
  verified,
  onClose,
}: {
  name: string;
  verified?: boolean;
  onClose: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [seconds, setSeconds] = useState(15);
  const [cameraOn, setCameraOn] = useState(true);
  const [micOn, setMicOn] = useState(true);
  const [preview, setPreview] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setPreview(true);
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
        setPreview(false);
      } catch {
        setPreview(true);
      }
    }
    void start();
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  useEffect(() => {
    streamRef.current?.getVideoTracks().forEach((track) => {
      track.enabled = cameraOn;
    });
    streamRef.current?.getAudioTracks().forEach((track) => {
      track.enabled = micOn;
    });
  }, [cameraOn, micOn]);

  useEffect(() => {
    if (seconds <= 0) return;
    const timer = window.setTimeout(() => setSeconds((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [seconds]);

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/70 px-4 pb-6">
      <div className="card w-full max-w-[400px] p-4">
        <div className="flex items-center justify-between gap-3">
          <p className="font-bold">Vibe check</p>
          <p className="text-sm text-[var(--green)]">{seconds}s</p>
        </div>
        <div className="relative mt-3 overflow-hidden rounded-2xl bg-[#101110]">
          <video ref={videoRef} className="h-48 w-full object-cover" autoPlay muted playsInline />
          {preview ? (
            <div className="absolute inset-0 flex items-center justify-center bg-[#171917] px-4 text-center text-sm text-white/80">
              Preview mode. Camera stays in this browser demo.
            </div>
          ) : null}
        </div>
        <p className="mt-3 text-sm">
          {verified ? "Verified face match" : "Face match pending"} · {name}
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button className="btn btn-ghost min-h-11 text-sm" type="button" onClick={() => setCameraOn((value) => !value)}>
            {cameraOn ? "Camera on" : "Camera off"}
          </button>
          <button className="btn btn-ghost min-h-11 text-sm" type="button" onClick={() => setMicOn((value) => !value)}>
            {micOn ? "Mic on" : "Mic off"}
          </button>
        </div>
        <button className="btn btn-green mt-3 w-full" type="button" onClick={onClose}>
          End check
        </button>
      </div>
    </div>
  );
}
