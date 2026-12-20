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
          <Wordmark size="lg" showTagline />
        </div>
        <p className="mt-4 text-lg text-[var(--text)]">Meet tonight.</p>
        <p className="muted mt-4 max-w-xs text-base leading-7">
          Set your profile. Set your standards. Join the dance floor.
        </p>
        <p className="badge mt-4 bg-white/6 text-[var(--muted)]">Browser-only preview · fictional profiles</p>
      </div>
      <div className="fade-up space-y-3">
        <Link href="/signup" className="btn btn-green w-full">
          Create account
        </Link>
        <Link href="/login" className="btn btn-ghost w-full">
          Sign in
        </Link>
        <Link href="/demo" className="btn btn-ghost w-full">
          Open Demo Mode
        </Link>
        <p className="muted px-8 pt-2 text-center text-xs leading-5">
          Adults only. 18+ eligibility is separate from selfie verification.
        </p>
      </div>
      <PreviewControls />
    </main>
  );
}
