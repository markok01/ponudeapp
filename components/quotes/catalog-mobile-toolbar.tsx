"use client";

import { Eye, EyeOff, Type } from "lucide-react";
import { useQuoteWorkspaceLayout } from "@/components/quotes/quote-workspace-layout-context";
import { useTranslations } from "@/lib/i18n/locale-provider";
import type { CatalogMobileToggleKey } from "@/lib/quote-catalog-mobile-prefs";
import { cn } from "@/lib/utils";

const TOGGLES: { key: CatalogMobileToggleKey; label: string }[] = [
  { key: "sku", label: "catalog.sku" },
  { key: "price", label: "catalog.unitPrice" },
  { key: "pdv", label: "catalog.vat" },
];

const button =
  "inline-flex h-11 items-center gap-1.5 rounded-xl px-3 text-[12px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground disabled:opacity-40";

/** Šta se vidi u redu cenovnika na telefonu. */
export function CatalogMobileToolbar() {
  const t = useTranslations();
  const { catalogMobilePrefs, toggleCatalogMobileColumn, setCatalogMobileFocusName } =
    useQuoteWorkspaceLayout();
  const { hidden, focusName } = catalogMobilePrefs;

  return (
    <div
      className="flex shrink-0 flex-wrap gap-2 lg:hidden"
      role="toolbar"
      aria-label={t("catalog.mobileColumnsToolbar")}
    >
      <button
        type="button"
        onClick={() => setCatalogMobileFocusName(!focusName)}
        aria-pressed={focusName}
        data-ui-glass-btn="" className={cn(button, focusName ? "bg-foreground text-background" : "bg-[var(--ui-fill)]")}
      >
        <Type className="h-3.5 w-3.5" aria-hidden />
        {t("catalog.mobileFocusName")}
      </button>
      {TOGGLES.map(({ key, label }) => {
        const covered = focusName && key !== "price";
        const off = covered || hidden.includes(key);
        const Icon = off ? EyeOff : Eye;
        return (
          <button
            key={key}
            type="button"
            disabled={covered}
            onClick={() => toggleCatalogMobileColumn(key)}
            aria-pressed={!off}
            data-ui-glass-btn="" className={cn(button, off ? "text-muted-foreground" : "bg-[var(--ui-fill)]")}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden />
            <span className="inline-block first-letter:uppercase">{t(label)}</span>
          </button>
        );
      })}
    </div>
  );
}
