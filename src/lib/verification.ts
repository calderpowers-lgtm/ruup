import { isDevClockAllowed } from "./clock";
import type { VerificationStatus } from "./types";

export interface VerificationStartResult {
  status: VerificationStatus;
  provider: string;
  simulation: boolean;
  message: string;
}

export interface VerificationProvider {
  name: string;
  start(userId: string): Promise<VerificationStartResult>;
}

export function verificationProviderConfigured(): boolean {
  return Boolean(
    process.env.PERSONA_API_KEY ||
      process.env.VERIFF_API_KEY ||
      process.env.STRIPE_IDENTITY_SECRET ||
      process.env.AWS_REKOGNITION_ENABLED,
  );
}

export class DevVerificationProvider implements VerificationProvider {
  name = "development-simulation";

  async start(): Promise<VerificationStartResult> {
    return {
      status: "pending",
      provider: this.name,
      simulation: true,
      message:
        "Development-only verification simulation. This is not a live identity check and does not guarantee there are no fake profiles.",
    };
  }
}

export class UnconfiguredVerificationProvider implements VerificationProvider {
  name = "unconfigured";

  async start(): Promise<VerificationStartResult> {
    return {
      status: "failed",
      provider: this.name,
      simulation: false,
      message:
        "Live selfie verification needs a configured provider. Verification is separate from the 18+ eligibility gate.",
    };
  }
}

export function getVerificationProvider(): VerificationProvider {
  if (verificationProviderConfigured()) {
    return new UnconfiguredVerificationProvider();
  }
  if (isDevClockAllowed()) {
    return new DevVerificationProvider();
  }
  return new UnconfiguredVerificationProvider();
}

export function canSimulateVerification(nodeEnv = process.env.NODE_ENV): boolean {
  return isDevClockAllowed(nodeEnv) && !verificationProviderConfigured();
}
