import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Card } from "@/components/ui/primitives";
import { ResetPasswordForm } from "@/components/auth/auth-forms";

export const metadata: Metadata = {
  title: "Reset Password",
};

export default async function ResetPasswordPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <Card className="p-8 text-center">
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
          Reset link expired or invalid
        </h2>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          Please request a new password reset link to continue.
        </p>
        <Link
          href="/forgot-password"
          className="mt-6 inline-flex h-10 items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary-hover"
        >
          Request new link
        </Link>
      </Card>
    );
  }

  return <ResetPasswordForm />;
}
