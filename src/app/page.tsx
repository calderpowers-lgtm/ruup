import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { PreviewControls } from "@/components/PreviewControls";
import { Wordmark } from "@/components/Wordmark";

export default function WelcomePage() {
  return (
    <main className="phone-shell relative flex min-h-dvh flex-col justify-between overflow-hidden px-6 py-12">
      <div className="pointer-events-none absolute top-16 left-8 h-40 w-40 rounded-full bg-[var(--green)] opacity-[0.12] blur-3xl" />
      <div className="fade-up relative">
        <div className="mt-6">
          <BrandMark size={88} />
        </div>
        <div className="mt-10">
          <Wordmark size="lg" />
        </div>
        <h1 className="display mt-8 text-[2.75rem] leading-[0.95]">Your night isn’t over.</h1>
        <p className="mt-5 max-w-xs text-[17px] leading-7 text-white/78">A dating app for right now, tonight.</p>
      </div>
      <div className="fade-up relative space-y-3 pb-2">
        <Link href="/signup" className="btn btn-green w-full">
          Get started
        </Link>
        <Link href="/demo" className="btn btn-ghost w-full">
          Try Demo Mode
        </Link>
        <Link href="/login" className="block pt-2 text-center text-sm text-white/55">
          Sign in
        </Link>
      </div>
      <PreviewControls />
    </main>
  );
}
