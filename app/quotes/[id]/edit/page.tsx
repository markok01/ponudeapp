"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { QuoteBuilder } from "@/components/quotes/quote-builder";
import { Button } from "@/components/ui/button";
import { useTranslations } from "@/lib/i18n/locale-provider";
import { isQuoteLocked } from "@/lib/quote-status";
import type { QuoteWithItems } from "@/types";
import { getQuoteLabel } from "@/utils/format-quote-number";

export default function EditQuotePage() {
  const t = useTranslations();
  const params = useParams<{ id: string }>();
  const quoteId = Number(params.id);
  const [quote, setQuote] = useState<QuoteWithItems | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`/api/quotes/${params.id}`);
        const data = (await res.json()) as QuoteWithItems;
        if (res.ok) {
          setQuote(data);
        }
      } catch {
        /* builder handles errors */
      } finally {
        setReady(true);
      }
    }
    if (params.id) void load();
  }, [params.id]);

  const quoteLabel = quote ? getQuoteLabel(quote) : "";
  const locked = quote ? isQuoteLocked(quote.status) : false;

  return (
    <DashboardShell
      {...(locked
        ? {
            title: t("quotes.editQuoteFor", { label: quoteLabel }),
            description: t("quotes.lockedEdit"),
            parent: { label: t("quotes.title"), href: "/quotes" },
          }
        : { variant: "workspace" as const })}
    >
      {!ready ? null : locked ? (
        <Button asChild variant="outline" className="sm:ml-2">
          <Link href={`/quotes/${params.id}`}>{t("quotes.detailTitle")}</Link>
        </Button>
      ) : (
        <QuoteBuilder mode="edit" quoteId={quoteId} quoteLabel={quoteLabel} loaded={quote} />
      )}
    </DashboardShell>
  );
}
