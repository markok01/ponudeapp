"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "@/lib/i18n/locale-provider";
import { cn } from "@/lib/utils";
import type { CatalogColorPalette } from "@/types";

export type PreviewSpot =
  | "companyName"
  | "taxId"
  | "address"
  | "phone"
  | "bankAccount"
  | "logo"
  | "stamp"
  | "brand"
  | "header"
  | "total";

type QuotePreviewProps = {
  companyName: string;
  taxId: string;
  address: string;
  phone: string;
  bankAccount: string;
  logo: string | null;
  stamp: string | null;
  colors: CatalogColorPalette;
  currency: string;
  /** Deo koji se upravo menja. */
  mark: PreviewSpot | null;
  /** Gde uski prikaz stoji dok ništa nije označeno. */
  rest: "top" | "table";
};

const money = new Intl.NumberFormat("sr-RS", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const GROUPS = [
  {
    brand: "FINE & DELI",
    items: [
      { name: "Wellness hleb 500 g", discount: 0, price: 320 },
      { name: "Rolat od piletine 1 kg", discount: 5, price: 3100 },
      { name: "Praška šunka 1 kg", discount: 10, price: 1290 },
    ],
  },
  {
    brand: "KAFA I ČAJ",
    items: [{ name: "Espresso zrno 1 kg", discount: 0, price: 1920 }],
  },
];
const VAT = 1.2;
const net = (item: { price: number; discount: number }) => item.price * (1 - item.discount / 100);
const TOTAL = GROUPS.flatMap((group) => group.items).reduce((sum, item) => sum + net(item) * VAT, 0);

/**
 * Primer ponude sa podacima firme. Raspored, natpisi i boje prate
 * utils/generate-quote-pdf.ts, pa je list uvek beo i na srpskom.
 */
export function QuotePreview({
  companyName,
  taxId,
  address,
  phone,
  bankAccount,
  logo,
  stamp,
  colors,
  currency,
  mark,
  rest,
}: QuotePreviewProps) {
  const t = useTranslations();
  const frameRef = useRef<HTMLDivElement>(null);

  // Na uskom ekranu vidi se samo deo lista: pomeri ga na ono što se menja.
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame || frame.scrollHeight <= frame.clientHeight + 1) return;
    const target = frame.querySelector<HTMLElement>(
      mark ? `[data-spot="${mark}"]` : rest === "table" ? '[data-spot="header"]' : "[data-top]",
    );
    if (!target) return;
    const offset = target.getBoundingClientRect().top - frame.getBoundingClientRect().top;
    const room = mark ? frame.clientHeight * 0.4 : 24;
    frame.scrollTo({
      top: frame.scrollTop + offset - room,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  }, [mark, rest]);

  const spot = (name: PreviewSpot) => ({
    "data-spot": name,
    "data-on": mark === name ? "" : undefined,
  });

  const line = (name: PreviewSpot, value: string, prefix: string, label: string) => {
    const text = value.trim();
    if (!text && mark !== name) return null;
    return (
      <div>
        <span {...spot(name)} className={cn("qp-mark", !text && "opacity-60")}>
          {prefix}
          {text || label}
        </span>
      </div>
    );
  };

  return (
    <figure className="xl:sticky xl:top-3">
      <div ref={frameRef} className="qp-frame ui-card ui-card--grow" role="img" aria-label={t("settings.previewLabel")}>
        <div className="qp-paper" aria-hidden data-top>
          <div className="flex justify-between gap-[2em]">
            <div className="grid min-w-0 content-start justify-items-start gap-[1em]">
              {logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  {...spot("logo")}
                  src={logo}
                  alt=""
                  className="qp-box max-h-[5.2em] max-w-[11.4em] object-contain"
                />
              ) : mark === "logo" ? (
                <div {...spot("logo")} className="qp-box qp-empty h-[5.2em] w-[11.4em]">
                  Logo
                </div>
              ) : null}
              <div className="max-w-[21em] break-words text-[#64748b]">
                {line("taxId", taxId, "PIB: ", "")}
                {line("address", address, "", t("settings.address"))}
                {line("phone", phone, "", t("settings.phone"))}
                {line("bankAccount", bankAccount, "Žiro: ", "")}
              </div>
              {stamp ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  {...spot("stamp")}
                  src={stamp}
                  alt=""
                  className="qp-box max-h-[5.2em] max-w-[5.2em] object-contain"
                />
              ) : mark === "stamp" ? (
                <div {...spot("stamp")} className="qp-box qp-empty h-[5.2em] w-[5.2em]">
                  {t("settings.stampTitle")}
                </div>
              ) : null}
            </div>
            <div className="shrink-0 text-right text-[1.1em] text-[#64748b]">
              <div className="ml-auto max-w-[17em] break-words">
                <span {...spot("companyName")} className="qp-mark">
                  {companyName.trim() || "PonudeApp"}
                </span>
              </div>
              <div className="text-[2.3em] font-bold leading-[1.5] tracking-[-0.02em] text-[#0f172a]">
                PONUDA
              </div>
              <div>Datum: 15. 1. 2027.</div>
              <div>Broj: PON-2027-0001</div>
              <div>Važi do: 30. 1. 2027.</div>
            </div>
          </div>

          <div className="mb-[1.4em] mt-[1.6em] border-t border-[#e2e8f0] pt-[1.2em]">
            <div className="font-bold">Kupac</div>
            <div className="text-[1.15em]">Restoran Primer</div>
          </div>

          <table className="w-full border-collapse tabular-nums">
            <thead>
              <tr
                {...spot("header")}
                className="qp-area"
                style={{ background: colors.headerBg, color: colors.headerText }}
              >
                <th>Naziv artikla</th>
                <th>Rabat</th>
                <th>Bez PDV</th>
                <th>Sa PDV</th>
              </tr>
            </thead>
            {GROUPS.map((group, index) => (
              <tbody key={group.brand}>
                <tr
                  {...(index === 0 ? spot("brand") : { "data-on": mark === "brand" ? "" : undefined })}
                  className="qp-area"
                  style={{ background: colors.brandBg, color: colors.brandText }}
                >
                  <td colSpan={4} className="qp-brand">
                    {group.brand}
                  </td>
                </tr>
                {group.items.map((item) => (
                  <tr key={item.name}>
                    <td>{item.name}</td>
                    <td>{item.discount ? `${item.discount} %` : "—"}</td>
                    <td className="font-semibold">
                      {money.format(net(item))} {currency}
                    </td>
                    <td>
                      {money.format(net(item) * VAT)} {currency}
                    </td>
                  </tr>
                ))}
              </tbody>
            ))}
          </table>

          <div
            {...spot("total")}
            className="qp-area ml-auto mt-[1.8em] flex w-max items-center gap-[2em] rounded-[0.5em] border border-[#e2e8f0] bg-[#f8fafc] px-[1.2em] py-[1.1em] font-bold"
          >
            <span>UKUPNO SA PDV</span>
            <span className="text-[1.35em] tabular-nums" style={{ color: colors.priceTotal }}>
              {money.format(TOTAL)} {currency}
            </span>
          </div>
        </div>
      </div>
      <figcaption className="mt-3 text-center text-[13px] text-muted-foreground max-xl:sr-only">
        {t("settings.previewCaption")}
      </figcaption>
    </figure>
  );
}
