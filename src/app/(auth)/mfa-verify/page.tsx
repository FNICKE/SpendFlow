import type { Metadata } from "next";
import { isSafeInternalRedirect } from "@/lib/supabase/security";
import { MfaVerifyForm } from "@/components/auth/mfa-verify-form";

export const metadata: Metadata = {
  title: "Two-Factor Verification",
};

export default async function MfaVerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  const safeNext = isSafeInternalRedirect(params.next);

  return <MfaVerifyForm nextPath={safeNext} />;
}
