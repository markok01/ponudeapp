"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence } from "motion/react";
import { toast } from "sonner";
import { DiscountPad, discountText } from "@/components/quotes/discount-pad";
import { HoldDeleteButton } from "@/components/ui/action-buttons";
import { InfoHint } from "@/components/ui/info-hint";
import { TruncatedProductName } from "@/components/ui/product-name-tooltip";
import { useTranslations } from "@/lib/i18n/locale-provider";
import type { QuoteLineDraft } from "@/types";
import { type Currency } from "@/lib/currency";
import { formatCurrency } from "@/utils/format";
import {
  quoteLineGrossAfterDiscount,
  quoteLineNetAfterDiscount,
} from "@/utils/prices";

interface QuoteLineCardsProps {
  lines: QuoteLineDraft[];
  currency: Currency;
  activeProductId: number | null;
  /** Da li je na telefonu otvoren tab sa stavkama. */
  visible: boolean;
  onDiscounts: (discounts: Record<number, number>) => void;
  onRemove: (productId: number) => void;
}

/** Stavke ponude na telefonu i tabletu, sa tastaturom za brzo unošenje rabata. */
export function QuoteLineCards({
  lines,
  currency,
  activeProductId,
  visible,
  onDiscounts,
  onRemove,
}: QuoteLineCardsProps) {
  const t = useTranslations();
  const listRef = useRef<HTMLDivElement>(null);
  const padRef = useRef<HTMLDivElement>(null);
  const frameTop = useRef<number | null>(null);
  const [padId, setPadId] = useState<number | null>(null);
  if (padId !== null && !visible) setPadId(null);

  const padIndex = lines.findIndex((line) => line.product.id === padId);
  const open = visible && padIndex >= 0;

  function show(productId: number | null) {
    frameTop.current =
      listRef.current?.closest(".qw-frame")?.getBoundingClientRect().top ?? null;
    if (padId === null && productId !== null) toast.dismiss();
    if (productId === null)
      listRef.current
        ?.querySelector<HTMLElement>(`[data-line="${padId}"] .qw-rabat`)
        ?.focus({ preventScroll: true });
    setPadId(productId);
  }

  function applyToAll(discount: number) {
    const before = Object.fromEntries(
      lines.map((line) => [line.product.id, line.discount_percent]),
    );
    onDiscounts(Object.fromEntries(lines.map((line) => [line.product.id, discount])));
    show(null);
    toast.message(t("quotes.discountAllDone", { value: discountText(discount) }), {
      description: t("common.productsCount", { count: lines.length }),
      action: { label: t("common.undo"), onClick: () => onDiscounts(before) },
    });
  }

  // Stavka na kojoj se unosi stoji na sredini onoga što se vidi iznad tastature.
  useLayoutEffect(() => {
    const list = listRef.current;
    const scroller = list?.closest<HTMLElement>(".qw-scroll");
    const frame = list?.closest<HTMLElement>(".qw-frame");
    if (!list || !scroller || !frame) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (open && padRef.current) {
      const box = scroller.getBoundingClientRect();
      const padTop = window.innerHeight - padRef.current.offsetHeight;
      list.style.paddingBottom = `${Math.max(0, box.bottom - padTop) + 12}px`;
      const row = list.querySelector(`[data-line="${padId}"]`)?.getBoundingClientRect();
      if (row) {
        const head = list.querySelector<HTMLElement>(".qw-lines__head")?.offsetHeight ?? 0;
        const middle = (box.top + head + Math.min(box.bottom, padTop)) / 2;
        scroller.scrollTo({
          top: scroller.scrollTop + row.top + row.height / 2 - middle,
          behavior: still ? "auto" : "smooth",
        });
      }
    } else {
      list.style.paddingBottom = "";
    }

    // Polja iznad se sklone dok se unosi rabat; spisak dođe na njihovo mesto klizeći.
    const from = frameTop.current;
    frameTop.current = null;
    const shift = from === null ? 0 : from - frame.getBoundingClientRect().top;
    if (shift && !still)
      frame.animate([{ transform: `translateY(${shift}px)` }, { transform: "none" }], {
        duration: 320,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
      });
  }, [open, padId]);

  return (
    <div ref={listRef} className="qw-lines lg:hidden" data-pad={open || undefined}>
      <div className="qw-lines__head">
        <span>{t("quotes.name")}</span>
        <span className="inline-flex items-center gap-1">
          {t("quotes.discount")}
          <InfoHint text={t("help.discount")} label={t("help.aria")} />
        </span>
      </div>
      {lines.map(({ product, discount_percent: discount }) => {
        const current = open ? padId === product.id : activeProductId === product.id;
        return (
          <article
            key={product.id}
            data-line={product.id}
            data-active={current || undefined}
            className="qw-line"
          >
            <div className="min-w-0 flex-1">
              <TruncatedProductName
                name={product.name}
                lines={2}
                className="text-[14px] font-medium leading-snug"
              />
              <p className="mt-0.5 text-[13px] font-semibold tabular-nums">
                {formatCurrency(quoteLineNetAfterDiscount(product.price, discount, 1), currency)}
              </p>
              <p className="text-[11px] leading-4 tabular-nums text-muted-foreground">
                {product.sku} · {t("quotes.incVat")}{" "}
                {formatCurrency(
                  quoteLineGrossAfterDiscount(product.price, discount, product.pdv_percent, 1),
                  currency,
                )}
              </p>
            </div>
            <button
              type="button"
              className="qw-rabat"
              aria-label={`${t("quotes.discount")}: ${product.name}, ${discountText(discount)} %`}
              aria-expanded={open && current}
              data-set={discount !== 0 || undefined}
              data-invalid={discount < 0 || discount > 100 || undefined}
              onClick={() => show(open && current ? null : product.id)}
            >
              {discount ? `${discountText(discount)} %` : "%"}
            </button>
            <HoldDeleteButton
              iconOnly
              className="ui-bare-delete"
              label={`${t("buttons.holdRemove")}: ${product.name}`}
              confirmedLabel={t("buttons.removed")}
              onSettled={() => onRemove(product.id)}
            />
          </article>
        );
      })}

      <AnimatePresence>
        {open ? (
          <DiscountPad
            key="pad"
            line={lines[padIndex]}
            index={padIndex}
            count={lines.length}
            currency={currency}
            padRef={padRef}
            onChange={(discount) => onDiscounts({ [lines[padIndex].product.id]: discount })}
            onMove={(step) => {
              const next = lines[padIndex + step];
              if (next || step === 1) show(next?.product.id ?? null);
            }}
            onAll={applyToAll}
            onClose={() => show(null)}
          />
        ) : null}
      </AnimatePresence>
    </div>
  );
}
