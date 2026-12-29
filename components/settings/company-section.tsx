"use client";

import { useId, useRef, useState } from "react";
import { ImagePlus } from "lucide-react";
import { toast } from "sonner";
import type { PreviewSpot } from "@/components/settings/quote-preview";
import { SaveBar, SectionHead } from "@/components/settings/settings-ui";
import { HoldDeleteButton, SaveButton } from "@/components/ui/action-buttons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { clearAppLogoLocal, persistAppSettings } from "@/lib/app-settings";
import { fileToDataUrl, validateLogoFile } from "@/lib/file-to-base64";
import { useTranslations } from "@/lib/i18n/locale-provider";
import { cn } from "@/lib/utils";
import type { AppSettings } from "@/types";

export type Company = Pick<
  AppSettings,
  "companyName" | "taxId" | "address" | "phone" | "bankAccount"
>;

const FIELDS: { key: keyof Company; id: string; labelKey: string; inputMode?: "tel" }[] = [
  { key: "companyName", id: "company", labelKey: "settings.companyName" },
  { key: "taxId", id: "tax-id", labelKey: "settings.taxId" },
  { key: "address", id: "address", labelKey: "settings.address" },
  { key: "phone", id: "phone", labelKey: "settings.phone", inputMode: "tel" },
  { key: "bankAccount", id: "bank", labelKey: "settings.bankAccount" },
];

export function pickCompany(settings: AppSettings): Company {
  return {
    companyName: settings.companyName,
    taxId: settings.taxId,
    address: settings.address,
    phone: settings.phone,
    bankAccount: settings.bankAccount,
  };
}

type CompanySectionProps = {
  company: Company;
  onCompanyChange: (next: Company) => void;
  saved: Company;
  onSaved: (next: Company) => void;
  logo: string | null;
  onLogoChange: (next: string | null) => void;
  stamp: string | null;
  onStampChange: (next: string | null) => void;
  onMark: (spot: PreviewSpot | null) => void;
};

export function CompanySection({
  company,
  onCompanyChange,
  saved,
  onSaved,
  logo,
  onLogoChange,
  stamp,
  onStampChange,
  onMark,
}: CompanySectionProps) {
  const t = useTranslations();
  /** Ono pre poslednjeg čuvanja, za Poništi. */
  const previous = useRef<Company | null>(null);

  const changed = FIELDS.filter(({ key }) => company[key] !== saved[key]).map(({ labelKey }) =>
    t(labelKey),
  );

  async function save() {
    const next: Company = { ...company, companyName: company.companyName.trim() };
    try {
      await persistAppSettings(next);
      previous.current = saved;
      onSaved(next);
      onCompanyChange(next);
    } catch (error) {
      toast.error(t("settings.saveFailed"));
      throw error;
    }
  }

  async function undoSave() {
    const before = previous.current;
    if (!before) return;
    try {
      await persistAppSettings(before);
      onSaved(before);
      onCompanyChange(before);
      toast.message(t("buttons.undone"));
    } catch {
      toast.error(t("settings.saveFailed"));
    }
  }

  return (
    <form onSubmit={(e) => e.preventDefault()} className="flex flex-1 flex-col">
      <SectionHead title={t("settings.companyHeading")} text={t("settings.companyHint")} />
      <div className="grid gap-3 @sm:gap-2.5">
        {FIELDS.map(({ key, id, labelKey, inputMode }) => (
          <div key={key} className="grid gap-1.5 @sm:grid-cols-[6.5rem_minmax(0,1fr)] @sm:items-center @sm:gap-3">
            <Label htmlFor={id} className="font-normal text-muted-foreground">
              {t(labelKey)}
            </Label>
            <Input
              id={id}
              inputMode={inputMode}
              placeholder={key === "companyName" ? t("settings.companyPlaceholder") : undefined}
              value={company[key]}
              onChange={(e) => onCompanyChange({ ...company, [key]: e.target.value })}
              onFocus={() => onMark(key)}
              onBlur={() => onMark(null)}
            />
          </div>
        ))}
      </div>

      <div className="mt-5 grid gap-x-4 gap-y-5 border-t border-border pt-5 @sm:grid-cols-2">
        <ImageField
          title={t("settings.logoTitle")}
          hint={t("settings.logoHint")}
          empty={t("settings.noLogo")}
          upload={t("settings.uploadLogo")}
          value={logo}
          spot="logo"
          onMark={onMark}
          onSave={async (logoDataUrl) => {
            await persistAppSettings({ logoDataUrl });
          }}
          onSaved={(next) => {
            if (!next) clearAppLogoLocal();
            onLogoChange(next);
            toast.success(t(next ? "settings.logoSaved" : "settings.logoRemoved"));
          }}
        />
        <ImageField
          title={t("settings.stampTitle")}
          hint={t("settings.stampHint")}
          empty={t("settings.noStamp")}
          upload={t("settings.uploadStamp")}
          value={stamp}
          spot="stamp"
          onMark={onMark}
          onSave={async (stampDataUrl) => {
            await persistAppSettings({ stampDataUrl });
          }}
          onSaved={(next) => {
            onStampChange(next);
            toast.success(t(next ? "settings.stampSaved" : "settings.stampRemoved"));
          }}
        />
      </div>

      <SaveBar
        note={changed.length ? t("settings.unsaved", { fields: changed.join(", ") }) : null}
      >
        <SaveButton type="submit" onCommit={save} onUndo={undoSave} />
      </SaveBar>
    </form>
  );
}

function ImageField({
  title,
  hint,
  empty,
  upload,
  value,
  spot,
  onMark,
  onSave,
  onSaved,
}: {
  title: string;
  hint: string;
  empty: string;
  upload: string;
  value: string | null;
  spot: PreviewSpot;
  onMark: (spot: PreviewSpot | null) => void;
  onSave: (next: string | null) => Promise<void>;
  onSaved: (next: string | null) => void;
}) {
  const t = useTranslations();
  const inputId = useId();
  const [over, setOver] = useState(false);

  async function storeFile(file: File | undefined) {
    if (!file) return;
    const error = validateLogoFile(file);
    if (error) {
      toast.error(error);
      return;
    }
    try {
      const dataUrl = await fileToDataUrl(file);
      await onSave(dataUrl);
      onSaved(dataUrl);
    } catch {
      toast.error(t("settings.logoUploadFailed"));
    }
  }

  return (
    <div
      className="min-w-0"
      onPointerEnter={() => onMark(spot)}
      onPointerLeave={() => onMark(null)}
      onFocus={() => onMark(spot)}
      onBlur={() => onMark(null)}
    >
      <h3 className="text-sm font-medium">{title}</h3>
      <p className="mb-2 mt-0.5 text-[13px] text-muted-foreground">{hint}</p>
      <label
        htmlFor={inputId}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          void storeFile(e.dataTransfer.files[0]);
        }}
        className={cn(
          "grid h-28 cursor-pointer place-items-center overflow-hidden rounded-xl border p-3 text-sm text-muted-foreground transition-colors",
          value ? "border-border bg-white" : "border-dashed border-input hover:bg-muted",
          over && "border-foreground bg-muted",
        )}
      >
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt={title} className="max-h-[5.5rem] max-w-full object-contain" />
        ) : (
          empty
        )}
      </label>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button type="button" variant="outline" asChild>
          <label
            htmlFor={inputId}
            className="cursor-pointer has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring"
          >
            <ImagePlus className="h-4 w-4" />
            {value ? t("settings.replaceImage") : upload}
            <input
              id={inputId}
              type="file"
              accept="image/png,image/jpeg,image/jpg,image/webp"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                void storeFile(file);
              }}
            />
          </label>
        </Button>
        {value ? (
          <HoldDeleteButton
            iconOnly
            label={`${t("buttons.holdRemove")}: ${title}`}
            confirmedLabel={t("buttons.removed")}
            onConfirm={() => onSave(null)}
            onSettled={() => onSaved(null)}
          />
        ) : null}
      </div>
    </div>
  );
}
