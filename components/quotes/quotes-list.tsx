"use client";

import { memo, useCallback, useEffect, useRef } from "react";
import Link from "next/link";
import { HoldDeleteButton } from "@/components/ui/action-buttons";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useGradualCount } from "@/hooks/use-gradual-count";
import { useMinMd } from "@/hooks/use-min-md";
import { useTranslations } from "@/lib/i18n/locale-provider";
import type { Quote } from "@/types";
import { formatCurrency, formatDate } from "@/utils/format";
import { getQuoteLabel } from "@/utils/format-quote-number";
import { QuoteStatusBadge } from "@/components/quotes/quote-status-badge";
import { InfoHint } from "@/components/ui/info-hint";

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

type RowProps = { quote: Quote } & Pick<QuotesListProps, "onDelete" | "onDeleted">;

const QuoteCard = memo(function QuoteCard({ quote, onDelete, onDeleted }: RowProps) {
  const t = useTranslations();
  return (
    <li className="p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">
            {getQuoteLabel(quote)}
          </p>
          <p className="mt-1 truncate text-base font-semibold">
            {quote.customer_name}
          </p>
          <div className="mt-1">
            <QuoteStatusBadge status={quote.status} validUntil={quote.valid_until} />
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {formatDate(quote.created_at)}
          </p>
        </div>
        <p className="shrink-0 text-right text-price-total text-lg tabular-nums">
          {formatCurrency(quote.total, quote.currency)}
        </p>
      </div>
      <div className="mt-3 flex gap-2">
        <Button variant="secondary" className="flex-1" asChild>
          <Link href={`/quotes/${quote.id}`}>{t("common.details")}</Link>
        </Button>
        <DeleteQuote quote={quote} onDelete={onDelete} onDeleted={onDeleted} />
      </div>
    </li>
  );
});

const QuoteRow = memo(function QuoteRow({ quote, onDelete, onDeleted }: RowProps) {
  const t = useTranslations();
  return (
    <TableRow>
      <TableCell className="whitespace-nowrap text-muted-foreground">
        {getQuoteLabel(quote)}
      </TableCell>
      <TableCell className="max-w-[200px] truncate font-medium lg:max-w-none">
        {quote.customer_name}
      </TableCell>
      <TableCell>
        <QuoteStatusBadge status={quote.status} validUntil={quote.valid_until} />
      </TableCell>
      <TableCell className="whitespace-nowrap text-muted-foreground">
        {formatDate(quote.created_at)}
      </TableCell>
      <TableCell className="text-right tabular-nums text-price-total">
        {formatCurrency(quote.total, quote.currency)}
      </TableCell>
      <TableCell className="text-right">
        <div className="flex items-center justify-end gap-2">
          <Button variant="secondary" asChild>
            <Link href={`/quotes/${quote.id}`}>{t("common.details")}</Link>
          </Button>
          <DeleteQuote quote={quote} onDelete={onDelete} onDeleted={onDeleted} />
        </div>
      </TableCell>
    </TableRow>
  );
});

export function QuotesList({ quotes, onDelete, onDeleted }: QuotesListProps) {
  const t = useTranslations();
  const wide = useMinMd();
  const shown = quotes.slice(0, useGradualCount(quotes.length));
  const actions = useRef({ onDelete, onDeleted });
  useEffect(() => {
    actions.current = { onDelete, onDeleted };
  });
  const remove = useCallback((quote: Quote) => actions.current.onDelete(quote), []);
  const removed = useCallback((quote: Quote) => actions.current.onDeleted(quote), []);

  if (!wide)
    return (
      <ul className="divide-y divide-border md:hidden">
        {shown.map((quote) => (
          <QuoteCard key={quote.id} quote={quote} onDelete={remove} onDeleted={removed} />
        ))}
      </ul>
    );

  return (
    <div className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>#</TableHead>
              <TableHead>{t("common.customer")}</TableHead>
              <TableHead>
                <span className="inline-flex items-center gap-1.5">
                  {t("quotes.statusLabel")}
                  <InfoHint text={t("help.quoteStatus")} label={t("help.aria")} />
                </span>
              </TableHead>
              <TableHead>{t("common.date")}</TableHead>
              <TableHead className="text-right">{t("common.total")}</TableHead>
              <TableHead className="w-[180px]" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.map((quote) => (
              <QuoteRow key={quote.id} quote={quote} onDelete={remove} onDeleted={removed} />
            ))}
          </TableBody>
        </Table>
      </div>
  );
}
