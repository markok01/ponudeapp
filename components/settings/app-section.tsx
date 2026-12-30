"use client";

import { DesktopAppRow } from "@/components/settings/desktop-app-row";
import { GlassRows } from "@/components/settings/glass-rows";
import { SectionHead, SettingRow } from "@/components/settings/settings-ui";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useLocale } from "@/lib/i18n/locale-provider";
import { LOCALES, type Locale } from "@/lib/i18n/types";
import { toast } from "sonner";

export function AppSection() {
  const { locale, setLocale, t } = useLocale();

  async function changeLocale(next: Locale) {
    await setLocale(next);
    toast.success(t("settings.languageSaved"));
  }

  return (
    <div>
      <SectionHead title={t("settings.sectionApp")} text={t("settings.appHelp")} />
      <SettingRow title={<label htmlFor="app-locale">{t("settings.language")}</label>}>
        <Select value={locale} onValueChange={(v) => void changeLocale(v as Locale)}>
          <SelectTrigger id="app-locale" className="w-full @xl:w-56">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {LOCALES.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {t(`settings.${opt.labelKey}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </SettingRow>
      <GlassRows />
      <DesktopAppRow />
    </div>
  );
}
