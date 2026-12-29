"use client";

import { useEffect, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { SettingRow } from "@/components/settings/settings-ui";
import { DownloadFileButton } from "@/components/ui/download-file-button";
import { useTranslations } from "@/lib/i18n/locale-provider";
import {
  downloadDesktopShortcut,
  getDeferredInstallPrompt,
  isStandaloneDisplay,
  promptPwaInstall,
  subscribeInstallPrompt,
} from "@/lib/pwa-install";

export function DesktopAppRow() {
  const t = useTranslations();
  const [canInstall, setCanInstall] = useState(false);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    setInstalled(isStandaloneDisplay());
    setCanInstall(Boolean(getDeferredInstallPrompt()));
    return subscribeInstallPrompt(() => {
      setCanInstall(Boolean(getDeferredInstallPrompt()));
      setInstalled(isStandaloneDisplay());
    });
  }, []);

  async function handleCreateDesktopApp() {
    if (canInstall) {
      const outcome = await promptPwaInstall();
      if (outcome === "accepted") {
        setCanInstall(false);
        toast.success(t("settings.desktopInstalled"));
        return;
      }
      if (outcome === "dismissed") {
        toast.message(t("settings.desktopInstallDismissed"));
        throw new Error("dismissed");
      }
    }

    const origin = window.location.origin;
    const { filename } = downloadDesktopShortcut(origin, "PonudeApp");
    toast.success(t("settings.desktopShortcutReady", { file: filename }));
  }

  return (
    <SettingRow
      title={t("settings.desktopTitle")}
      text={
        <>
          <p>{t("settings.desktopHelp")}</p>
          {installed ? (
            <p className="mt-2 inline-flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
              {t("settings.desktopAlreadyInstalled")}
            </p>
          ) : (
            <p className="mt-2">
              {canInstall ? t("settings.desktopInstallHint") : t("settings.desktopLinkHint")}
            </p>
          )}
        </>
      }
    >
      <DownloadFileButton
        className="w-full @xl:w-auto"
        disabled={installed}
        label={
          installed
            ? t("settings.desktopInstalled")
            : canInstall
              ? t("settings.desktopInstall")
              : t("settings.desktopCreateLink")
        }
        onDownload={handleCreateDesktopApp}
      />
    </SettingRow>
  );
}
