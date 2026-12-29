"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { CatalogMobileNamePeek } from "@/components/quotes/catalog-mobile-name-peek";
import { useQuoteWorkspaceLayout } from "@/components/quotes/quote-workspace-layout-context";
import { ResizableColumnHead } from "@/components/quotes/resizable-column-head";
import { RowGlide } from "@/components/ui/row-glide";
import { TruncatedProductName } from "@/components/ui/product-name-tooltip";
import { useCatalogRowPeek } from "@/hooks/use-catalog-row-peek";
import { useGradualCount } from "@/hooks/use-gradual-count";
import { useContainerWidth } from "@/hooks/use-container-width";
import { catalogPriceUnit, DEFAULT_CURRENCY, type Currency } from "@/lib/currency";
import { useTranslations } from "@/lib/i18n/locale-provider";
import { cn } from "@/lib/utils";
import {
  gridTemplate,
  rowFontPx,
  textWidthPx,
  type CatalogColumnKey,
} from "@/lib/quote-workspace-layout";
import type { Product } from "@/types";
import {
  formatPdvDisplay,
  formatPriceHorecaAmount,
  groupProductsByCategory,
} from "@/utils/catalog-display";

interface CatalogListProps {
  products: Product[];
  inQuoteIds: Set<number>;
  activeProductId: number | null;
  onSelect: (product: Product) => void;
  onRemove: (productId: number) => void;
  currency?: Currency;
}

/** Kolona sa minusom za ono što je već u ponudi. */
const MARK_COL = 22;

/**
 * Cenovnik na strani ponude. Dok ima mesta, red je tabela sa četiri kolone;
 * u uskom polju i na telefonu šifra i PDV silaze ispod naziva.
 */
export const CatalogList = memo(function CatalogList({
  products,
  inQuoteIds,
  activeProductId,
  onSelect,
  onRemove,
  currency = DEFAULT_CURRENCY,
}: CatalogListProps) {
  const t = useTranslations();
  const {
    layout,
    resizeCatalogCol,
    isPanelResizing,
    catalogPanelWidth,
    setCatalogPanelWidth,
    isCompactCatalog,
    catalogHiddenKeys,
    catalogMobilePrefs,
  } = useQuoteWorkspaceLayout();
  const { ref, width } = useContainerWidth<HTMLDivElement>({ observe: !isPanelResizing });
  const [peekProduct, setPeekProduct] = useState<Product | null>(null);

  const shown = useGradualCount(products.length);
  const groups = useMemo(
    () => groupProductsByCategory(products.slice(0, shown), t("catalog.other")),
    [products, shown, t],
  );
  const activeProduct = useMemo(
    () => products.find((p) => p.id === activeProductId) ?? null,
    [products, activeProductId],
  );

  useEffect(() => {
    setCatalogPanelWidth(width);
  }, [width, setCatalogPanelWidth]);

  useEffect(() => {
    if (activeProduct) setPeekProduct(activeProduct);
  }, [activeProduct]);

  // Klik dodaje najnovijom funkcijom, a redovi se ne crtaju iznova zbog nje.
  const selectRef = useRef(onSelect);
  const removeRef = useRef(onRemove);
  useEffect(() => {
    selectRef.current = onSelect;
    removeRef.current = onRemove;
  });
  const select = useCallback((product: Product) => selectRef.current(product), []);
  const remove = useCallback((productId: number) => removeRef.current(productId), []);

  // Traka sa nazivom pomeri redove pod prstom, pa klik posle dugog pritiska može
  // da padne na drugi red. Zato ga preskače ceo spisak, a ne samo red koji je držan.
  const longPressedRef = useRef(false);
  const peek = useCallback((product: Product) => {
    longPressedRef.current = true;
    setPeekProduct(product);
  }, []);

  const fontPx = rowFontPx(layout.rowHeightPx);
  const widths = useMemo(
    () => ({
      sku: Math.max(
        layout.catalogCols.sku,
        Math.min(130, textWidthPx(products.map((p) => p.sku), fontPx - 1)),
      ),
      price: Math.max(
        layout.catalogCols.price,
        textWidthPx(products.map((p) => formatPriceHorecaAmount(p.price)), fontPx),
      ),
      pdv: layout.catalogCols.pdv,
    }),
    [products, layout.catalogCols, fontPx],
  );
  const { columns, minWidth } = gridTemplate([
    widths.sku,
    null,
    widths.price,
    widths.pdv,
    MARK_COL,
  ]);
  const stacked = isCompactCatalog || (catalogPanelWidth > 0 && catalogPanelWidth < minWidth);
  const unit = catalogPriceUnit(currency);

  return (
    <div
      ref={ref}
      className="flex min-h-0 min-w-0 flex-1 flex-col"
      style={{ "--qw-cols": columns, fontSize: fontPx } as React.CSSProperties}
    >
      {isCompactCatalog ? (
        <CatalogMobileNamePeek
          product={peekProduct}
          onDismiss={() => setPeekProduct(null)}
          currency={currency}
        />
      ) : null}
      <div
        className="qw-scroll"
        role="table"
        aria-label={t("quotes.catalogTitle")}
        onTouchStartCapture={() => {
          longPressedRef.current = false;
        }}
        onClickCapture={(event) => {
          if (!longPressedRef.current) return;
          longPressedRef.current = false;
          event.stopPropagation();
        }}
      >
        <RowGlide resetKey={products}>
          {stacked ? null : (
            <div role="row" className="qw-row qw-row--head">
              <ResizableColumnHead onResize={(d) => resizeCatalogCol("sku", widths.sku, d)}>
                <span className="qw-cap">{t("catalog.sku")}</span>
              </ResizableColumnHead>
              <ResizableColumnHead onResize={(d) => resizeCatalogCol("price", widths.price, -d)}>
                <span className="qw-cap">{t("catalog.article")}</span>
              </ResizableColumnHead>
              <ResizableColumnHead
                align="right"
                onResize={(d) => resizeCatalogCol("pdv", widths.pdv, -d)}
              >
                <span className="truncate" title={`${t("catalog.unitPrice")} (${unit})`}>
                  {unit}
                </span>
              </ResizableColumnHead>
              <ResizableColumnHead align="right">{t("catalog.vat")}</ResizableColumnHead>
            </div>
          )}
          {groups.map((group) => (
            <div key={group.groupKey} role="rowgroup">
              <div className="ui-brand" role="row">
                <span role="cell" className="truncate">
                  {group.groupLabel}
                </span>
              </div>
              {group.products.map((product) => (
                <CatalogRow
                  key={product.id}
                  product={product}
                  inQuote={inQuoteIds.has(product.id)}
                  active={product.id === activeProductId}
                  stacked={stacked}
                  rowH={layout.rowHeightPx}
                  hiddenKeys={catalogHiddenKeys}
                  compact={isCompactCatalog}
                  focusName={catalogMobilePrefs.focusName}
                  unit={unit}
                  onSelect={select}
                  onRemove={remove}
                  onPeek={peek}
                />
              ))}
            </div>
          ))}
        </RowGlide>
      </div>
    </div>
  );
});

const CatalogRow = memo(function CatalogRow({
  product,
  inQuote,
  active,
  stacked,
  rowH,
  hiddenKeys,
  compact,
  focusName,
  unit,
  onSelect,
  onRemove,
  onPeek,
}: {
  product: Product;
  inQuote: boolean;
  active: boolean;
  stacked: boolean;
  rowH: number;
  hiddenKeys: CatalogColumnKey[];
  compact: boolean;
  focusName: boolean;
  unit: string;
  onSelect: (product: Product) => void;
  onRemove: (productId: number) => void;
  onPeek: (product: Product) => void;
}) {
  const t = useTranslations();
  const longPress = useCatalogRowPeek(() => onPeek(product));
  const price = formatPriceHorecaAmount(product.price);
  const pdv = formatPdvDisplay(product.pdv_percent);
  const details = [
    hiddenKeys.includes("sku") ? null : product.sku,
    hiddenKeys.includes("pdv") ? null : `${t("catalog.vat")} ${pdv}`,
  ].filter(Boolean);
  const mark = (
    <span role="cell" className="flex justify-end">
      {inQuote ? (
        <button
          type="button"
          className="qw-minus"
          title={t("quotes.removeFromQuote")}
          aria-label={`${t("quotes.removeFromQuote")}: ${product.name}`}
          onTouchStart={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation();
            onRemove(product.id);
          }}
        >
          <span className="qw-minus__tile ui-tile ui-tile--pop">
            <Minus className="h-3 w-3" strokeWidth={3} aria-hidden />
          </span>
        </button>
      ) : (
        <Plus className="qw-row__plus h-4 w-4 text-muted-foreground" aria-hidden />
      )}
    </span>
  );

  return (
    <div
      role="row"
      data-glide-row
      data-active={active || undefined}
      className={stacked ? "qw-row qw-row--stacked" : "qw-row"}
      style={{ minHeight: stacked ? rowH + 12 : rowH }}
      {...longPress}
      onClick={() => onSelect(product)}
    >
      {stacked ? (
        <>
          <span role="cell" className="min-w-0 py-1.5">
            {compact ? (
              // Na telefonu pun naziv pokazuje traka iznad spiska.
              <span
                className={cn(
                  "break-words font-medium leading-snug",
                  focusName ? "line-clamp-3" : "line-clamp-2",
                )}
              >
                {product.name}
              </span>
            ) : (
              <TruncatedProductName
                name={product.name}
                lines={2}
                className="font-medium leading-snug"
              />
            )}
            {details.length ? (
              <span className="mt-0.5 block truncate text-[11px] tabular-nums text-muted-foreground">
                {details.join(" · ")}
              </span>
            ) : null}
          </span>
          {hiddenKeys.includes("price") ? (
            <span role="cell" />
          ) : (
            <span role="cell" className="text-right tabular-nums">
              <span className="block font-semibold">{price}</span>
              <span className="block text-[11px] text-muted-foreground">{unit}</span>
            </span>
          )}
        </>
      ) : (
        <>
          <span role="cell" className="truncate text-[0.92em] tabular-nums text-muted-foreground">
            {product.sku}
          </span>
          <span role="cell" className="flex min-w-0">
            <TruncatedProductName name={product.name} className="font-medium" />
          </span>
          <span role="cell" className="text-right font-semibold tabular-nums">
            {price}
          </span>
          <span role="cell" className="text-right tabular-nums text-muted-foreground">
            {pdv}
          </span>
        </>
      )}
      {mark}
    </div>
  );
});
