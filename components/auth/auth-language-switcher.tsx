"use client";

import { TabLens, TabMark } from "@/components/glass/tab-lens";
import { useLocale } from "@/lib/i18n/locale-provider";
import { LOCALES, type Locale } from "@/lib/i18n/types";
import { cn } from "@/lib/utils";

/** Jezik na auth / marketing stranicama — radi bez sesije (cookie). */
export function AuthLanguageSwitcher({ className }: { className?: string }) {
  const { locale, setLocale } = useLocale();

  return (
    <div
      data-glass-host=""
      className={cn("relative isolate flex h-11 items-center gap-1 rounded-xl border border-border bg-card p-1 text-[13px]", className)}
      role="group"
      aria-label="Language"
    >
      <TabLens value={locale} />
      {LOCALES.map((opt) => (
        <button
          key={opt.value}
          type="button"
          data-glass-option=""
          aria-pressed={locale === opt.value}
          className={cn(
            "glass-tab relative h-full rounded-lg px-2.5 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            locale === opt.value
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground",
          )}
          onClick={() => void setLocale(opt.value as Locale)}
        >
          {locale === opt.value ? <TabMark className="rounded-lg bg-primary" /> : null}
          <span className="relative z-20">{opt.value.toUpperCase()}</span>
        </button>
      ))}
    </div>
  );
}
