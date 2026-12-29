"use client";

import { useState } from "react";
import Link from "next/link";
import { errorText } from "@/lib/client-api";
import { AppLogo } from "@/components/brand/app-logo";
import { toast } from "sonner";
import { SendButton } from "@/components/ui/action-buttons";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthPageChrome } from "@/components/auth/auth-page-chrome";
import { PublicFooter } from "@/components/marketing/public-shell";
import { useTranslations } from "@/lib/i18n/locale-provider";

export default function ForgotPasswordPage() {
  const t = useTranslations();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);

  async function submit() {
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? t("common.error"));
    } catch (error) {
      toast.error(errorText(error, t("common.error")));
      throw error;
    }
  }

  return (
    <AuthPageChrome>
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10">
        <Card>
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 flex justify-center">
              <AppLogo size="lg" showWordmark={false} />
            </div>
            <CardTitle className="text-[26px] tracking-[-0.03em]">{t("auth.forgotTitle")}</CardTitle>
            <CardDescription>{t("auth.forgotSubtitle")}</CardDescription>
          </CardHeader>
          <CardContent>
            {sent ? (
              <p className="text-sm text-muted-foreground">{t("auth.forgotSent")}</p>
            ) : (
              <form onSubmit={(e) => e.preventDefault()} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email">{t("auth.email")}</Label>
                  <Input
                    id="email"
                    type="email"
                    required
                    autoFocus
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t("auth.emailPlaceholder")}
                  />
                </div>
                <SendButton
                  type="submit"
                  width={400}
                  label={t("auth.forgotSend")}
                  onSend={submit}
                  onSuccess={() => window.setTimeout(() => setSent(true), 1200)}
                />
              </form>
            )}
            <p className="mt-4 text-center text-xs">
              <Link href="/login" className="text-muted-foreground underline">
                {t("auth.forgotBack")}
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
      <PublicFooter />
    </AuthPageChrome>
  );
}
