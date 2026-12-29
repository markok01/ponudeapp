"use client";

import { useRef } from "react";
import { useQuotePanelSplitDrag } from "@/hooks/use-quote-panel-split-drag";
import { useQuoteWorkspaceLayout } from "@/components/quotes/quote-workspace-layout-context";
import {
  QuoteWorkspaceMobileTabs,
  type QuoteWorkspaceMobileTab,
} from "@/components/quotes/quote-workspace-mobile-tabs";
import { QUOTE_LAYOUT_LIMITS } from "@/lib/quote-workspace-layout";
import { useTranslations } from "@/lib/i18n/locale-provider";
import { cn } from "@/lib/utils";

/** Računar: dva polja sa razdelnikom. Telefon i tablet: jedno polje sa dva taba. */
export function QuoteWorkspaceSplit({
  catalog,
  quote,
  mobileTab,
  onMobileTabChange,
  quoteLineCount = 0,
}: {
  catalog: React.ReactNode;
  quote: React.ReactNode;
  mobileTab: QuoteWorkspaceMobileTab;
  onMobileTabChange: (tab: QuoteWorkspaceMobileTab) => void;
  quoteLineCount?: number;
}) {
  const t = useTranslations();
  const containerRef = useRef<HTMLDivElement>(null);
  const { layout, setCatalogPanelPct, setPanelResizing, reportLivePanelWidths } =
    useQuoteWorkspaceLayout();

  const { onPointerDown } = useQuotePanelSplitDrag({
    containerRef,
    catalogPanelPct: layout.catalogPanelPct,
    onCommit: setCatalogPanelPct,
    onResizingChange: setPanelResizing,
    onLiveWidths: reportLivePanelWidths,
  });

  const panel = "qw-split__panel flex min-h-0 min-w-0 flex-1 flex-col";

  return (
    <div className="qw-frame flex min-h-0 flex-1 flex-col gap-2">
      <QuoteWorkspaceMobileTabs
        active={mobileTab}
        onChange={onMobileTabChange}
        quoteLineCount={quoteLineCount}
      />
      <div
        ref={containerRef}
        className="qw-split flex min-h-0 flex-1 flex-col lg:grid lg:grid-cols-[var(--catalog-panel-pct)_0.75rem_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)]"
        style={
          {
            "--catalog-panel-pct": `${layout.catalogPanelPct}%`,
          } as React.CSSProperties
        }
      >
        <section
          data-catalog-panel
          className={cn(panel, mobileTab !== "catalog" && "max-lg:hidden")}
        >
          {catalog}
        </section>

        <div
          role="separator"
          aria-orientation="vertical"
          aria-valuenow={Math.round(layout.catalogPanelPct)}
          aria-valuemin={QUOTE_LAYOUT_LIMITS.catalogPanelPct.min}
          aria-valuemax={QUOTE_LAYOUT_LIMITS.catalogPanelPct.max}
          title={t("quotes.resizePanels")}
          onPointerDown={onPointerDown}
          className="group relative z-10 hidden cursor-col-resize touch-none select-none items-center justify-center lg:flex"
        >
          <span aria-hidden className="absolute inset-y-0 -left-1 -right-1" />
          <span className="h-11 w-1 rounded-full bg-foreground/15 transition-[height,background-color] duration-200 group-hover:h-16 group-hover:bg-foreground/40 group-active:bg-foreground" />
        </div>

        <section
          data-quote-panel
          className={cn(panel, mobileTab !== "quote" && "max-lg:hidden")}
        >
          {quote}
        </section>
      </div>
    </div>
  );
}
