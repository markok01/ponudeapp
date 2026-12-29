"use client";

import type { ComponentProps } from "react";
import { DownloadButton } from "@/components/download-button";
import { useTranslations } from "@/lib/i18n/locale-provider";

/** Preuzimanje fajla. Odvojeno od ostale dugmadi jer jedino ono traži GSAP. */
export function DownloadFileButton(props: ComponentProps<typeof DownloadButton>) {
  const t = useTranslations();
  return (
    <DownloadButton
      workingLabel={t("buttons.downloading")}
      doneLabel={t("buttons.downloaded")}
      {...props}
    />
  );
}
