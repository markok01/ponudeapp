"use client";

import { useState, type DragEvent } from "react";
import { FileUp } from "lucide-react";
import { useTranslations } from "@/lib/i18n/locale-provider";
import { formatFileSize } from "@/utils/format";

const ACCEPT =
  ".pdf,.xlsx,application/pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

function Sheet({ kind, className }: { kind: string; className: string }) {
  return (
    <span className={`up-sheet ${className}`}>
      <i />
      <i />
      <i />
      <b>{kind}</b>
    </span>
  );
}

/** Dok nema fajla, veliko mesto za prevlačenje; posle toga red sa imenom fajla. */
export function FileDrop({
  file,
  disabled,
  onPick,
}: {
  file: File | null;
  disabled?: boolean;
  onPick: (file: File) => void;
}) {
  const t = useTranslations();
  const [over, setOver] = useState(false);

  const target = {
    "data-over": over || undefined,
    onDragOver: (e: DragEvent) => {
      e.preventDefault();
      if (!disabled) setOver(true);
    },
    onDragLeave: (e: DragEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
    },
    onDrop: (e: DragEvent) => {
      e.preventDefault();
      setOver(false);
      const dropped = e.dataTransfer.files[0];
      if (dropped && !disabled) onPick(dropped);
    },
  };

  const input = (
    <input
      id="import-file"
      type="file"
      accept={ACCEPT}
      disabled={disabled}
      className="sr-only"
      aria-label={file ? t("upload.replaceFile") : t("upload.dropLabel")}
      onChange={(e) => {
        const picked = e.target.files?.[0];
        /* Isti fajl može ponovo da se izabere, npr. posle ispravke. */
        e.target.value = "";
        if (picked) onPick(picked);
      }}
    />
  );

  if (!file) {
    return (
      <label className="up-drop relative" {...target}>
        {input}
        <span className="up-sheets" aria-hidden>
          <Sheet kind="PDF" className="up-sheet--a" />
          <Sheet kind="XLSX" className="up-sheet--b" />
        </span>
        <span className="mt-6 text-[19px] font-semibold leading-[26px] tracking-[-0.02em]">
          {over ? (
            t("upload.dropNow")
          ) : (
            <>
              <span className="pointer-coarse:hidden">{t("upload.dropTitle")}</span>
              <span className="hidden pointer-coarse:inline">{t("upload.dropTouch")}</span>
            </>
          )}
        </span>
        <span className="mt-1 text-[13px] leading-5 text-muted-foreground">
          {t("upload.dropHint")}
        </span>
        <span className="up-drop__button mt-5">{t("upload.dropButton")}</span>
      </label>
    );
  }

  return (
    <div className="up-file" {...target}>
      <span className="ui-tile h-9 w-9 text-[9px] font-bold tracking-wide">
        {file.name.toLowerCase().endsWith(".pdf") ? "PDF" : "XLSX"}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{file.name}</span>
        <span className="block text-xs text-muted-foreground">{formatFileSize(file.size)}</span>
      </span>
      <label className="up-swap relative">
        {input}
        <FileUp className="h-4 w-4" />
        <span className="max-sm:sr-only">{t("upload.replaceFile")}</span>
      </label>
    </div>
  );
}
