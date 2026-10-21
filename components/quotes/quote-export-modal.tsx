"use client";

import { useEffect, useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { QuoteWithItems } from "@/types";
import { fetchAppSettings } from "@/lib/app-settings";
import { resolveCatalogThemeFromSettings } from "@/lib/catalog-theme";
import { useTranslations } from "@/lib/i18n/locale-provider";
import { exportQuoteExcel } from "@/utils/export-excel";
import { generateQuotePDF } from "@/utils/generate-quote-pdf";

export type QuoteExportFormat = "pdf" | "excel";

export interface QuoteExportModalProps {
  quote: QuoteWithItems;
  open: boolean;
  format?: QuoteExportFormat;
  onOpenChange: (open: boolean) => void;
}

export function QuoteExportModal({
  quote,
  open,
  format = "pdf",
  onOpenChange,
}: QuoteExportModalProps) {
  const t = useTranslations();
  const isExcel = format === "excel";
  const [showTotalSummary, setShowTotalSummary] = useState(false);
  const [showMeasureUnit, setShowMeasureUnit] = useState(false);
  const [showDiscount, setShowDiscount] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setShowTotalSummary(false);
    setShowMeasureUnit(false);
    setShowDiscount(isExcel);
  }, [open, isExcel]);

  async function handleExport() {
    setExporting(true);
    try {
      const settings = await fetchAppSettings();
      const catalogColors = resolveCatalogThemeFromSettings(settings);

      if (isExcel) {
        await exportQuoteExcel(quote, catalogColors, { showDiscount });
        toast.success(t("quotes.excelDownloaded"));
      } else {
        await generateQuotePDF(quote, {
          showTotalSummary,
          showMeasureUnit,
          showDiscount,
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
        toast.success(t("quotes.pdfDownloaded"));
      }

      onOpenChange(false);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : isExcel
            ? t("quotes.excelFailed")
            : t("quotes.pdfFailed"),
      );
    } finally {
      setExporting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {isExcel ? t("quotes.exportExcelTitle") : t("quotes.exportPdfTitle")}
          </DialogTitle>
          <DialogDescription>
            {isExcel ? t("quotes.exportExcelDesc") : t("quotes.exportPdfDesc")}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <p className="text-sm text-muted-foreground">
            {isExcel
              ? t("quotes.exportExcelIncludes")
              : t("quotes.exportPdfIncludesLong")}
          </p>

          {isExcel ? null : (
            <label className="flex cursor-pointer items-start gap-3 rounded-[var(--radius-md)] border border-border bg-muted/40 px-4 py-3 transition-colors hover:bg-accent/40">
              <input
                type="checkbox"
                checked={showMeasureUnit}
                onChange={(e) => setShowMeasureUnit(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-input accent-primary"
              />
              <div>
                <span className="text-sm font-medium">{t("quotes.showMeasureUnitPdf")}</span>
                <p className="text-xs text-muted-foreground">
                  {t("quotes.measureUnitPdfPlaceholder")}
                </p>
              </div>
            </label>
          )}

          <label className="flex cursor-pointer items-start gap-3 rounded-[var(--radius-md)] border border-border bg-muted/40 px-4 py-3 transition-colors hover:bg-accent/40">
            <input
              type="checkbox"
              checked={showDiscount}
              onChange={(e) => setShowDiscount(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-input accent-primary"
            />
            <div>
              <span className="text-sm font-medium">{t("quotes.showDiscountPdf")}</span>
              <p className="text-xs text-muted-foreground">
                {t("quotes.discountPdfPlaceholder")}
              </p>
            </div>
          </label>

          {isExcel ? null : (
            <label className="flex cursor-pointer items-start gap-3 rounded-[var(--radius-md)] border border-border bg-muted/40 px-4 py-3 transition-colors hover:bg-accent/40">
              <input
                type="checkbox"
                checked={showTotalSummary}
                onChange={(e) => setShowTotalSummary(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-input accent-primary"
              />
              <div>
                <span className="text-sm font-medium">{t("quotes.showTotalPdf")}</span>
                <p className="text-xs text-muted-foreground">
                  {t("quotes.totalPdfPlaceholder")}
                </p>
              </div>
            </label>
          )}
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={exporting}
          >
            {t("common.cancel")}
          </Button>
          <Button type="button" onClick={handleExport} disabled={exporting}>
            {exporting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            {isExcel ? t("quotes.exportExcel") : t("quotes.exportPdf")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
