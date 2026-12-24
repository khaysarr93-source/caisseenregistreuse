import { NextResponse } from "next/server";
import { isAdminSdkConfigured } from "@/lib/firebase/server";
import { isLocalDevFallbackEnabled } from "@/lib/data/local-dev-store";

export async function GET() {
  const firebaseClientConfigured = Boolean(
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY &&
      process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID &&
      process.env.NEXT_PUBLIC_FIREBASE_APP_ID
  );

  const adminSdkConfigured = isAdminSdkConfigured();

  const emailProvider: "resend" | "smtp" | "preview" = process.env.RESEND_API_KEY
    ? "resend"
    : process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS
      ? "smtp"
      : "preview";

  return NextResponse.json({
    firebaseClientConfigured,
    adminSdkConfigured,
    emailProvider,
    localDevFallbackActive: isLocalDevFallbackEnabled(),
  });
}
