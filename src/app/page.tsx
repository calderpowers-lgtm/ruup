import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { PreviewControls } from "@/components/PreviewControls";
import { Wordmark } from "@/components/Wordmark";

export default function WelcomePage() {
  return (
    <main className="phone-shell flex min-h-dvh flex-col justify-between px-6 py-10">
      <div className="fade-up">
        <p className="badge bg-[rgba(57,232,121,0.12)] text-[var(--green)]">18+ · Night only</p>
        <div className="mt-8">
          <BrandMark size={88} />
        </div>
        <div className="mt-8">
          <Wordmark size="lg" />
        </div>
        <h1 className="display mt-6 text-5xl leading-none">Your night isn’t over.</h1>
        <p className="mt-4 max-w-xs text-lg leading-7 text-[var(--text)]">A dating app for right now, tonight.</p>
        <p className="badge mt-5 bg-white/6 text-[var(--muted)]">Browser-only preview · fictional profiles</p>
      </div>
      <div className="fade-up space-y-3">
        <Link href="/signup" className="btn btn-green w-full">
          Get started
        </Link>
        <Link href="/demo" className="btn btn-ghost w-full">
          Try Demo Mode
        </Link>
        <Link href="/login" className="muted block pt-1 text-center text-sm">
          Sign in
        </Link>
        <p className="muted px-8 pt-2 text-center text-xs leading-5">
          Adults only. 18+ eligibility is separate from selfie verification.
        </p>
      </div>
      <PreviewControls />
    </main>
  );
}
