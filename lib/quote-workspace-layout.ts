export type CatalogColumnKey = "sku" | "name" | "price" | "pdv";

export type QuoteColumnKey = "sku" | "exVat" | "incVat" | "discount" | "total";

/** Naziv nema svoju širinu: uvek uzima sve što ostane. */
export type CatalogSizedKey = Exclude<CatalogColumnKey, "name">;

export type QuoteWorkspaceLayout = {
  catalogPanelPct: number;
  catalogCols: Record<CatalogSizedKey, number>;
  quoteCols: Record<QuoteColumnKey, number>;
  rowHeightPx: number;
};

/** v2: novi raspored strane; mere iz starog ne odgovaraju. */
const STORAGE_KEY = "ponudeapp-quote-workspace-layout-v2";

export const DEFAULT_QUOTE_WORKSPACE_LAYOUT: QuoteWorkspaceLayout = {
  catalogPanelPct: 38,
  catalogCols: { sku: 48, price: 66, pdv: 36 },
  quoteCols: { sku: 48, exVat: 76, incVat: 76, discount: 66, total: 80 },
  rowHeightPx: 40,
};

export const QUOTE_LAYOUT_LIMITS = {
  catalogPanelPct: { min: 22, max: 68 },
  catalogCols: {
    sku: { min: 36, max: 160 },
    price: { min: 48, max: 160 },
    pdv: { min: 34, max: 80 },
  },
  quoteCols: {
    sku: { min: 36, max: 160 },
    exVat: { min: 56, max: 160 },
    incVat: { min: 56, max: 160 },
    discount: { min: 58, max: 110 },
    total: { min: 56, max: 180 },
  },
  rowHeightPx: { min: 30, max: 60 },
};

/** Razmak između kolona i unutrašnja ivica reda (isto u CSS-u strane). */
const COLUMN_GAP = 10;
const ROW_PADDING = 24;
const NAME_MIN = 110;

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

function clampCols<K extends string>(
  cols: Partial<Record<K, number>> | undefined,
  base: Record<K, number>,
  limits: Record<K, { min: number; max: number }>,
): Record<K, number> {
  const out = { ...base };
  for (const key of Object.keys(base) as K[]) {
    out[key] = clamp(cols?.[key] ?? base[key], limits[key].min, limits[key].max);
  }
  return out;
}

export function mergeQuoteWorkspaceLayout(
  partial: Partial<QuoteWorkspaceLayout>,
): QuoteWorkspaceLayout {
  const base = DEFAULT_QUOTE_WORKSPACE_LAYOUT;
  const { catalogPanelPct, rowHeightPx } = QUOTE_LAYOUT_LIMITS;
  return {
    catalogPanelPct: clamp(
      partial.catalogPanelPct ?? base.catalogPanelPct,
      catalogPanelPct.min,
      catalogPanelPct.max,
    ),
    catalogCols: clampCols(partial.catalogCols, base.catalogCols, QUOTE_LAYOUT_LIMITS.catalogCols),
    quoteCols: clampCols(partial.quoteCols, base.quoteCols, QUOTE_LAYOUT_LIMITS.quoteCols),
    rowHeightPx: clamp(partial.rowHeightPx ?? base.rowHeightPx, rowHeightPx.min, rowHeightPx.max),
  };
}

export function loadQuoteWorkspaceLayout(): QuoteWorkspaceLayout {
  if (typeof window === "undefined") return DEFAULT_QUOTE_WORKSPACE_LAYOUT;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw
      ? mergeQuoteWorkspaceLayout(JSON.parse(raw) as Partial<QuoteWorkspaceLayout>)
      : DEFAULT_QUOTE_WORKSPACE_LAYOUT;
  } catch {
    return DEFAULT_QUOTE_WORKSPACE_LAYOUT;
  }
}

export function saveQuoteWorkspaceLayout(layout: QuoteWorkspaceLayout): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(layout));
  } catch {
    /* quota / privatni režim */
  }
}

/** Koliko mesta traži najduži tekst u koloni, da se iznosi nikad ne preklope. */
export function textWidthPx(texts: Iterable<string>, fontPx: number): number {
  let longest = 0;
  for (const text of texts) {
    const digits = text.replace(/[.,\s]/g, "").length;
    longest = Math.max(longest, digits * 0.7 + (text.length - digits) * 0.3);
  }
  return Math.ceil(longest * fontPx);
}

export function rowFontPx(rowHeightPx: number): number {
  return Math.round(clamp(8 + rowHeightPx / 8, 12, 15));
}

/** `null` je naziv: jedina kolona koja se rasteže. */
export function gridTemplate(widths: (number | null)[]): {
  columns: string;
  minWidth: number;
} {
  return {
    columns: widths.map((w) => (w === null ? `minmax(${NAME_MIN}px, 1fr)` : `${w}px`)).join(" "),
    minWidth:
      widths.reduce<number>((sum, w) => sum + (w ?? NAME_MIN), 0) +
      COLUMN_GAP * (widths.length - 1) +
      ROW_PADDING,
  };
}
