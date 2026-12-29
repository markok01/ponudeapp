"use client";

import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { CalendarDays, Coins, StickyNote } from "lucide-react";
import { MenuButton } from "@/components/layout/menu-button";
import { CustomerTitleField } from "@/components/quotes/customer-title-field";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { CurrencySelect } from "@/components/ui/currency-select";
import { InfoHint } from "@/components/ui/info-hint";
import { type Currency } from "@/lib/currency";
import { useTranslations } from "@/lib/i18n/locale-provider";
import { cn } from "@/lib/utils";
import type { Customer } from "@/types";

type QuoteWorkspaceMetaProps = {
  /** „Ponuda za“ ili broj ponude koja se menja. */
  prefix: React.ReactNode;
  customerName: string;
  setCustomerName: (v: string) => void;
  customerId: number | null;
  setCustomerId: (v: number | null) => void;
  customers: Customer[];
  validUntil: string;
  setValidUntil: (v: string) => void;
  currency: Currency;
  setCurrency: (v: Currency) => void;
  note: string;
  setNote: (v: string) => void;
};

export function QuoteWorkspaceMeta({
  prefix,
  customerName,
  setCustomerName,
  customerId,
  setCustomerId,
  customers,
  validUntil,
  setValidUntil,
  currency,
  setCurrency,
  note,
  setNote,
}: QuoteWorkspaceMetaProps) {
  const t = useTranslations();
  /** Telefon: napomena je sklopljena u dugme dok ne zatreba. */
  const [noteOpen, setNoteOpen] = useState(false);
  const noteRef = useRef<HTMLInputElement>(null);

  return (
    <div className="relative z-20 shrink-0">
      <div className="flex items-center gap-2.5 lg:h-13 lg:pl-2">
        <MenuButton className="lg:hidden" />
        <div className="flex min-w-0 flex-1 flex-col lg:flex-row lg:items-center lg:gap-2.5 lg:text-[30px] lg:leading-10 lg:tracking-[-0.03em]">
          <span className="shrink-0 text-[12px] font-medium leading-4 text-muted-foreground lg:text-[length:inherit] lg:leading-[inherit]">
            {prefix}
          </span>
          <div className="min-w-0 text-[20px] font-semibold leading-7 tracking-[-0.02em] lg:text-[length:inherit] lg:leading-[inherit] lg:tracking-[inherit]">
            <CustomerTitleField
              customers={customers}
              customerId={customerId}
              name={customerName}
              onChange={(nextName, nextId) => {
                setCustomerName(nextName);
                setCustomerId(nextId);
              }}
            />
          </div>
        </div>
        <ThemeToggle />
      </div>

      <div className="qw-meta-fields mt-3 flex flex-wrap gap-1.5 lg:mt-2 lg:gap-2 lg:pl-2">
        <div className="qw-chip qw-chip--date" data-empty={!validUntil || undefined}>
          <CalendarDays className="qw-chip__icon" aria-hidden />
          <label
            htmlFor="valid-until"
            className={cn("text-muted-foreground", validUntil && "max-sm:sr-only")}
          >
            {t("quotes.validUntil")}
          </label>
          <input
            id="valid-until"
            type="date"
            value={validUntil}
            onChange={(e) => setValidUntil(e.target.value)}
            className={cn(
              "min-w-0 bg-transparent outline-none dark:[color-scheme:dark]",
              !validUntil && "text-muted-foreground",
            )}
          />
          <InfoHint side="bottom" text={t("help.validUntil")} label={t("help.aria")} />
        </div>
        <div className="qw-chip">
          <Coins className="qw-chip__icon max-sm:hidden" aria-hidden />
          <label htmlFor="quote-currency" className="text-muted-foreground max-sm:sr-only">
            {t("quotes.currency")}
          </label>
          <CurrencySelect
            id="quote-currency"
            value={currency}
            onChange={setCurrency}
            className="h-full w-auto gap-1.5 border-0 bg-transparent p-0 text-[13px] font-medium sm:text-[13px]"
          />
          <InfoHint side="bottom" text={t("help.currency")} label={t("help.aria")} />
        </div>
        <button
          type="button"
          aria-expanded={noteOpen}
          aria-controls="quote-note"
          aria-label={t("quotes.notePdf")}
          onClick={() => {
            // Odmah, da iPhone otvori tastaturu uz isti dodir.
            flushSync(() => setNoteOpen(!noteOpen));
            if (!noteOpen) noteRef.current?.focus();
          }}
          className="qw-chip qw-chip--icon sm:hidden!"
          data-set={note.trim() ? true : undefined}
        >
          <StickyNote className="qw-chip__icon" aria-hidden />
        </button>
        <label
          id="quote-note"
          className={cn(
            "qw-chip min-w-40 flex-1 cursor-text max-sm:basis-full lg:max-w-[26rem]",
            !noteOpen && "max-sm:hidden!",
          )}
        >
          <StickyNote className="qw-chip__icon" aria-hidden />
          <input
            id="note"
            ref={noteRef}
            aria-label={t("quotes.notePdf")}
            placeholder={t("quotes.noteInline")}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full min-w-0 bg-transparent outline-none placeholder:font-normal placeholder:text-muted-foreground"
          />
        </label>
      </div>
    </div>
  );
}
