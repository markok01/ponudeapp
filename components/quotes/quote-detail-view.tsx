"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Copy,
  Download,
  FileSpreadsheet,
  Mail,
  Pencil,
  Printer,
  StickyNote,
} from "lucide-react";
import { toast } from "sonner";
import { errorText } from "@/lib/client-api";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { QuoteExportModal } from "@/components/quotes/quote-export-modal";
import { SaveButton, SendButton } from "@/components/ui/action-buttons";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { fetchAppSettings } from "@/lib/app-settings";
import { resolveCatalogThemeFromSettings } from "@/lib/catalog-theme";
import { QuoteDetailItems } from "@/components/quotes/quote-detail-items";
import { QuoteStatusSteps } from "@/components/quotes/quote-status-steps";
import { InfoHint } from "@/components/ui/info-hint";
import { StatusMark } from "@/components/ui/status-mark";
import { readSavedQuote } from "@/lib/saved-quote";
import { isQuoteLocked, type QuoteStatus } from "@/lib/quote-status";
import type { QuoteWithItems } from "@/types";
import { formatCurrency, formatDate, formatDay } from "@/utils/format";
import { getQuoteLabel } from "@/utils/format-quote-number";
import { useOrgAccess } from "@/hooks/use-org-access";
import { useTranslations } from "@/lib/i18n/locale-provider";
import { sumQuoteGross, sumQuoteNet } from "@/utils/prices";
import "@/components/quotes/quote-detail.css";

/** Strana ponude. Nova ponuda je otvara i sama, čim je sačuvana, pre nego što se adresa promeni. */
export function QuoteDetailView({ id }: { id: string }) {
  const t = useTranslations();
  const [quote, setQuote] = useState<QuoteWithItems | null>(() => readSavedQuote(id));
  const [prepared] = useState(quote !== null);
  const [loading, setLoading] = useState(!quote);
  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const [excelModalOpen, setExcelModalOpen] = useState(false);
  const [emailOpen, setEmailOpen] = useState(false);
  const [emailTo, setEmailTo] = useState("");
  /** Status pre upravo pritisnutog dugmeta: dok može da se poništi, dugmad miruju. */
  const [statusBefore, setStatusBefore] = useState<QuoteStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const access = useOrgAccess();

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`/api/quotes/${id}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        setQuote(data);
      } catch {
        toast.error(t("quotes.notFound"));
      } finally {
        setLoading(false);
      }
    }
    if (id) void load();
  }, [id, t]);

  const quoteLabel = quote ? getQuoteLabel(quote) : "";

  const totals = quote
    ? {
        net: sumQuoteNet(quote.items),
        gross: sumQuoteGross(quote.items),
      }
    : { net: 0, gross: 0 };

  const locked = quote ? isQuoteLocked(quote.status) : false;

  async function patchQuote(body: { status?: QuoteStatus; action?: string }) {
    if (!quote) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/quotes/${quote.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setQuote(data);
      if (body.action === "refresh_prices") toast.success(t("quotes.pricesRefreshed"));
    } catch (error) {
      toast.error(errorText(error, t("common.error")));
      throw error;
    } finally {
      setBusy(false);
    }
  }

  // Dugmad za status čekaju prava korisnika; bez ovoga bi gurnula već prikazanu ponudu.
  if (loading || (access.loading && !prepared)) {
    return (
      <DashboardShell title={t("quotes.detailTitle")} description={t("common.loading")}>
        <div className="flex items-center justify-center py-24 text-muted-foreground">
          <StatusMark status="running" size={20} label={t("quotes.loadingQuote")} />
        </div>
      </DashboardShell>
    );
  }

  if (!quote) {
    return (
      <DashboardShell title={t("quotes.detailTitle")} description={t("quotes.notFound")}>
        <p className="text-muted-foreground">{t("quotes.notFoundPage")}</p>
      </DashboardShell>
    );
  }

  async function sendQuoteEmail() {
    if (!quote) return;
    try {
      const [settings, { generateQuotePDF }] = await Promise.all([
        fetchAppSettings(),
        import("@/utils/generate-quote-pdf"),
      ]);
      const pdfBase64 = await generateQuotePDF(quote, {
        showTotalSummary: false,
        includeLogo: Boolean(settings.logoDataUrl),
        logoBase64: settings.logoDataUrl,
        companyName: settings.companyName || undefined,
        companyTaxId: settings.taxId || undefined,
        companyAddress: settings.address || undefined,
        companyPhone: settings.phone || undefined,
        companyBankAccount: settings.bankAccount || undefined,
        stampBase64: settings.stampDataUrl,
        catalogColors: resolveCatalogThemeFromSettings(settings),
        download: false,
      });
      if (typeof pdfBase64 !== "string" || !pdfBase64) {
        throw new Error(t("quotes.pdfFailed"));
      }
      const res = await fetch(`/api/quotes/${quote.id}/email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to: emailTo.trim(), pdfBase64 }),
      });
      const data = await res.json();
      if (res.status === 503) {
        throw new Error(t("quotes.sendEmailNotConfigured"));
      }
      if (!res.ok) throw new Error(data.error);
      if (data.status) {
        setQuote({ ...quote, status: data.status });
      }
      toast.success(t("quotes.sendEmailSent", { email: data.to ?? emailTo }));
    } catch (error) {
      toast.error(errorText(error, t("common.error")));
      throw error;
    }
  }

  const actionStatus = statusBefore ?? quote.status;

  /** Status važi odmah, a dok fitilj gori može da se vrati prethodni. */
  function statusButton(next: QuoteStatus) {
    const before = actionStatus;
    return {
      icon: null,
      disabled: busy || statusBefore !== null,
      onCommit: async () => {
        setStatusBefore(before);
        try {
          await patchQuote({ status: next });
        } catch (error) {
          setStatusBefore(null);
          throw error;
        }
      },
      onUndo: async () => {
        await patchQuote({ status: before }).then(
          () => toast.message(t("buttons.undone")),
          () => undefined,
        );
        setStatusBefore(null);
      },
      onSettled: () => setStatusBefore(null),
    };
  }

  const canChangeStatus = access.canLockQuotes;
  /** Dugmad koja menjaju status: na računaru u traci, inače ispod polja sa statusom. */
  const statusButtons = canChangeStatus ? (
    <>
      {actionStatus === "draft" ? (
        <SaveButton {...statusButton("sent")}>{t("quotes.markSent")}</SaveButton>
      ) : null}
      {actionStatus === "sent" ? (
        <>
          <SaveButton {...statusButton("accepted")}>{t("quotes.markAccepted")}</SaveButton>
          <SaveButton {...statusButton("rejected")}>{t("quotes.markRejected")}</SaveButton>
        </>
      ) : null}
      {isQuoteLocked(actionStatus) ? (
        <Button
          variant="ghost"
          disabled={busy}
          onClick={() =>
            void patchQuote({ status: "draft" }).then(
              () => toast.success(t("quotes.statusSaved")),
              () => undefined,
            )
          }
        >
          {t("quotes.reopenDraft")}
        </Button>
      ) : null}
    </>
  ) : null;

  const description = [
    quoteLabel,
    formatDate(quote.created_at),
    quote.valid_until ? t("quotes.validUntilShort", { date: formatDay(quote.valid_until) }) : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <DashboardShell
      printClassName="quote-detail-print"
      title={quote.customer_name}
      description={description}
      parent={{ label: t("quotes.titleFor"), href: "/quotes" }}
    >
      <div className="quote-print-header">
        <p className="text-lg font-semibold">{quoteLabel}</p>
        <p className="text-sm text-muted-foreground">{quote.customer_name}</p>
        {[quote.customer_tax_id, quote.customer_address, quote.customer_email, quote.customer_phone]
          .filter(Boolean)
          .length > 0 ? (
          <p className="text-xs text-muted-foreground">
            {[
              quote.customer_tax_id
                ? `${t("customers.taxId")}: ${quote.customer_tax_id}`
                : null,
              quote.customer_address,
              quote.customer_email,
              quote.customer_phone,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        ) : null}
        <p className="text-xs text-muted-foreground">
          {formatDate(quote.created_at)}
          {quote.valid_until
            ? ` · ${t("quotes.validUntilDate", { date: formatDay(quote.valid_until) })}`
            : ""}
        </p>
      </div>

      <div className="qd">
        <section className="qd-panel">
          <div className="no-print">
            <QuoteStatusSteps quote={quote} />
            {statusButtons ? (
              <div className="mt-2 flex flex-wrap gap-2 *:flex-1 xl:hidden">{statusButtons}</div>
            ) : null}
            {quote.prices_stale ? <p className="ui-warn mt-2">{t("quotes.pricesStale")}</p> : null}
            {locked ? (
              <p className="mt-3 flex items-start gap-1.5 px-3 text-[13px] text-muted-foreground">
                <InfoHint text={t("help.lockedQuote")} label={t("help.aria")} />
                <span>{t("quotes.lockedHint")}</span>
              </p>
            ) : null}
          </div>

          {quote.note ? (
            <p className="mt-2 flex items-start gap-2.5 rounded-xl bg-[var(--ui-fill)] px-3 py-3 text-[14px] leading-5 print:bg-transparent">
              <StickyNote
                className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground"
                strokeWidth={1.7}
                aria-hidden
              />
              <span className="min-w-0 whitespace-pre-line break-words">{quote.note}</span>
            </p>
          ) : null}

          <div className="flex min-h-11 items-center gap-2 pb-1 pl-3 pt-2">
            <h2 className="text-[15px] font-semibold tracking-tight">{t("quotes.items")}</h2>
            <span className="text-[11px] tabular-nums text-muted-foreground">{quote.items.length}</span>
            {busy ? (
              <StatusMark status="running" size={18} className="no-print text-muted-foreground" />
            ) : null}
            {actionStatus === "draft" ? (
              <span className="no-print ml-auto inline-flex items-center gap-2">
                <InfoHint text={t("help.refreshPrices")} label={t("help.aria")} />
                <button
                  type="button"
                  className="qd-pill"
                  disabled={busy || statusBefore !== null}
                  onClick={() => void patchQuote({ action: "refresh_prices" }).catch(() => undefined)}
                >
                  {t("quotes.refreshPrices")}
                </button>
              </span>
            ) : null}
          </div>

          <QuoteDetailItems items={quote.items} currency={quote.currency} />

          <div className="mt-1 flex flex-wrap items-end justify-between gap-x-6 gap-y-1 border-t border-border px-3 pb-1 pt-3 tabular-nums">
            <div>
              <p className="text-[11px] text-muted-foreground">{t("quotes.totalExVat")}</p>
              <p className="text-[17px] font-medium leading-7 text-muted-foreground">
                {formatCurrency(totals.net, quote.currency)}
              </p>
            </div>
            <div className="ml-auto text-right">
              <p className="text-[11px] text-muted-foreground">{t("quotes.totalIncVat")}</p>
              <p className="text-[22px] font-semibold leading-8 tracking-[-0.03em] sm:text-[26px]">
                {formatCurrency(totals.gross, quote.currency)}
              </p>
            </div>
          </div>
        </section>

        <div className="qd-dock no-print" role="toolbar" aria-label={t("quotes.actions")}>
          {locked ? null : (
            <Link href={`/quotes/${quote.id}/edit`} className="qd-tool">
              <Pencil aria-hidden />
              {t("common.edit")}
            </Link>
          )}
          <button type="button" className="qd-tool" onClick={() => setPdfModalOpen(true)}>
            <Download aria-hidden />
            {t("quotes.pdf")}
          </button>
          <button type="button" className="qd-tool" onClick={() => setExcelModalOpen(true)}>
            <FileSpreadsheet aria-hidden />
            {t("quotes.excel")}
          </button>
          <button type="button" className="qd-tool" onClick={() => window.print()}>
            <Printer aria-hidden />
            {t("quotes.print")}
          </button>
          <Link href={`/quotes/new?duplicate=${quote.id}`} className="qd-tool">
            <Copy aria-hidden />
            {t("quotes.duplicate")}
          </Link>
          {statusButtons ? (
            <div className="ml-1 flex items-center gap-1.5 border-l border-border pl-2.5 max-xl:hidden">
              {statusButtons}
            </div>
          ) : null}
          {canChangeStatus ? (
            <button
              type="button"
              className="qd-send"
              aria-label={t("quotes.sendEmail")}
              onClick={() => {
                setEmailTo(quote.customer_email ?? "");
                setEmailOpen(true);
              }}
            >
              <Mail aria-hidden />
              <span className="xl:hidden">{t("quotes.sendShort")}</span>
              <span className="max-xl:hidden">{t("quotes.sendEmail")}</span>
            </button>
          ) : null}
        </div>
      </div>

      <Dialog open={emailOpen} onOpenChange={setEmailOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("quotes.sendEmailTitle")}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">{t("quotes.sendEmailHelp")}</p>
          <div className="space-y-1.5">
            <Label htmlFor="quote-email">{t("quotes.sendEmailTo")}</Label>
            <Input
              id="quote-email"
              type="email"
              value={emailTo}
              onChange={(e) => setEmailTo(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEmailOpen(false)}>
              {t("common.cancel")}
            </Button>
            <SendButton
              label={t("quotes.sendEmail")}
              width={190}
              onSend={sendQuoteEmail}
              onSuccess={() => window.setTimeout(() => setEmailOpen(false), 1200)}
              disabled={!emailTo.trim()}
            />
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <QuoteExportModal
        quote={quote}
        format="pdf"
        open={pdfModalOpen}
        onOpenChange={setPdfModalOpen}
      />
      <QuoteExportModal
        quote={quote}
        format="excel"
        open={excelModalOpen}
        onOpenChange={setExcelModalOpen}
      />
    </DashboardShell>
  );
}
