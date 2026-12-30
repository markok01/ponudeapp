"use client";

import { TabLens, TabMark } from "@/components/glass/tab-lens";
import { useTranslations } from "@/lib/i18n/locale-provider";
import { cn } from "@/lib/utils";

export type QuoteWorkspaceMobileTab = "catalog" | "quote";

type QuoteWorkspaceMobileTabsProps = {
  active: QuoteWorkspaceMobileTab;
  onChange: (tab: QuoteWorkspaceMobileTab) => void;
  quoteLineCount: number;
};

export function QuoteWorkspaceMobileTabs({
  active,
  onChange,
  quoteLineCount,
}: QuoteWorkspaceMobileTabsProps) {
  const t = useTranslations();
  const tabs = [
    { id: "catalog" as const, label: t("quotes.catalogTitle") },
    { id: "quote" as const, label: t("quotes.linesTitle") },
  ];

  return (
    <div
      data-glass-host=""
      className="relative isolate grid shrink-0 grid-cols-2 rounded-xl bg-[var(--ui-fill)] p-1 lg:hidden"
      role="tablist"
      aria-label={t("quotes.workspaceTabs")}
    >
      <TabLens value={active} />
      <span
        aria-hidden
        className={cn(
          "glass-tab-slide absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-xl bg-card dark:bg-white/15 shadow-[0_1px_3px_rgba(20,23,31,.14)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
          active === "quote" && "translate-x-full",
        )}
      />
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={active === tab.id}
          onClick={() => onChange(tab.id)}
          className={cn(
            "relative flex h-10 items-center justify-center gap-2 rounded-xl px-2 text-[14px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground",
            active === tab.id ? "text-foreground" : "text-muted-foreground",
          )}
        >
          {active === tab.id ? <TabMark className="rounded-xl bg-card dark:bg-[#454a55]" /> : null}
          <span className="relative z-20 truncate">{tab.label}</span>
          {tab.id === "quote" && quoteLineCount > 0 ? (
            <span key={quoteLineCount} className="ui-tile ui-tile--pop relative z-20 h-[22px] min-w-[22px] px-1.5 text-[11px]">
              {quoteLineCount}
            </span>
          ) : null}
        </button>
      ))}
    </div>
  );
}
