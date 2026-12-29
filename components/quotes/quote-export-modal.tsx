"use client";

import { useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";
import { errorText } from "@/lib/client-api";
import { DownloadFileButton } from "@/components/ui/download-file-button";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  QuoteDocumentPreview,
  type PreviewPart,
} from "@/components/quotes/quote-document-preview";
import { Switch } from "@/components/ui/switch";
import type { AppSettings, QuoteWithItems } from "@/types";
import { fetchAppSettings, getAppSettingsLocal } from "@/lib/app-settings";
import { resolveCatalogThemeFromSettings } from "@/lib/catalog-theme";
import { useTranslations } from "@/lib/i18n/locale-provider";
import { getQuoteLabel } from "@/utils/format-quote-number";

/** Pravljenje PDF-a i Excela je veliki kod, pa stiže tek kad se otvori prozor za preuzimanje. */
const loadExcel = () => import("@/utils/export-excel");
const loadPdf = () => import("@/utils/generate-quote-pdf");

export type QuoteExportFormat = "pdf" | "excel";

export interface QuoteExportModalProps {
  quote: QuoteWithItems;
  open: boolean;
  format?: QuoteExportFormat;
  onOpenChange: (open: boolean) => void;
}

/** Excel kreće sa kolonom rabata, PDF samo sa nazivom i cenama. */
const startWith = (isExcel: boolean): Record<PreviewPart, boolean> => ({
  unit: false,
  discount: isExcel,
  total: false,
});

export function QuoteExportModal({
  quote,
  open,
  format = "pdf",
  onOpenChange,
}: QuoteExportModalProps) {
  const contentRef = useRef<HTMLDivElement>(null);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        ref={contentRef}
        className="qx max-w-[520px] min-[860px]:max-w-[900px]"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          contentRef.current?.focus();
        }}
      >
        <ExportForm quote={quote} format={format} onClose={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

/** Postoji samo dok je prozor otvoren, pa svako otvaranje kreće od početnog izbora. */
function ExportForm({
  quote,
  format,
  onClose,
}: {
  quote: QuoteWithItems;
  format: QuoteExportFormat;
  onClose: () => void;
}) {
  const t = useTranslations();
  const id = useId();
  const isExcel = format === "excel";
  const [show, setShow] = useState(() => startWith(isExcel));
  const [changed, setChanged] = useState<PreviewPart | null>(null);
  const [settings, setSettings] = useState<AppSettings>(getAppSettingsLocal);
  const closeTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    let current = true;
    (isExcel ? loadExcel() : loadPdf()).catch(() => undefined);
    void fetchAppSettings().then((fresh) => {
      if (current) setSettings(fresh);
    });
    return () => {
      current = false;
      window.clearTimeout(closeTimer.current);
    };
  }, [isExcel]);

  async function handleExport() {
    try {
      const settings = await fetchAppSettings();
      const catalogColors = resolveCatalogThemeFromSettings(settings);

      if (isExcel) {
        const { exportQuoteExcel } = await loadExcel();
        return await exportQuoteExcel(quote, catalogColors, {
          showDiscount: show.discount,
        });
      } else {
        const { generateQuotePDF } = await loadPdf();
        return await generateQuotePDF(quote, {
          showTotalSummary: show.total,
          showMeasureUnit: show.unit,
          showDiscount: show.discount,
          includeLogo: Boolean(settings.logoDataUrl),
          logoBase64: settings.logoDataUrl,
          companyName: settings.companyName || undefined,
          companyTaxId: settings.taxId || undefined,
          companyAddress: settings.address || undefined,
          companyPhone: settings.phone || undefined,
          companyBankAccount: settings.bankAccount || undefined,
          stampBase64: settings.stampDataUrl,
          catalogColors,
        });
      }
    } catch (error) {
      toast.error(
        errorText(error, isExcel ? t("quotes.excelFailed") : t("quotes.pdfFailed")),
      );
      throw error;
    }
  }

  const options: { part: PreviewPart; title: string; hint: string }[] = [
    ...(isExcel
      ? []
      : [{ part: "unit" as const, title: t("quotes.optionUnit"), hint: t("quotes.optionUnitHint") }]),
    {
      part: "discount",
      title: t("quotes.discount"),
      hint: isExcel ? t("quotes.optionDiscountExcelHint") : t("quotes.optionDiscountHint"),
    },
    ...(isExcel
      ? []
      : [{ part: "total" as const, title: t("quotes.optionTotal"), hint: t("quotes.optionTotalHint") }]),
  ];

  return (
    <>
      <DialogHeader className="qx-head px-0 pr-9 text-left">
        <DialogTitle>
          {isExcel ? t("quotes.exportExcelTitle") : t("quotes.exportPdfTitle")}
        </DialogTitle>
        <DialogDescription className="break-words text-[13px]">
          {getQuoteLabel(quote)} · {quote.customer_name}
        </DialogDescription>
      </DialogHeader>

      <QuoteDocumentPreview
        quote={quote}
        settings={settings}
        format={format}
        show={show}
        changed={changed}
      />

      <div className="qx-options">
        {options.map(({ part, title, hint }) => (
          <label key={part} htmlFor={`${id}-${part}`} className="qx-option">
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium">{title}</span>
              <span className="block text-xs text-muted-foreground">{hint}</span>
            </span>
            <Switch
              id={`${id}-${part}`}
              label={title}
              checked={show[part]}
              onChange={(next) => {
                setShow((current) => ({ ...current, [part]: next }));
                setChanged(part);
              }}
            />
          </label>
        ))}
      </div>

      <div className="qx-foot">
        <Button type="button" variant="outline" onClick={onClose}>
          {t("common.cancel")}
        </Button>
        <DownloadFileButton
          className="flex-1"
          label={isExcel ? t("quotes.exportExcel") : t("quotes.exportPdf")}
          duration={1.8}
          onDownload={handleExport}
          onDone={() => {
            closeTimer.current = window.setTimeout(onClose, 1400);
          }}
        />
      </div>
    </>
  );
}
