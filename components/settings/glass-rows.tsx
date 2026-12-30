"use client";

import dynamic from "next/dynamic";
import { useTheme } from "next-themes";
import { SettingRow } from "@/components/settings/settings-ui";
import { Switch } from "@/components/ui/switch";
import { setGlass, useGlass } from "@/lib/glass";
import { useTranslations } from "@/lib/i18n/locale-provider";

const RangeSlider = dynamic(
  () =>
    import("@/components/liquid-glass/controls/RangeSlider").then(
      (kit) => kit.RangeSlider,
    ),
  { ssr: false, loading: () => <div className="h-[62px]" /> },
);

/** Paljenje staklenog efekta i koliko je staklo providno, sa primerom pored klizača. */
export function GlassRows() {
  const t = useTranslations();
  const { on, clarity } = useGlass();
  const { resolvedTheme } = useTheme();

  return (
    <>
      <SettingRow title={t("settings.glass")} text={t("settings.glassHelp")}>
        <Switch
          checked={on}
          onChange={(next) => setGlass({ on: next })}
          label={t("settings.glass")}
        />
      </SettingRow>
      {on ? (
        <div className="grid items-center gap-x-8 gap-y-4 pb-5 @xl:grid-cols-2">
          <div className="glass-sample" aria-hidden>
            {["1.250,00", "860,00", "2.400,00", "315,00"].map((price, i) => (
              <div key={price} className="glass-sample__row">
                <span>{t("settings.glassSampleRow", { count: i + 1 })}</span>
                <span className="text-blue-600 dark:text-blue-400">
                  {price}
                </span>
              </div>
            ))}
            <div data-ui-glass className="glass-sample__glass">
              {/* U svom elementu: tekst bez njega bi pri promeni jezika obrisao sloj stakla. */}
              <span>{t("settings.glassSample")}</span>
            </div>
          </div>
          <div className="glass-level">
            <RangeSlider
              label={t("settings.glassClarity")}
              value={clarity}
              onChange={(next) => setGlass({ clarity: next })}
              step={5}
              color={resolvedTheme === "dark" ? "#7d8697" : "#18181b"}
            />
          </div>
        </div>
      ) : null}
    </>
  );
}
