"use client";

import { memo, useCallback, useEffect, useRef } from "react";
import Link from "next/link";
import { HoldDeleteButton } from "@/components/ui/action-buttons";
import { RowGlide } from "@/components/ui/row-glide";
import { useGradualCount } from "@/hooks/use-gradual-count";
import { useLocale, useTranslations } from "@/lib/i18n/locale-provider";
import type { Quote } from "@/types";
import { dayHeading, formatAmount, formatCurrency, formatTime } from "@/utils/format";
import { getQuoteLabel } from "@/utils/format-quote-number";
import { QuoteStatusBadge } from "@/components/quotes/quote-status-badge";
import { Hint } from "@/components/ui/hint";

interface QuotesListProps {
  quotes: Quote[];
  /** Odbijen promise vraća kanticu na početak. */
  onDelete: (quote: Quote) => Promise<void>;
  onDeleted: (quote: Quote) => void;
}

function DeleteQuote({
  quote,
  onDelete,
  onDeleted,
}: { quote: Quote } & Pick<QuotesListProps, "onDelete" | "onDeleted">) {
  const t = useTranslations();
  return (
    <HoldDeleteButton
      iconOnly
      duration={1000}
      className="ui-bare-delete"
      label={`${t("buttons.holdDelete")}: ${getQuoteLabel(quote)}`}
      onConfirm={() => onDelete(quote)}
      onSettled={() => onDeleted(quote)}
    />
  );
}

type RowProps = {
  quote: Quote;
  /** Valuta stoji u zaglavlju kad je svuda ista. */
  sameCurrency: boolean;
} & Pick<QuotesListProps, "onDelete" | "onDeleted">;

/** Iste kolone za zaglavlje i redove, da brojevi stoje jedni ispod drugih. */
const columns =
  "md:grid md:grid-cols-[minmax(0,1fr)_6.5rem_3.5rem_8.5rem_2.75rem] lg:grid-cols-[minmax(0,1fr)_8.5rem_6.5rem_3.5rem_8.5rem_2.75rem] md:items-center md:gap-4 md:pl-3";

const QuoteRow = memo(function QuoteRow({ quote, sameCurrency, onDelete, onDeleted }: RowProps) {
  const time = formatTime(quote.created_at);
  return (
    <li
      data-glide-row
      className={`${columns} quote-row relative rounded-xl max-md:flex max-md:items-center max-md:gap-1 max-md:pl-3 md:min-h-[52px]`}
    >
      <div className="min-w-0 max-md:flex-1 max-md:py-3 md:contents">
        <div className="flex min-w-0 items-baseline justify-between gap-3 md:contents">
          {/* Veza pokriva ceo red, pa se ponuda otvara klikom bilo gde. */}
          <Link
            href={`/quotes/${quote.id}`}
            className="min-w-0 truncate rounded-sm text-[15px] font-medium outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring md:text-sm"
          >
            {quote.customer_name}
          </Link>
          <span className="shrink-0 text-price-total tabular-nums md:order-5 md:text-right md:text-sm">
            <span className="max-md:hidden">
              {sameCurrency
                ? formatAmount(quote.total, quote.currency)
                : formatCurrency(quote.total, quote.currency)}
            </span>
            <span className="md:hidden">{formatCurrency(quote.total, quote.currency)}</span>
          </span>
        </div>
        <div className="mt-1 flex items-center gap-3 text-[13px] text-muted-foreground md:contents">
          <span className="truncate max-md:order-2 md:order-2 md:max-lg:hidden">{getQuoteLabel(quote)}</span>
          <QuoteStatusBadge
            status={quote.status}
            validUntil={quote.valid_until}
            className="max-md:order-1 md:order-3"
          />
          <time
            dateTime={new Date(quote.created_at).toISOString()}
            className="tabular-nums max-md:order-3 max-md:ml-auto md:order-4"
          >
            {time}
          </time>
        </div>
      </div>
      <div className="quote-row__delete relative z-[1] shrink-0 md:order-6">
        <DeleteQuote quote={quote} onDelete={onDelete} onDeleted={onDeleted} />
      </div>
    </li>
  );
});

export function QuotesList({ quotes, onDelete, onDeleted }: QuotesListProps) {
  const t = useTranslations();
  const { locale } = useLocale();
  const shown = quotes.slice(0, useGradualCount(quotes.length));
  const actions = useRef({ onDelete, onDeleted });
  useEffect(() => {
    actions.current = { onDelete, onDeleted };
  });
  const remove = useCallback((quote: Quote) => actions.current.onDelete(quote), []);
  const removed = useCallback((quote: Quote) => actions.current.onDeleted(quote), []);

  const currency = quotes[0]?.currency;
  const sameCurrency = quotes.every((quote) => quote.currency === currency);

  const days: { key: string; quotes: Quote[] }[] = [];
  for (const quote of shown) {
    const key = new Date(quote.created_at).toDateString();
    if (days.at(-1)?.key === key) days.at(-1)?.quotes.push(quote);
    else days.push({ key, quotes: [quote] });
  }

  return (
    <RowGlide>
      <div className={`${columns} h-9 text-[12px] text-muted-foreground max-md:hidden`}>
        <span>{t("common.customer")}</span>
        <span className="max-lg:hidden">{t("quotes.number")}</span>
        <Hint text={t("help.quoteStatus")}>{t("quotes.statusLabel")}</Hint>
        <span>{t("quotes.time")}</span>
        <span className="text-right">
          {t("common.total")}
          {sameCurrency ? ` (${currency})` : ""}
        </span>
      </div>
      {days.map((day) => (
        <section key={day.key} className="pb-3 last:pb-0">
          <h2 className="px-3 pb-1 pt-2 text-[12px] font-normal text-muted-foreground">
            {dayHeading(new Date(day.key), locale, {
              today: t("quotes.today"),
              yesterday: t("quotes.yesterday"),
            })}
          </h2>
          <ul>
            {day.quotes.map((quote) => (
              <QuoteRow
                key={quote.id}
                quote={quote}
                sameCurrency={sameCurrency}
                onDelete={remove}
                onDeleted={removed}
              />
            ))}
          </ul>
        </section>
      ))}
    </RowGlide>
  );
}
