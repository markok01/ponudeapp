"use client";

import { useEffect } from "react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { Button } from "@/components/ui/button";
import { useTranslations } from "@/lib/i18n/locale-provider";

/** Greška pri crtanju ne sme da ostavi praznu stranu: meni radi, a strana može ponovo. */
export default function ErrorPage({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  const t = useTranslations();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <DashboardShell title={t("common.error")}>
      <Button onClick={() => unstable_retry()}>{t("buttons.retry")}</Button>
    </DashboardShell>
  );
}
