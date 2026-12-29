"use client";

import { useId } from "react";
import Link from "next/link";
import { ChevronDown, Pencil } from "lucide-react";
import { HoldDeleteButton } from "@/components/ui/action-buttons";
import { Button } from "@/components/ui/button";
import { useTranslations } from "@/lib/i18n/locale-provider";
import { cn } from "@/lib/utils";
import type { CustomerWithQuotes } from "@/types";
import { formatDate } from "@/utils/format";
import { getQuoteLabel } from "@/utils/format-quote-number";

/** 1 ponuda, 2 ponude, 5 ponuda, 21 ponuda, 22 ponude. */
function quoteWord(count: number) {
  const ones = count % 10;
  const teen = count % 100 > 10 && count % 100 < 20;
  if (ones === 1 && !teen) return "customers.quoteOne";
  return ones >= 2 && ones <= 4 && !teen ? "customers.quoteFew" : "customers.quoteMany";
}

export function CustomerRow({
  customer,
  open,
  onToggle,
  onEdit,
  onRemove,
  onRemoved,
}: {
  customer: CustomerWithQuotes;
  /** Otvoren spisak ponuda ispod reda. */
  open: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onRemove: () => Promise<void>;
  onRemoved: () => void;
}) {
  const t = useTranslations();
  const listId = useId();
  const { quotes } = customer;
  const details = [
    customer.tax_id ? `${t("customers.taxId")}: ${customer.tax_id}` : null,
    customer.email,
    customer.phone,
    customer.address,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <li>
      <div
        data-glide-row
        className="flex items-center justify-between gap-3 rounded-xl py-2 pl-3 pr-2"
      >
        <div className="min-w-0 flex-1 sm:flex sm:items-center sm:justify-between sm:gap-4">
          <div className="min-w-0">
            <p className="font-medium">{customer.name}</p>
            {details ? (
              <p className="mt-0.5 text-[13px] leading-snug text-muted-foreground">{details}</p>
            ) : null}
          </div>
          {quotes.length ? (
            <button
              type="button"
              onClick={onToggle}
              aria-expanded={open}
              aria-controls={open ? listId : undefined}
              className="flex min-h-11 shrink-0 items-center gap-2 rounded-xl text-left text-[13px] leading-snug sm:px-3 sm:text-right"
            >
              <span>
                <span className="font-medium">
                  {quotes.length} {t(quoteWord(quotes.length))}
                </span>
                <span className="block text-muted-foreground">
                  {quotes.length > 1 ? `${t("customers.lastQuote")} ` : null}
                  {formatDate(quotes[0].created_at)}
                </span>
              </span>
              <ChevronDown
                className={cn(
                  "h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200",
                  open && "rotate-180",
                )}
              />
            </button>
          ) : (
            <p className="shrink-0 text-[13px] text-muted-foreground max-sm:mt-0.5 sm:px-3">
              {t("customers.noQuotes")}
            </p>
          )}
        </div>
        <div className="flex shrink-0 text-muted-foreground">
          <Button variant="ghost" size="icon" aria-label={t("common.edit")} onClick={onEdit}>
            <Pencil className="h-4 w-4" />
          </Button>
          <HoldDeleteButton
            iconOnly
            duration={1000}
            className="ui-bare-delete"
            label={`${t("buttons.holdDelete")}: ${customer.name}`}
            onConfirm={onRemove}
            onSettled={onRemoved}
          />
        </div>
      </div>
      {open && quotes.length ? (
        <ul id={listId} className="mb-2 ml-3 border-l border-border pl-2">
          {quotes.map((quote) => (
            <li key={quote.id}>
              <Link
                data-glide-row
                href={`/quotes/${quote.id}`}
                className="flex min-h-11 items-center justify-between gap-3 rounded-xl px-3 text-sm"
              >
                <span className="font-medium">{getQuoteLabel(quote)}</span>
                <span className="text-right text-[13px] tabular-nums text-muted-foreground">
                  {formatDate(quote.created_at)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </li>
  );
}
