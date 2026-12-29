"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { Delete } from "lucide-react";
import { motion, useDragControls, useReducedMotion } from "motion/react";
import { useTranslations } from "@/lib/i18n/locale-provider";
import type { Currency } from "@/lib/currency";
import type { QuoteLineDraft } from "@/types";
import { cn } from "@/lib/utils";
import { formatCurrency } from "@/utils/format";
import { quoteLineNetAfterDiscount } from "@/utils/prices";

const QUICK = [0, 5, 10, 15, 20];

/** 12.5 → "12,5" */
export function discountText(value: number): string {
  return String(value).replace(".", ",");
}

/** Šta piše posle još jednog tastera, ili null ako to nije rabat od 0 do 100 sa dve decimale. */
function typeKey(text: string, key: string): string | null {
  const next = key === "," ? `${text || "0"},` : text === "0" ? key : text + key;
  if (!/^\d{1,3}(,\d{0,2})?$/.test(next)) return null;
  return parse(next) <= 100 ? next : null;
}

function parse(text: string): number {
  return text ? parseFloat(text.replace(",", ".")) : 0;
}

/**
 * Tastatura za rabat na telefonu. Ne pokriva ceo ekran: spisak ostaje živ,
 * a posle svakog brzog procenta sama prelazi na sledeći proizvod.
 */
export function DiscountPad({
  line,
  index,
  count,
  currency,
  padRef,
  onChange,
  onMove,
  onAll,
  onClose,
}: {
  line: QuoteLineDraft;
  index: number;
  count: number;
  currency: Currency;
  padRef: RefObject<HTMLDivElement | null>;
  onChange: (discount: number) => void;
  /** Prelazi na susednu stavku; posle poslednje zatvara. */
  onMove: (step: 1 | -1) => void;
  onAll: (discount: number) => void;
  onClose: () => void;
}) {
  const t = useTranslations();
  const still = useReducedMotion();
  const drag = useDragControls();
  const id = line.product.id;
  const stored = line.discount_percent;
  const last = index === count - 1;

  // Prva cifra na novom proizvodu zamenjuje stari rabat, kao kad je polje označeno.
  const [typed, setTyped] = useState<{ id: number; text: string } | null>(null);
  const text = typed?.id === id ? typed.text : null;
  const shown = text ?? (stored ? discountText(stored) : "");
  const net = (discount: number) =>
    quoteLineNetAfterDiscount(line.product.price, discount, 1);

  function write(next: string | null) {
    if (next === null) return;
    setTyped({ id, text: next });
    onChange(parse(next));
  }
  function move(step: 1 | -1) {
    setTyped(null);
    onMove(step);
  }
  const press = (key: string) => write(typeKey(text ?? "", key));
  const erase = () => write(text === null ? "" : text.slice(0, -1));

  // Tablet sa pravom tastaturom: cifre, Enter i Escape rade isto.
  const onKey = useRef<(event: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    onKey.current = (event) => {
      const target = event.target as HTMLElement;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (target.closest("input, textarea, [role=dialog]:not([data-discount-pad])")) return;
      if (/^\d$/.test(event.key)) press(event.key);
      else if (event.key === "," || event.key === ".") press(",");
      else if (event.key === "Backspace") erase();
      else if (event.key === "Escape") onClose();
      else if (event.key === "Enter" && !target.closest("[data-discount-pad] button"))
        move(event.shiftKey ? -1 : 1);
      else return;
      event.preventDefault();
    };
  });
  useEffect(() => {
    const listen = (event: KeyboardEvent) => onKey.current(event);
    window.addEventListener("keydown", listen);
    padRef.current?.focus({ preventScroll: true });
    return () => window.removeEventListener("keydown", listen);
  }, [padRef]);

  const digit = (key: string, className?: string) => (
    <button key={key} type="button" className={cn("dp-key", className)} onClick={() => press(key)}>
      {key}
    </button>
  );

  return createPortal(
    <motion.div
      ref={padRef}
      data-discount-pad
      role="dialog"
      aria-label={t("quotes.discountPad")}
      tabIndex={-1}
      className="dp"
      initial={still ? { opacity: 0 } : { y: "100%" }}
      animate={still ? { opacity: 1 } : { y: 0 }}
      exit={still ? { opacity: 0 } : { y: "100%" }}
      transition={{ type: "spring", bounce: 0, duration: still ? 0.15 : 0.38 }}
      drag="y"
      dragControls={drag}
      dragListener={false}
      dragConstraints={{ top: 0, bottom: 0 }}
      dragElastic={{ top: 0, bottom: 0.9 }}
      onDragEnd={(_, info) => {
        if (info.offset.y > 70 || info.velocity.y > 500) onClose();
      }}
    >
      <div className="dp-head" onPointerDown={(event) => drag.start(event)}>
        <span className="dp-grip" aria-hidden />
        <div key={id} className="dp-item" aria-live="polite">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-semibold tracking-tight">{line.product.name}</p>
            <p className="truncate text-[12px] leading-5 text-muted-foreground">
              {t("quotes.discountPosition", { index: index + 1, count })}
              {" · "}
              {stored ? (
                <>
                  <s className="opacity-70">{formatCurrency(line.product.price, currency)}</s>{" "}
                  <b className="font-semibold text-foreground">{formatCurrency(net(stored), currency)}</b>
                </>
              ) : (
                formatCurrency(line.product.price, currency)
              )}
            </p>
          </div>
          <p className={cn("dp-value", !shown && "text-muted-foreground")}>
            {shown || "0"}
            <span className="dp-value__unit">%</span>
          </p>
        </div>
        <span className="dp-progress" aria-hidden>
          <span style={{ transform: `scaleX(${(index + 1) / count})` }} />
        </span>
      </div>

      <div className="dp-quick">
        {QUICK.map((value) => (
          <button
            key={value}
            type="button"
            className="dp-chip"
            aria-pressed={value > 0 && stored === value}
            onClick={() => {
              onChange(value);
              move(1);
            }}
          >
            {value ? `${value} %` : t("quotes.discountNone")}
          </button>
        ))}
      </div>

      <div className="dp-keys">
        {["1", "2", "3"].map((key) => digit(key))}
        <button type="button" className="dp-key" aria-label={t("quotes.discountErase")} onClick={erase}>
          <Delete className="h-5 w-5" strokeWidth={1.7} aria-hidden />
        </button>
        {["4", "5", "6"].map((key) => digit(key))}
        <button
          type="button"
          className="dp-key dp-key--text"
          disabled={count < 2}
          onClick={() => onAll(stored)}
        >
          {t("quotes.discountAll")}
        </button>
        {["7", "8", "9"].map((key) => digit(key))}
        <button type="button" className="dp-key dp-key--next" onClick={() => move(1)}>
          {last ? t("quotes.discountDone") : t("quotes.discountNext")}
        </button>
        {digit(",")}
        {digit("0", last ? "col-span-2" : undefined)}
        {last ? null : (
          <button type="button" className="dp-key dp-key--text" onClick={onClose}>
            {t("quotes.discountDone")}
          </button>
        )}
      </div>
    </motion.div>,
    document.body,
  );
}
