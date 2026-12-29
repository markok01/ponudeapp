"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { errorText, sharedGet } from "@/lib/client-api";
import { SettingRow } from "@/components/settings/settings-ui";
import { DownloadFileButton } from "@/components/ui/download-file-button";
import { StatusMark } from "@/components/ui/status-mark";
import { useTranslations } from "@/lib/i18n/locale-provider";
import { formatDate, formatFileSize } from "@/utils/format";

export function OrgExportRow() {
  const t = useTranslations();
  const [isOwner, setIsOwner] = useState(false);

  useEffect(() => {
    sharedGet<{ user?: { role?: string } }>("/api/auth/me")
      .then(({ data }) => {
        setIsOwner(data?.user?.role === "owner");
      })
      .catch(() => undefined);
  }, []);

  if (!isOwner) return null;

  async function download() {
    try {
      const res = await fetch("/api/org/export", { credentials: "include" });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? t("settings.exportFailed"));
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const disposition = res.headers.get("Content-Disposition") ?? "";
      const match = /filename="([^"]+)"/.exec(disposition);
      a.href = url;
      a.download = match?.[1] ?? "ponudeapp-export.xlsx";
      a.click();
      URL.revokeObjectURL(url);
      return formatFileSize(blob.size);
    } catch (error) {
      toast.error(errorText(error, t("settings.exportFailed")));
      throw error;
    }
  }

  return (
    <SettingRow title={t("settings.exportTitle")} text={t("settings.exportHelp")}>
      <DownloadFileButton
        className="w-full @xl:w-auto"
        label={t("settings.exportButton")}
        onDownload={download}
      />
    </SettingRow>
  );
}

type ActivityRow = {
  id: number;
  actor_email: string | null;
  summary: string;
  created_at: string;
};

export function OrgActivity() {
  const t = useTranslations();
  const [rows, setRows] = useState<ActivityRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    sharedGet<{ user?: { role?: string } }>("/api/auth/me")
      .then(({ data }) => {
        const role = data?.user?.role;
        const ok = role === "owner" || role === "admin";
        if (cancelled) return;
        setAllowed(ok);
        if (!ok) {
          setLoading(false);
          return;
        }
        return fetch("/api/org/activity?limit=30", { credentials: "include" })
          .then((r) => r.json())
          .then((data) => {
            if (cancelled) return;
            if (!Array.isArray(data)) throw new Error("bad");
            setRows(data);
          });
      })
      .catch(() => {
        if (!cancelled) toast.error(t("settings.activityLoadFailed"));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [t]);

  if (!allowed) return null;

  return (
    <div className="border-t border-border py-5">
      <h3 className="text-sm font-medium">{t("settings.activityTitle")}</h3>
      <p className="mt-0.5 text-[13px] leading-5 text-muted-foreground">
        {t("settings.activityHelp")}
      </p>
      {loading ? (
        <StatusMark status="running" size={16} className="mt-3 text-muted-foreground" />
      ) : rows.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">{t("settings.activityEmpty")}</p>
      ) : (
        <ul
          tabIndex={0}
          aria-label={t("settings.activityTitle")}
          className="mt-3 max-h-80 overflow-y-auto rounded-xl border border-border px-3.5 py-1 focus-visible:outline-2 focus-visible:outline-foreground"
        >
          {rows.map((row) => (
            <li
              key={row.id}
              className="flex flex-col py-2.5 text-sm @xl:flex-row @xl:items-baseline @xl:gap-4 [&+li]:border-t [&+li]:border-border"
            >
              <span className="min-w-0 flex-1 break-words font-medium">{row.summary}</span>
              <span className="min-w-0 break-words text-[13px] text-muted-foreground">
                {row.actor_email ?? "—"} · {formatDate(row.created_at)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
