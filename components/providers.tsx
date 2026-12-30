"use client";

import { IconMotion } from "@/components/icon-motion";
import { GlassEffect } from "@/components/glass/glass-effect";
import { PageBlind } from "@/components/page-blind";
import { SessionGuard } from "@/components/auth/session-guard";
import { OnboardingGuard } from "@/components/auth/onboarding-guard";
import { AppToaster } from "@/components/ui/app-toaster";
import { LocaleProvider } from "@/lib/i18n/locale-provider";
import { PwaInstallBanner } from "@/components/pwa/install-banner";
import { InstallPromptCapture } from "@/components/pwa/install-prompt-capture";
import { AppNavProvider } from "@/components/layout/app-nav";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { CatalogThemeProvider } from "@/components/theme/catalog-theme-provider";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <LocaleProvider>
        <CatalogThemeProvider>
          <IconMotion />
          <PageBlind />
          <GlassEffect />
          <InstallPromptCapture />
          <SessionGuard />
          <OnboardingGuard />
          <AppNavProvider>{children}</AppNavProvider>
          <PwaInstallBanner />
          <AppToaster />
        </CatalogThemeProvider>
      </LocaleProvider>
    </ThemeProvider>
  );
}
