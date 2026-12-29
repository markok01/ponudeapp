"use client";

import {
  createContext,
  startTransition,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useMaxLgViewport } from "@/hooks/use-max-lg-viewport";
import {
  DEFAULT_QUOTE_CATALOG_MOBILE_PREFS,
  loadQuoteCatalogMobilePrefs,
  resolvedMobileHiddenCols,
  saveQuoteCatalogMobilePrefs,
  type CatalogMobileToggleKey,
  type QuoteCatalogMobilePrefs,
} from "@/lib/quote-catalog-mobile-prefs";
import {
  DEFAULT_QUOTE_WORKSPACE_LAYOUT,
  loadQuoteWorkspaceLayout,
  mergeQuoteWorkspaceLayout,
  saveQuoteWorkspaceLayout,
  type CatalogColumnKey,
  type CatalogSizedKey,
  type QuoteColumnKey,
  type QuoteWorkspaceLayout,
} from "@/lib/quote-workspace-layout";

type QuoteWorkspaceLayoutContextValue = {
  layout: QuoteWorkspaceLayout;
  catalogPanelWidth: number;
  quotePanelWidth: number;
  isPanelResizing: boolean;
  setCatalogPanelWidth: (w: number) => void;
  setQuotePanelWidth: (w: number) => void;
  setCatalogPanelPct: (pct: number) => void;
  setPanelResizing: (resizing: boolean) => void;
  reportLivePanelWidths: (catalogPx: number, quotePx: number) => void;
  /** `shownPx` je širina na ekranu, koja može biti veća od zapamćene. */
  resizeCatalogCol: (key: CatalogSizedKey, shownPx: number, deltaPx: number) => void;
  resizeQuoteCol: (key: QuoteColumnKey, shownPx: number, deltaPx: number) => void;
  resizeRowHeight: (deltaPx: number) => void;
  isCompactCatalog: boolean;
  catalogHiddenKeys: CatalogColumnKey[];
  catalogMobilePrefs: QuoteCatalogMobilePrefs;
  toggleCatalogMobileColumn: (key: CatalogMobileToggleKey) => void;
  setCatalogMobileFocusName: (on: boolean) => void;
};

const QuoteWorkspaceLayoutContext =
  createContext<QuoteWorkspaceLayoutContextValue | null>(null);

const SAVE_DELAY_MS = 120;
const NOTHING_HIDDEN: CatalogColumnKey[] = [];

export function QuoteWorkspaceLayoutProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [layout, setLayout] = useState(DEFAULT_QUOTE_WORKSPACE_LAYOUT);
  const [ready, setReady] = useState(false);
  const [catalogPanelWidth, setCatalogWidth] = useState(0);
  const [quotePanelWidth, setQuoteWidth] = useState(0);
  const [isPanelResizing, setPanelResizing] = useState(false);
  const isCompactCatalog = useMaxLgViewport();
  const [catalogMobilePrefs, setCatalogMobilePrefs] = useState(DEFAULT_QUOTE_CATALOG_MOBILE_PREFS);
  const mobilePrefsTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setLayout(loadQuoteWorkspaceLayout());
    setCatalogMobilePrefs(loadQuoteCatalogMobilePrefs());
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready || isPanelResizing) return;
    const timer = setTimeout(() => saveQuoteWorkspaceLayout(layout), SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [layout, ready, isPanelResizing]);

  const changeMobilePrefs = useCallback(
    (change: (prev: QuoteCatalogMobilePrefs) => QuoteCatalogMobilePrefs) => {
      setCatalogMobilePrefs((prev) => {
        const next = change(prev);
        if (mobilePrefsTimer.current) clearTimeout(mobilePrefsTimer.current);
        mobilePrefsTimer.current = setTimeout(
          () => saveQuoteCatalogMobilePrefs(next),
          SAVE_DELAY_MS,
        );
        return next;
      });
    },
    [],
  );

  const toggleCatalogMobileColumn = useCallback(
    (key: CatalogMobileToggleKey) =>
      changeMobilePrefs((prev) => ({
        ...prev,
        hidden: prev.hidden.includes(key)
          ? prev.hidden.filter((k) => k !== key)
          : [...prev.hidden, key],
      })),
    [changeMobilePrefs],
  );

  const setCatalogMobileFocusName = useCallback(
    (on: boolean) => changeMobilePrefs((prev) => ({ ...prev, focusName: on })),
    [changeMobilePrefs],
  );

  const catalogHiddenKeys = useMemo(
    () => (isCompactCatalog ? resolvedMobileHiddenCols(catalogMobilePrefs) : NOTHING_HIDDEN),
    [isCompactCatalog, catalogMobilePrefs],
  );

  const reportLivePanelWidths = useCallback((catalogPx: number, quotePx: number) => {
    startTransition(() => {
      setCatalogWidth(catalogPx);
      setQuoteWidth(quotePx);
    });
  }, []);

  // Dok se razdelnik vuče, širine javlja samo on.
  const setCatalogPanelWidth = useCallback(
    (w: number) => {
      if (!isPanelResizing) setCatalogWidth(w);
    },
    [isPanelResizing],
  );
  const setQuotePanelWidth = useCallback(
    (w: number) => {
      if (!isPanelResizing) setQuoteWidth(w);
    },
    [isPanelResizing],
  );

  const setCatalogPanelPct = useCallback((pct: number) => {
    setLayout((prev) => mergeQuoteWorkspaceLayout({ ...prev, catalogPanelPct: pct }));
  }, []);

  const resizeCatalogCol = useCallback(
    (key: CatalogSizedKey, shownPx: number, deltaPx: number) => {
      setLayout((prev) =>
        mergeQuoteWorkspaceLayout({
          ...prev,
          catalogCols: {
            ...prev.catalogCols,
            [key]: Math.max(shownPx, prev.catalogCols[key]) + deltaPx,
          },
        }),
      );
    },
    [],
  );

  const resizeQuoteCol = useCallback((key: QuoteColumnKey, shownPx: number, deltaPx: number) => {
    setLayout((prev) =>
      mergeQuoteWorkspaceLayout({
        ...prev,
        quoteCols: {
          ...prev.quoteCols,
          [key]: Math.max(shownPx, prev.quoteCols[key]) + deltaPx,
        },
      }),
    );
  }, []);

  const resizeRowHeight = useCallback((deltaPx: number) => {
    setLayout((prev) =>
      mergeQuoteWorkspaceLayout({ ...prev, rowHeightPx: prev.rowHeightPx + deltaPx }),
    );
  }, []);

  const value = useMemo(
    () => ({
      layout,
      catalogPanelWidth,
      quotePanelWidth,
      isPanelResizing,
      setCatalogPanelWidth,
      setQuotePanelWidth,
      setCatalogPanelPct,
      setPanelResizing,
      reportLivePanelWidths,
      resizeCatalogCol,
      resizeQuoteCol,
      resizeRowHeight,
      isCompactCatalog,
      catalogHiddenKeys,
      catalogMobilePrefs,
      toggleCatalogMobileColumn,
      setCatalogMobileFocusName,
    }),
    [
      layout,
      catalogPanelWidth,
      quotePanelWidth,
      isPanelResizing,
      setCatalogPanelWidth,
      setQuotePanelWidth,
      setCatalogPanelPct,
      reportLivePanelWidths,
      resizeCatalogCol,
      resizeQuoteCol,
      resizeRowHeight,
      isCompactCatalog,
      catalogHiddenKeys,
      catalogMobilePrefs,
      toggleCatalogMobileColumn,
      setCatalogMobileFocusName,
    ],
  );

  return (
    <QuoteWorkspaceLayoutContext.Provider value={value}>
      {children}
    </QuoteWorkspaceLayoutContext.Provider>
  );
}

export function useQuoteWorkspaceLayout() {
  const ctx = useContext(QuoteWorkspaceLayoutContext);
  if (!ctx) {
    throw new Error(
      "useQuoteWorkspaceLayout must be used within QuoteWorkspaceLayoutProvider",
    );
  }
  return ctx;
}
