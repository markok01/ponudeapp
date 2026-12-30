import { quoteDisplayStatus, type QuoteStatus } from "@/lib/quote-status";
import { useTranslations } from "@/lib/i18n/locale-provider";
import { cn } from "@/lib/utils";

/** Prazna tačka je započeto, puna je otišlo kupcu, a boja znači odgovor ili istek. */
const DOT: Record<QuoteStatus, string> = {
  draft: "border-[1.5px] border-muted-foreground/70",
  sent: "bg-foreground",
  accepted: "bg-success",
  rejected: "bg-destructive",
  expired: "bg-amber-500",
};

export function QuoteStatusBadge({
  status,
  validUntil,
  className,
}: {
  status: QuoteStatus;
  validUntil?: string | null;
  className?: string;
}) {
  const t = useTranslations();
  const shown = quoteDisplayStatus({ status, valid_until: validUntil ?? null });

  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 whitespace-nowrap text-[13px] text-muted-foreground",
        className,
      )}
    >
      <span aria-hidden className={cn("size-[7px] shrink-0 rounded-full", DOT[shown])} />
      {t(`quotes.status.${shown}`)}
    </span>
  );
}
