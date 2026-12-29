"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { useTranslations } from "@/lib/i18n/locale-provider";
import { resolveCatalogThemeFromSettings } from "@/lib/catalog-theme";
import type { AppSettings, CatalogColorPalette, QuoteWithItems } from "@/types";
import { formatDate, formatDay } from "@/utils/format";
import { getQuoteLabel } from "@/utils/format-quote-number";
import {
  formatPdfDiscount,
  formatPdfMoney,
  groupQuoteItemsByBrand,
  pdfMeasureUnit,
} from "@/utils/quote-document";
import {
  quoteLineGrossAfterDiscount,
  quoteLineNetAfterDiscount,
  sumQuoteGross,
  sumQuoteNet,
} from "@/utils/prices";
import "./quote-document-preview.css";

export type PreviewPart = "unit" | "discount" | "total";

type PreviewProps = {
  quote: QuoteWithItems;
  settings: AppSettings;
  format: "pdf" | "excel";
  show: Record<PreviewPart, boolean>;
  /** Deo koji je upravo uključen ili isključen. */
  changed: PreviewPart | null;
};

/**
 * Ponuda kako će izgledati u fajlu. Raspored i natpisi prate utils/generate-quote-pdf.ts
 * i utils/export-excel.ts, pa je list uvek beo i na srpskom.
 */
export function QuoteDocumentPreview({ quote, settings, format, show, changed }: PreviewProps) {
  const t = useTranslations();
  const frameRef = useRef<HTMLDivElement>(null);
  const { unit, discount, total } = show;

  // Promenjeni deo može biti van vidnog polja kad ponuda ima mnogo stavki.
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame || !changed) return;
    const target = frame.querySelector<HTMLElement>(
      changed === "total" ? "[data-part='end']" : "[data-part='head']",
    );
    if (!target) return;
    const box = frame.getBoundingClientRect();
    const at = target.getBoundingClientRect();
    if (at.top >= box.top && at.bottom <= box.bottom) return;
    frame.scrollTo({
      top:
        changed === "total"
          ? frame.scrollHeight
          : frame.scrollTop + at.top - box.top - 24,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  }, [changed, unit, discount, total]);

  const colors = resolveCatalogThemeFromSettings(settings);

  return (
    <div
      ref={frameRef}
      className="qx-well"
      role="region"
      aria-label={t("quotes.previewLabel")}
      tabIndex={0}
    >
      <div className="qp-frame qx-sheet">
        {format === "pdf" ? (
          <PdfSheet quote={quote} settings={settings} colors={colors} show={show} changed={changed} />
        ) : (
          <ExcelSheet quote={quote} colors={colors} discount={discount} changed={changed} />
        )}
      </div>
    </div>
  );
}

function PdfSheet({
  quote,
  settings,
  colors,
  show,
  changed,
}: {
  quote: QuoteWithItems;
  settings: AppSettings;
  colors: CatalogColorPalette;
  show: Record<PreviewPart, boolean>;
  changed: PreviewPart | null;
}) {
  const columns = 3 + Number(show.unit) + Number(show.discount);
  const flash = (part: PreviewPart) => (changed === part ? "qx-mid qx-flash" : "qx-mid");
  const company = [
    settings.taxId.trim() ? `PIB: ${settings.taxId.trim()}` : "",
    settings.address.trim(),
    settings.phone.trim(),
    settings.bankAccount.trim() ? `Žiro: ${settings.bankAccount.trim()}` : "",
  ].filter(Boolean);

  return (
    <div className="qp-paper qx-paper">
      <div className="flex justify-between gap-[2em]">
        <div className="grid min-w-0 content-start justify-items-start gap-[1em]">
          {settings.logoDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={settings.logoDataUrl}
              alt=""
              className="max-h-[5.2em] max-w-[11.4em] object-contain"
            />
          ) : null}
          <div className="max-w-[21em] break-words text-[#64748b]">
            {company.map((line) => (
              <div key={line}>{line}</div>
            ))}
          </div>
          {settings.stampDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={settings.stampDataUrl}
              alt=""
              className="max-h-[5.2em] max-w-[5.2em] object-contain"
            />
          ) : null}
        </div>
        <div className="shrink-0 text-right text-[1.1em] text-[#64748b]">
          <div className="ml-auto max-w-[17em] break-words">
            {settings.companyName.trim() ||
              process.env.NEXT_PUBLIC_COMPANY_NAME?.trim() ||
              "PonudeApp"}
          </div>
          <div className="text-[2.3em] font-bold leading-[1.5] tracking-[-0.02em] text-[#0f172a]">
            PONUDA
          </div>
          <div>Datum: {formatDate(quote.created_at)}</div>
          <div>Broj: {getQuoteLabel(quote)}</div>
          {quote.valid_until ? <div>Važi do: {formatDay(quote.valid_until)}</div> : null}
        </div>
      </div>

      <div className="mb-[1.4em] mt-[1.6em] border-t border-[#e2e8f0] pt-[1.2em]">
        <div className="font-bold">Kupac</div>
        <div className="max-w-[55%] break-words text-[1.15em]">{quote.customer_name}</div>
      </div>

      <table className="w-full border-collapse tabular-nums">
        <thead>
          <tr data-part="head" style={{ background: colors.headerBg, color: colors.headerText }}>
            <th>Naziv artikla</th>
            {show.unit ? <th className={flash("unit")}>M.j.</th> : null}
            {show.discount ? <th className={flash("discount")}>Rabat</th> : null}
            <th>Bez PDV</th>
            <th>Sa PDV</th>
          </tr>
        </thead>
        {groupQuoteItemsByBrand(quote.items).map((group, index) => (
          <tbody key={index}>
            <tr style={{ background: colors.brandBg, color: colors.brandText }}>
              <td colSpan={columns} className="qp-brand">
                {group.label.toUpperCase()}
              </td>
            </tr>
            {group.items.map((item) => {
              const qty = item.qty || 1;
              return (
                <tr key={item.id}>
                  <td>{qty > 1 ? `${item.name} (${qty} kom)` : item.name}</td>
                  {show.unit ? <td className={flash("unit")}>{pdfMeasureUnit(item)}</td> : null}
                  {show.discount ? (
                    <td className={flash("discount")}>{formatPdfDiscount(item.discount_percent)}</td>
                  ) : null}
                  <td className="font-semibold">
                    {formatPdfMoney(
                      quoteLineNetAfterDiscount(item.unit_price, item.discount_percent, qty),
                      quote.currency,
                    )}
                  </td>
                  <td>
                    {formatPdfMoney(
                      quoteLineGrossAfterDiscount(
                        item.unit_price,
                        item.discount_percent,
                        item.pdv_percent,
                        qty,
                      ),
                      quote.currency,
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        ))}
      </table>

      {show.total ? (
        <div
          data-flash={changed === "total" || undefined}
          className="qx-total ml-auto mt-[1.8em] flex w-max items-center gap-[2em] rounded-[0.5em] border border-[#e2e8f0] bg-[#f8fafc] px-[1.2em] py-[1.1em] font-bold"
        >
          <span>UKUPNO SA PDV</span>
          <span className="text-[1.35em] tabular-nums" style={{ color: colors.priceTotal }}>
            {formatPdfMoney(sumQuoteGross(quote.items), quote.currency)}
          </span>
        </div>
      ) : null}
      {quote.note?.trim() ? (
        <p className="mt-[2em] max-w-[65%] whitespace-pre-line break-words text-[0.95em] text-[#64748b]">
          {quote.note.trim()}
        </p>
      ) : null}
      <div data-part="end" />
    </div>
  );
}

function ExcelSheet({
  quote,
  colors,
  discount,
  changed,
}: {
  quote: QuoteWithItems;
  colors: CatalogColorPalette;
  discount: boolean;
  changed: PreviewPart | null;
}) {
  const flash = changed === "discount" ? "qx-flash" : undefined;
  const money = (value: number) => formatPdfMoney(value, quote.currency);
  const letters = "ABCDEFG".slice(0, discount ? 7 : 6).split("");
  const meta = [
    ["Kupac:", quote.customer_name],
    ["Datum:", formatDay(quote.created_at)],
    ["Broj:", getQuoteLabel(quote)],
    quote.valid_until ? ["Važi do:", formatDay(quote.valid_until)] : null,
    quote.note ? ["Napomena:", quote.note] : null,
  ].filter((row): row is string[] => row !== null);
  const head: CSSProperties = { background: colors.headerBg, color: colors.headerText };

  return (
    <div className="qp-paper qx-excel">
      <table className="border-collapse tabular-nums">
        <thead>
          <tr className="qx-letters">
            {letters.map((letter) => (
              <th key={letter}>{letter}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <td colSpan={letters.length} className="text-[1.5em]">
              Ponuda
            </td>
          </tr>
          {meta.map(([label, value]) => (
            <tr key={label}>
              <td>{label}</td>
              <td colSpan={letters.length - 1} className="qx-left">
                {value}
              </td>
            </tr>
          ))}
          {discount ? (
            <tr>
              <td colSpan={letters.length} className="qx-name italic text-[#667085]">
                Izmenite količinu, cenu ili rabat % — iznosi i ukupno se računaju automatski.
              </td>
            </tr>
          ) : null}
          <tr data-part="head" className="font-semibold">
            <td style={head}>Šifra</td>
            <td style={head} className="qx-left">
              Proizvod
            </td>
            <td style={head}>Količina</td>
            <td style={head}>Cena / jm</td>
            {discount ? (
              <td style={head} className={flash}>
                Rabat %
              </td>
            ) : null}
            <td style={head}>Bez PDV (linija)</td>
            <td style={head}>Sa PDV (linija)</td>
          </tr>
          {quote.items.map((item) => {
            const qty = item.qty || 1;
            return (
              <tr key={item.id}>
                <td>{item.sku}</td>
                <td className="qx-left qx-name">{item.name}</td>
                <td>{qty}</td>
                <td style={{ color: colors.price }}>{money(item.unit_price)}</td>
                {discount ? (
                  <td className={flash}>{(item.discount_percent ?? 0).toFixed(2).replace(".", ",")}</td>
                ) : null}
                <td>{money(quoteLineNetAfterDiscount(item.unit_price, item.discount_percent, qty))}</td>
                <td style={{ color: colors.price }}>
                  {money(
                    quoteLineGrossAfterDiscount(
                      item.unit_price,
                      item.discount_percent,
                      item.pdv_percent,
                      qty,
                    ),
                  )}
                </td>
              </tr>
            );
          })}
          <tr className="font-bold">
            <td colSpan={letters.length - 2}>
              <span className="block text-right">UKUPNO</span>
            </td>
            <td>{money(sumQuoteNet(quote.items))}</td>
            <td style={{ color: colors.priceTotal }}>{money(sumQuoteGross(quote.items))}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
