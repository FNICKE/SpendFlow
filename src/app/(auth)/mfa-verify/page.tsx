import type { Metadata } from "next";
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
  const rawNext = params.next ?? "/dashboard";
  const safeNext =
    rawNext.startsWith("/") && !rawNext.startsWith("//")
      ? rawNext
      : "/dashboard";

  return <MfaVerifyForm nextPath={safeNext} />;
}
