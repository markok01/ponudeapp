"use client";

import { useEffect, useMemo } from "react";
import { QuoteDiscountInput } from "@/components/quotes/quote-discount-input";
import { useQuoteWorkspaceLayout } from "@/components/quotes/quote-workspace-layout-context";
import { ResizableColumnHead } from "@/components/quotes/resizable-column-head";
import { RowGlide } from "@/components/ui/row-glide";
import { HoldDeleteButton } from "@/components/ui/action-buttons";
import { Hint } from "@/components/ui/hint";
import { TruncatedProductName } from "@/components/ui/product-name-tooltip";
import { useContainerWidth } from "@/hooks/use-container-width";
import { useTranslations } from "@/lib/i18n/locale-provider";
import {
  gridTemplate,
  rowFontPx,
  textWidthPx,
  type QuoteColumnKey,
} from "@/lib/quote-workspace-layout";
import type { QuoteLineDraft } from "@/types";
import { formatPriceHorecaAmount } from "@/utils/catalog-display";
import { quoteLineNetAfterDiscount, unitPriceWithPdv } from "@/utils/prices";
import { handleDiscountInputKeyDown } from "@/utils/quote-line-discount-nav";

interface QuoteLinesTableProps {
  lines: QuoteLineDraft[];
  activeProductId: number | null;
  discountInputValue: (productId: number, stored: number) => string;
  onDiscountChange: (productId: number, raw: string) => void;
  onDiscountBlur: (productId: number) => void;
  onRemove: (productId: number) => void;
}

const DELETE_COL = 30;

export function QuoteLinesTable({
  lines,
  activeProductId,
  discountInputValue,
  onDiscountChange,
  onDiscountBlur,
  onRemove,
}: QuoteLinesTableProps) {
  const t = useTranslations();
  const { layout, resizeQuoteCol, isPanelResizing, quotePanelWidth, setQuotePanelWidth } =
    useQuoteWorkspaceLayout();
  const { ref, width } = useContainerWidth<HTMLDivElement>({ observe: !isPanelResizing });

  useEffect(() => {
    setQuotePanelWidth(width);
  }, [width, setQuotePanelWidth]);

  const rowH = layout.rowHeightPx;
  const fontPx = rowFontPx(rowH);
  const productIds = useMemo(() => lines.map((line) => line.product.id), [lines]);
  const rows = useMemo(
    () =>
      lines.map((line) => ({
        line,
        exVat: formatPriceHorecaAmount(line.product.price),
        incVat: formatPriceHorecaAmount(
          unitPriceWithPdv(line.product.price, line.product.pdv_percent),
        ),
        total: formatPriceHorecaAmount(
          quoteLineNetAfterDiscount(line.product.price, line.discount_percent, 1),
        ),
      })),
    [lines],
  );

  const cols = layout.quoteCols;
  const widths: Record<QuoteColumnKey, number> = {
    sku: Math.max(
      cols.sku,
      Math.min(130, textWidthPx(rows.map((r) => r.line.product.sku), fontPx - 1)),
    ),
    exVat: Math.max(cols.exVat, textWidthPx(rows.map((r) => r.exVat), fontPx)),
    incVat: Math.max(cols.incVat, textWidthPx(rows.map((r) => r.incVat), fontPx)),
    discount: cols.discount,
    total: Math.max(cols.total, textWidthPx(rows.map((r) => r.total), fontPx)),
  };
  const template = (withIncVat: boolean) =>
    gridTemplate([
      widths.sku,
      null,
      widths.exVat,
      ...(withIncVat ? [widths.incVat] : []),
      widths.discount,
      widths.total,
      DELETE_COL,
    ]);
  const full = template(true);
  // Kad je polje usko, prvo se sklanja „Sa PDV“, pa tek onda tabela klizi u stranu.
  const showIncVat = quotePanelWidth <= 0 || quotePanelWidth >= full.minWidth;
  const { columns, minWidth } = showIncVat ? full : template(false);

  /** Naziv se rasteže, pa ivica desno od njega menja širinu kolone koja sledi. */
  const widenNext = (key: QuoteColumnKey) => (d: number) => resizeQuoteCol(key, widths[key], -d);

  return (
    <div
      ref={ref}
      role="table"
      aria-label={t("quotes.linesTitle")}
      data-page-list=""
      className="qw-scroll"
      style={{ "--qw-cols": columns, fontSize: fontPx } as React.CSSProperties}
    >
      <RowGlide resetKey={productIds.length} minWidth={minWidth}>
        <div role="row" className="qw-row qw-row--head">
          <ResizableColumnHead onResize={(d) => resizeQuoteCol("sku", widths.sku, d)}>
            <span className="qw-cap">{t("catalog.sku")}</span>
          </ResizableColumnHead>
          <ResizableColumnHead onResize={widenNext("exVat")}>{t("quotes.name")}</ResizableColumnHead>
          <ResizableColumnHead
            align="right"
            onResize={widenNext(showIncVat ? "incVat" : "discount")}
          >
            <Hint side="bottom" text={t("help.pdv")}>
              {t("quotes.exVat")}
            </Hint>
          </ResizableColumnHead>
          {showIncVat ? (
            <ResizableColumnHead align="right" onResize={widenNext("discount")}>
              {t("quotes.incVat")}
            </ResizableColumnHead>
          ) : null}
          <ResizableColumnHead align="center" onResize={widenNext("total")}>
            <Hint side="bottom" text={t("help.discount")}>
              {t("quotes.discount")}
            </Hint>
          </ResizableColumnHead>
          <ResizableColumnHead align="right">{t("common.total")}</ResizableColumnHead>
        </div>
        {rows.map(({ line, exVat, incVat, total }) => {
          const id = line.product.id;
          return (
            <div
              key={id}
              role="row"
              data-glide-row
              data-active={activeProductId === id || undefined}
              className="qw-row qw-row--line"
              style={{ minHeight: rowH + 6 }}
            >
              <span
                role="cell"
                className="truncate text-[0.92em] tabular-nums text-muted-foreground"
              >
                {line.product.sku}
              </span>
              <span role="cell" className="flex min-w-0">
                <TruncatedProductName name={line.product.name} className="font-medium" />
              </span>
              <span role="cell" className="text-right tabular-nums">
                {exVat}
              </span>
              {showIncVat ? (
                <span role="cell" className="text-right tabular-nums text-muted-foreground">
                  {incVat}
                </span>
              ) : null}
              <span role="cell" className="min-w-0">
                <QuoteDiscountInput
                  data-quote-discount-input={id}
                  aria-label={`${t("quotes.discountPct")} ${line.product.name}`}
                  invalid={line.discount_percent < 0 || line.discount_percent > 100}
                  style={{ height: Math.min(34, Math.max(24, rowH - 10)) }}
                  value={discountInputValue(id, line.discount_percent)}
                  onChange={(e) => onDiscountChange(id, e.target.value)}
                  onBlur={() => onDiscountBlur(id)}
                  onKeyDown={(e) =>
                    handleDiscountInputKeyDown(e, ref.current, productIds, id, () =>
                      onDiscountBlur(id),
                    )
                  }
                />
              </span>
              <span role="cell" className="text-right font-semibold tabular-nums">
                {total}
              </span>
              <span role="cell">
                <HoldDeleteButton
                  iconOnly
                  label={t("buttons.holdRemove")}
                  confirmedLabel={t("buttons.removed")}
                  className="ui-bare-delete h-[30px] w-[30px]"
                  onSettled={() => onRemove(id)}
                />
              </span>
            </div>
          );
        })}
      </RowGlide>
    </div>
  );
}
