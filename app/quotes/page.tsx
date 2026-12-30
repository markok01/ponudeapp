"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { FileSpreadsheet, Plus } from "lucide-react";
import { toast } from "sonner";
import { errorText } from "@/lib/client-api";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { QuotesList } from "@/components/quotes/quotes-list";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { QuotesSkeleton } from "@/components/ui/page-skeletons";
import { useTranslations } from "@/lib/i18n/locale-provider";
import { quoteDisplayStatus } from "@/lib/quote-status";
import type { Quote } from "@/types";
import { countForm } from "@/utils/format";

/** Još toliko dana ponuda važi pa se računa da uskoro ističe. */
const SOON_DAYS = 7;

export default function QuotesPage() {
  const t = useTranslations();
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [loading, setLoading] = useState(true);

  const loadQuotes = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/quotes");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setQuotes(data);
    } catch {
      toast.error(t("quotes.listLoadFailed"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void loadQuotes();
  }, [loadQuotes]);

  async function deleteQuote(quote: Quote) {
    try {
      const res = await fetch(`/api/quotes/${quote.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.success(t("quotes.deleted"));
    } catch (error) {
      toast.error(errorText(error, t("quotes.deleteFailed")));
      throw error;
    }
  }

  const waiting = quotes.filter((quote) => quoteDisplayStatus(quote) === "sent");
  const soon = new Date();
  soon.setDate(soon.getDate() + SOON_DAYS);
  const expiring = waiting.filter(
    (quote) => quote.valid_until && new Date(`${quote.valid_until.slice(0, 10)}T00:00:00`) <= soon,
  ).length;
  const summary = waiting.length
    ? [
        t(`quotes.waitingCount.${countForm(waiting.length)}`, { count: waiting.length }),
        expiring ? t(`quotes.expiringCount.${countForm(expiring)}`, { count: expiring }) : null,
      ]
        .filter(Boolean)
        .join(" · ")
    : t("quotes.noneWaiting");

  return (
    <DashboardShell
      title={t("quotes.title")}
      /* Prazan red čuva mesto dok se ne prebroji. */
      description={loading ? "\u00a0" : quotes.length ? summary : null}
      actions={
        <Button asChild>
          <Link href="/quotes/new">
            <Plus className="h-4 w-4" />
            {t("quotes.newQuote")}
          </Link>
        </Button>
      }
    >
      <Card className="min-w-0 p-2">
          {loading ? (
            <QuotesSkeleton />
          ) : quotes.length === 0 ? (
            <EmptyState
              icon={FileSpreadsheet}
              title={t("quotes.noQuotes")}
              description={t("quotes.noQuotesHint")}
              action={
                <Button asChild>
                  <Link href="/quotes/new">{t("quotes.newQuote")}</Link>
                </Button>
              }
            />
          ) : (
            <QuotesList
              quotes={quotes}
              onDelete={deleteQuote}
              onDeleted={(quote) => setQuotes((prev) => prev.filter((q) => q.id !== quote.id))}
            />
          )}
      </Card>
    </DashboardShell>
  );
}
