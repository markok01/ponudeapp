"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AppLogo } from "@/components/brand/app-logo";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { AuthPageChrome } from "@/components/auth/auth-page-chrome";
import { StatusMark } from "@/components/ui/status-mark";
import { authApiMessage } from "@/lib/auth-api-error";
import { useTranslations } from "@/lib/i18n/locale-provider";

export default function VerifyEmailClient() {
  const t = useTranslations();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const missingToken = !token;
  const [state, setState] = useState<"loading" | "ok" | "error">(
    missingToken ? "error" : "loading",
  );
  const [message, setMessage] = useState(
    missingToken ? t("auth.verifyMissingToken") : "",
  );

  useEffect(() => {
    if (!token) return;

    let cancelled = false;
    fetch(`/api/auth/verify-email?token=${encodeURIComponent(token)}`)
      .then(async (res) => {
        const data = (await res.json()) as { error?: string; code?: string };
        if (cancelled) return;
        if (!res.ok) {
          setState("error");
          setMessage(authApiMessage(t, data, "auth.verifyFailed"));
          return;
        }
        setState("ok");
      })
      .catch(() => {
        if (!cancelled) {
          setState("error");
          setMessage(t("auth.verifyFailed"));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [token, t]);

  return (
    <AuthPageChrome>
    <div className="flex flex-1 items-center justify-center px-4 py-8">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex justify-center">
            <AppLogo size="lg" showWordmark={false} />
          </div>
          <CardTitle className="text-[26px] tracking-[-0.03em]">{t("auth.verifyTitle")}</CardTitle>
          <CardDescription>
            {state === "loading"
              ? t("common.loading")
              : state === "ok"
                ? t("auth.verifySuccess")
                : t("auth.verifyFailed")}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-center">
          {state === "loading" ? (
            <div className="flex justify-center">
              <StatusMark status="running" size={24} className="text-muted-foreground" />
            </div>
          ) : null}
          {state === "error" && message ? (
            <p className="text-sm text-muted-foreground">{message}</p>
          ) : null}
          {state !== "loading" ? (
            <Button asChild className="w-full">
              <Link href="/login">{t("auth.backToLogin")}</Link>
            </Button>
          ) : null}
        </CardContent>
      </Card>
    </div>
    </AuthPageChrome>
  );
}
