"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { errorText } from "@/lib/client-api";
import { AppLogo } from "@/components/brand/app-logo";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { AuthPageChrome } from "@/components/auth/auth-page-chrome";
import { PublicFooter } from "@/components/marketing/public-shell";
import { StatusMark } from "@/components/ui/status-mark";
import { useTranslations } from "@/lib/i18n/locale-provider";

function ResetPasswordForm() {
  const t = useTranslations();
  const token = useSearchParams().get("token") ?? "";
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? t("auth.resetInvalid"));
      setDone(true);
      toast.success(t("auth.resetDone"));
    } catch (error) {
      toast.error(errorText(error, t("auth.resetInvalid")));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card>
      <CardHeader className="text-center">
        <div className="mx-auto mb-4 flex justify-center">
              <AppLogo size="lg" showWordmark={false} />
            </div>
        <CardTitle className="text-[26px] tracking-[-0.03em]">{t("auth.resetTitle")}</CardTitle>
        <CardDescription>{t("auth.resetSubtitle")}</CardDescription>
      </CardHeader>
      <CardContent>
        {!token ? (
          <p className="text-sm text-muted-foreground">{t("auth.resetInvalid")}</p>
        ) : done ? (
          <p className="text-sm text-muted-foreground">{t("auth.resetDone")}</p>
        ) : (
          <form onSubmit={(e) => void submit(e)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="password">{t("auth.password")}</Label>
              <PasswordInput
                id="password"
                autoComplete="new-password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? <StatusMark status="running" size={16} /> : null}
              {t("auth.resetSave")}
            </Button>
          </form>
        )}
        <p className="mt-4 text-center text-xs">
          <Link href="/login" className="text-muted-foreground underline">
            {t("auth.forgotBack")}
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthPageChrome>
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10">
        <Suspense
          fallback={
            <div className="flex justify-center">
              <StatusMark status="running" size={24} />
            </div>
          }
        >
          <ResetPasswordForm />
        </Suspense>
      </div>
      <PublicFooter />
    </AuthPageChrome>
  );
}
