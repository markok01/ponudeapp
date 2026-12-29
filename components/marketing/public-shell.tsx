"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AppLogo } from "@/components/brand/app-logo";
import { AuthLanguageSwitcher } from "@/components/auth/auth-language-switcher";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Button } from "@/components/ui/button";
import { useTranslations } from "@/lib/i18n/locale-provider";
import { SIGNUP_OPEN } from "@/lib/signup";

export function PublicFooter() {
  const t = useTranslations();
  const year = new Date().getFullYear();

  return (
    <footer>
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className="text-xs text-muted-foreground">
          © {year} {t("common.appName")}. {t("marketing.footerNote")}
        </p>
        <nav className="flex flex-wrap gap-x-4 gap-y-2 text-xs">
          <Link href="/pricing" className="text-muted-foreground hover:text-foreground">
            {t("marketing.navPricing")}
          </Link>
          <Link href="/legal/terms" className="text-muted-foreground hover:text-foreground">
            {t("legal.termsNav")}
          </Link>
          <Link href="/legal/privacy" className="text-muted-foreground hover:text-foreground">
            {t("legal.privacyNav")}
          </Link>
          <Link href="/legal/dpa" className="text-muted-foreground hover:text-foreground">
            {t("legal.dpaNav")}
          </Link>
        </nav>
      </div>
    </footer>
  );
}

export function PublicShell({ children }: { children: React.ReactNode }) {
  const t = useTranslations();
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me", { cache: "no-store", credentials: "include" })
      .then((r) => r.json())
      .then((d: { authenticated?: boolean }) => setSignedIn(Boolean(d.authenticated)))
      .catch(() => undefined);
  }, []);

  return (
    <div className="dashboard-bg flex min-h-[100dvh] flex-col">
      <header className="sticky top-3 z-20 mt-3 px-3">
        <div className="mx-auto flex w-full max-w-[1000px] items-center justify-between gap-3 rounded-[20px] border border-border bg-card p-[11px] shadow-[var(--shadow-card)]">
          <Link href="/" className="min-w-0">
            <AppLogo size="sm" appName={t("common.appName")} className="[&_p]:max-[480px]:hidden" />
          </Link>
          <nav className="flex items-center gap-2">
            <Link
              href="/pricing"
              className="hidden px-3 text-sm font-medium text-muted-foreground hover:text-foreground sm:inline"
            >
              {t("marketing.navPricing")}
            </Link>
            <AuthLanguageSwitcher />
            <div className="max-[359px]:hidden">
              <ThemeToggle />
            </div>
            {signedIn ? (
              <Button asChild>
                <Link href="/app">{t("common.open")}</Link>
              </Button>
            ) : (
              <>
                <Button
                  asChild
                  variant={SIGNUP_OPEN ? "ghost" : "default"}
                  className={SIGNUP_OPEN ? "hidden sm:inline-flex" : undefined}
                >
                  <Link href="/login">{t("auth.signIn")}</Link>
                </Button>
                {SIGNUP_OPEN ? (
                  <Button asChild>
                    <Link href="/register">{t("marketing.ctaRegister")}</Link>
                  </Button>
                ) : null}
              </>
            )}
          </nav>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <PublicFooter />
    </div>
  );
}
