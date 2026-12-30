"use client";

import { useState } from "react";
import { CalendarDays, Check, Coins, StickyNote, type LucideIcon } from "lucide-react";
import { Hint } from "@/components/ui/hint";
import { MonthPicker } from "@/components/ui/month-picker";
import { Popover } from "@/components/ui/popover";
import { CURRENCIES, type Currency } from "@/lib/currency";
import { useTranslations } from "@/lib/i18n/locale-provider";
import { formatDay } from "@/utils/format";

export type QuoteTermsProps = {
  validUntil: string;
  setValidUntil: (v: string) => void;
  currency: Currency;
  setCurrency: (v: Currency) => void;
  note: string;
  setNote: (v: string) => void;
};

/** Rok važenja, valuta i napomena kao dugmad u zaglavlju stavki. */
export function QuoteTerms({
  validUntil,
  setValidUntil,
  currency,
  setCurrency,
  note,
  setNote,
}: QuoteTermsProps) {
  const t = useTranslations();
  const written = note.trim();

  return (
    <div className="qw-terms">
      <Term
        icon={CalendarDays}
        name={t("quotes.validUntil")}
        value={validUntil ? t("quotes.until", { date: formatDay(validUntil) }) : ""}
        help={t("help.validUntil")}
      >
        {(close) => (
          <MonthPicker
            value={validUntil}
            onChange={(next) => {
              setValidUntil(next);
              close();
            }}
          />
        )}
      </Term>
      <Term
        icon={Coins}
        name={t("quotes.currency")}
        value={currency}
        help={t("help.currency")}
        panelClassName="w-56"
        always
      >
        {(close) =>
          CURRENCIES.map((code) => (
            <button
              key={code}
              type="button"
              className="ui-item"
              aria-current={code === currency}
              onClick={() => {
                setCurrency(code);
                close();
              }}
            >
              <span className="flex-1">{t(`currency.${code}`)}</span>
              {code === currency ? <Check className="h-4 w-4 shrink-0" aria-hidden /> : null}
            </button>
          ))
        }
      </Term>
      <Term
        icon={StickyNote}
        name={t("quotes.noteShort")}
        value={written}
        help={t("quotes.noteInline")}
      >
        {(close) => <NoteField note={note} setNote={setNote} onDone={close} />}
      </Term>
    </div>
  );
}

function Term({
  icon: Icon,
  name,
  value,
  help,
  always,
  panelClassName = "max-sm:w-full",
  children,
}: {
  icon: LucideIcon;
  name: string;
  /** Ono što je izabrano; dok je prazno, na dugmetu piše njegovo ime. */
  value: string;
  help: string;
  /** Natpis je toliko kratak da staje i u uzak panel. */
  always?: boolean;
  panelClassName?: string;
  children: (close: () => void) => React.ReactNode;
}) {
  return (
    <Popover
      label={name}
      align="end"
      className="qw-term"
      panelClassName={panelClassName}
      trigger={(props) => (
        <Hint tap={false} text={help} className="block">
          <button
            {...props}
            aria-label={value ? `${name}: ${value}` : name}
            className="qw-pill qw-term__btn"
            data-set={(value && !always) || undefined}
            data-always={always}
          >
            <Icon className="h-4 w-4 shrink-0" strokeWidth={1.7} aria-hidden />
            <span className="qw-term__text">{value || name}</span>
          </button>
        </Hint>
      )}
    >
      {children}
    </Popover>
  );
}

function NoteField({
  note,
  setNote,
  onDone,
}: {
  note: string;
  setNote: (v: string) => void;
  onDone: () => void;
}) {
  const t = useTranslations();
  const [start] = useState(note.length);
  return (
    <textarea
      id="note"
      data-autofocus
      rows={4}
      value={note}
      aria-label={t("quotes.notePdf")}
      placeholder={t("quotes.noteInline")}
      onFocus={(event) => event.currentTarget.setSelectionRange(start, start)}
      /* Napomena je jedan red u PDF-u, pa Enter završava upis. */
      onChange={(event) => setNote(event.target.value.replace(/\s*\n\s*/g, " "))}
      onKeyDown={(event) => {
        if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
        event.preventDefault();
        onDone();
      }}
      className="block w-full resize-none rounded-xl bg-[var(--ui-fill)] px-3 py-2.5 text-base leading-6 outline-none placeholder:text-muted-foreground sm:text-sm sm:leading-5"
    />
  );
}
