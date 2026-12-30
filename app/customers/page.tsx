"use client";

import { useCallback, useState } from "react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { CustomersPanel } from "@/components/customers/customers-panel";
import { useTranslations } from "@/lib/i18n/locale-provider";
import { countForm } from "@/utils/format";

export default function CustomersPage() {
  const t = useTranslations();
  const [counts, setCounts] = useState<{ all: number; withoutQuotes: number }>();
  const showCounts = useCallback(
    (all: number, withoutQuotes: number) => setCounts({ all, withoutQuotes }),
    [],
  );

  return (
    <DashboardShell
      title={t("customers.title")}
      /* Prazan red čuva mesto dok se ne prebroji. */
      description={
        counts
          ? [
              t(`customers.count.${countForm(counts.all)}`, { count: counts.all }),
              counts.withoutQuotes
                ? t("customers.withoutQuotes", { count: counts.withoutQuotes })
                : null,
            ]
              .filter(Boolean)
              .join(" · ")
          : "\u00a0"
      }
    >
      <CustomersPanel onCounts={showCounts} />
    </DashboardShell>
  );
}
