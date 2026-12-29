"use client";

import { GripHorizontal } from "lucide-react";
import { usePointerDrag } from "@/hooks/use-pointer-drag";
import { useQuoteWorkspaceLayout } from "@/components/quotes/quote-workspace-layout-context";
import { useTranslations } from "@/lib/i18n/locale-provider";

export function RowHeightHandle() {
  const t = useTranslations();
  const { resizeRowHeight } = useQuoteWorkspaceLayout();
  const { onPointerDown } = usePointerDrag("y", resizeRowHeight);

  return (
    <button
      type="button"
      title={t("quotes.resizeRows")}
      aria-label={t("quotes.resizeRows")}
      onPointerDown={onPointerDown}
      className="qw-pill hidden shrink-0 cursor-row-resize touch-none lg:inline-flex"
    >
      <GripHorizontal className="h-3.5 w-3.5" aria-hidden />
      {t("quotes.rows")}
    </button>
  );
}
