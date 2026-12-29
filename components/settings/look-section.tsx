"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { PreviewSpot } from "@/components/settings/quote-preview";
import { SaveBar, SectionHead, SettingRow } from "@/components/settings/settings-ui";
import { SaveButton } from "@/components/ui/action-buttons";
import { CurrencySelect } from "@/components/ui/currency-select";
import { InfoHint } from "@/components/ui/info-hint";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { persistAppSettings } from "@/lib/app-settings";
import {
  applyCatalogThemeToDocument,
  CATALOG_THEME_DEFAULT,
  CATALOG_THEME_PRESETS,
  CATALOG_THEME_SILBO,
  normalizeCatalogColors,
  resolveCatalogTheme,
} from "@/lib/catalog-theme";
import type { Currency } from "@/lib/currency";
import { useTranslations } from "@/lib/i18n/locale-provider";
import type { CatalogColorPalette, CatalogThemePreset } from "@/types";

export type CatalogTheme = { preset: CatalogThemePreset; colors: CatalogColorPalette };

const COLOR_FIELDS: { key: keyof CatalogColorPalette; labelKey: string; spot: PreviewSpot | null }[] =
  [
    { key: "brandBg", labelKey: "settings.catalogColorBrandBg", spot: "brand" },
    { key: "brandText", labelKey: "settings.catalogColorBrandText", spot: "brand" },
    { key: "headerBg", labelKey: "settings.catalogColorHeaderBg", spot: "header" },
    { key: "headerText", labelKey: "settings.catalogColorHeaderText", spot: "header" },
    { key: "priceTotal", labelKey: "settings.catalogColorPriceTotal", spot: "total" },
    { key: "price", labelKey: "settings.catalogColorPrice", spot: null },
  ];

const sameTheme = (a: CatalogTheme, b: CatalogTheme) =>
  a.preset === b.preset && COLOR_FIELDS.every(({ key }) => a.colors[key] === b.colors[key]);

type LookSectionProps = {
  theme: CatalogTheme;
  onThemeChange: (next: CatalogTheme) => void;
  /** Boje koje su stvarno sačuvane. */
  saved: CatalogTheme;
  onSaved: (next: CatalogTheme) => void;
  currency: Currency;
  onCurrencyChange: (next: Currency) => void;
  onMark: (spot: PreviewSpot | null) => void;
};

export function LookSection({
  theme,
  onThemeChange,
  saved,
  onSaved,
  currency,
  onCurrencyChange,
  onMark,
}: LookSectionProps) {
  const t = useTranslations();
  const [saving, setSaving] = useState(false);
  /** Boje pre poslednjeg čuvanja, za Poništi. */
  const previous = useRef<CatalogTheme | null>(null);

  const { preset, colors } = theme;
  const resolved = resolveCatalogTheme(preset, colors);
  const unsaved = !sameTheme(
    { preset, colors: resolved },
    { preset: saved.preset, colors: resolveCatalogTheme(saved.preset, saved.colors) },
  );

  useEffect(() => {
    applyCatalogThemeToDocument(resolveCatalogTheme(preset, colors));
  }, [preset, colors]);

  async function save(next: CatalogTheme) {
    setSaving(true);
    try {
      const data = await persistAppSettings({
        catalogThemePreset: next.preset,
        catalogColors: next.colors,
      });
      const stored = {
        preset: data.catalogThemePreset,
        colors: normalizeCatalogColors(data.catalogColors),
      };
      onThemeChange(stored);
      onSaved(stored);
    } catch (error) {
      toast.error(t("common.error"));
      throw error;
    } finally {
      setSaving(false);
    }
  }

  function selectPreset(next: CatalogThemePreset) {
    const nextTheme = {
      preset: next,
      colors: next === "custom" ? colors : { ...CATALOG_THEME_PRESETS[next] },
    };
    onThemeChange(nextTheme);
    void save(nextTheme).then(
      () => toast.success(t("settings.catalogThemeSaved")),
      () => undefined,
    );
  }

  function changeColor(key: keyof CatalogColorPalette, value: string) {
    onThemeChange({
      preset: "custom",
      colors: normalizeCatalogColors({ ...resolved, [key]: value }),
    });
  }

  return (
    <form onSubmit={(e) => e.preventDefault()} className="flex flex-1 flex-col">
      <SectionHead
        title={
          <>
            {t("settings.sectionLook")}
            <InfoHint text={t("help.catalogTheme")} label={t("help.aria")} />
          </>
        }
        text={t("settings.catalogThemeHelp")}
      />

      <div className="grid grid-cols-3 gap-2">
        {(
          [
            { id: "default", label: t("settings.catalogThemeDefault"), swatch: CATALOG_THEME_DEFAULT },
            { id: "silbo", label: t("settings.catalogThemeSilbo"), swatch: CATALOG_THEME_SILBO },
            { id: "custom", label: t("settings.catalogThemeCustom"), swatch: colors },
          ] as const
        ).map((option) => (
          <button
            key={option.id}
            type="button"
            disabled={saving}
            onClick={() => selectPreset(option.id)}
            aria-pressed={preset === option.id}
            className="ui-choice flex min-w-0 flex-col max-sm:px-2.5"
          >
            <span className="mb-2 flex h-6 w-full overflow-hidden rounded-lg">
              {(["brandBg", "headerBg", "priceTotal"] as const).map((key) => (
                <span key={key} className="flex-1" style={{ background: option.swatch[key] }} />
              ))}
            </span>
            <span className="block text-[13px] font-medium leading-[18px]">{option.label}</span>
          </button>
        ))}
      </div>

      <div className="mt-5 grid gap-x-4 gap-y-3 @sm:grid-cols-2">
        {COLOR_FIELDS.map(({ key, labelKey, spot }) => (
          <div
            key={key}
            className="min-w-0"
            onFocus={() => onMark(spot)}
            onBlur={() => onMark(null)}
          >
            <Label
              htmlFor={`catalog-color-${key}`}
              className="mb-1.5 block font-normal text-muted-foreground"
            >
              {t(labelKey)}
            </Label>
            <div className="flex items-center gap-2">
              <input
                id={`catalog-color-${key}`}
                type="color"
                value={resolved[key]}
                disabled={saving}
                onChange={(e) => changeColor(key, e.target.value)}
                className="h-11 w-11 shrink-0 cursor-pointer rounded-xl border border-input bg-card p-1.5"
              />
              <ColorCode
                label={t(labelKey)}
                value={resolved[key]}
                disabled={saving}
                onChange={(value) => changeColor(key, value)}
              />
            </div>
          </div>
        ))}
      </div>
      <p className="mt-3 text-[13px] text-muted-foreground">{t("settings.catalogColorPriceHint")}</p>

      <SettingRow
        className="mt-5 pb-0"
        title={
          <>
            {t("settings.currency")}
            <InfoHint text={t("help.currency")} label={t("help.aria")} />
          </>
        }
        text={t("settings.currencyHelp")}
      >
        <Label htmlFor="app-currency" className="sr-only">
          {t("settings.currency")}
        </Label>
        <CurrencySelect
          id="app-currency"
          value={currency}
          onChange={(next) => {
            onCurrencyChange(next);
            void persistAppSettings({ currency: next }).then(
              () => toast.success(t("settings.currencySaved")),
              () => {
                onCurrencyChange(currency);
                toast.error(t("settings.saveFailed"));
              },
            );
          }}
          className="w-full @xl:w-44"
        />
      </SettingRow>

      <SaveBar note={unsaved ? t("settings.unsaved", { fields: t("settings.colors") }) : null}>
        <SaveButton
          disabled={saving}
          onCommit={async () => {
            const before = saved;
            await save({ preset, colors: resolved });
            previous.current = before;
          }}
          onUndo={() => {
            const before = previous.current;
            if (!before) return;
            void save(before).then(
              () => toast.message(t("buttons.undone")),
              () => undefined,
            );
          }}
        >
          {t("settings.catalogThemeSave")}
        </SaveButton>
      </SaveBar>
    </form>
  );
}

/** Kod boje se primenjuje tek kad je ceo, da kucanje ne bi vraćalo staru boju. */
function ColorCode({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string;
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  /** null dok se ne kuca. */
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <Input
      aria-label={label}
      value={draft ?? value}
      disabled={disabled}
      onChange={(e) => {
        const next = e.target.value;
        setDraft(next);
        if (/^#[0-9a-f]{6}$/i.test(next)) onChange(next);
      }}
      onBlur={() => setDraft(null)}
      className="uppercase tabular-nums"
      maxLength={7}
    />
  );
}
