"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ShieldCheck, LogOut } from "lucide-react";
import { signOut } from "@/actions/auth";
import { createClient } from "@/lib/supabase/client";
import { Button, Card, Input, Label } from "@/components/ui/primitives";

export function MfaVerifyForm({ nextPath }: { nextPath: string }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);

  const handleVerify = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleaned = code.replace(/\s+/g, "");
    if (!/^\d{6}$/.test(cleaned)) {
      toast.error("Enter the 6-digit code from your authenticator app.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { data: factorsData, error: listError } =
        await supabase.auth.mfa.listFactors();

      if (listError) {
        toast.error(listError.message);
        setLoading(false);
        return;
      }

      const verifiedTotp = factorsData.totp.find(
        (f) => f.status === "verified"
      );
      if (!verifiedTotp) {
        router.replace(nextPath);
        return;
      }

      const { data: challenge, error: challengeError } =
        await supabase.auth.mfa.challenge({ factorId: verifiedTotp.id });

      if (challengeError) {
        toast.error(challengeError.message);
        setLoading(false);
        return;
      }

      const { error: verifyError } = await supabase.auth.mfa.verify({
        factorId: verifiedTotp.id,
        challengeId: challenge.id,
        code: cleaned,
      });

      if (verifyError) {
        toast.error("Invalid authenticator code. Please try again.");
        setLoading(false);
        return;
      }

      toast.success("Two-factor verification passed.");
      router.replace(nextPath);
      router.refresh();
    } catch {
      toast.error("Verification failed. Please try again.");
      setLoading(false);
    }
  };

  return (
    <Card className="p-8">
      <div className="mb-6 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
          <ShieldCheck className="h-6 w-6" />
        </div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Two-factor verification
        </h2>
        <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
          Open your authenticator app (Google Authenticator, Authy, 1Password,
          etc.) and enter the 6-digit code.
        </p>
      </div>

      <form onSubmit={handleVerify} className="space-y-4">
        <div>
          <Label htmlFor="mfa-code">6-digit authenticator code</Label>
          <Input
            id="mfa-code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            required
            autoFocus
            value={code}
            onChange={(e) =>
              setCode(e.target.value.replace(/\D/g, "").slice(0, 6))
            }
            placeholder="000000"
            className="text-center text-xl font-semibold tracking-[0.4em]"
          />
        </div>

        <Button type="submit" loading={loading} className="w-full" size="lg">
          Verify &amp; continue
        </Button>
      </form>

      <form action={signOut} className="mt-5">
        <Button
          type="submit"
          variant="ghost"
          size="sm"
          className="w-full justify-center text-slate-500"
        >
          <LogOut className="h-4 w-4" />
          Sign out and use a different account
        </Button>
      </form>
    </Card>
  );
}
