"use client";

import { TabLens, TabMark } from "@/components/glass/tab-lens";
import { useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { useTranslations } from "@/lib/i18n/locale-provider";
import type { Currency } from "@/lib/currency";
import type { ImportPreviewDiff } from "@/types";
import { formatAmount } from "@/utils/format";

export type ImportPreview = ImportPreviewDiff & { rowCount: number };
type Kind = "added" | "updated" | "unchanged" | "removed" | "issues";

/** Koliko je proizvoda nađeno i šta se menja, pre nego što se išta sačuva. */
export function ImportChanges({
  preview,
  replacing,
  currency,
}: {
  preview: ImportPreview;
  replacing: boolean;
  currency: Currency;
}) {
  const t = useTranslations();
  const issues = preview.issues ?? [];
  const parts: { kind: Kind; label: string; count: number }[] = [
    { kind: "updated", label: t("upload.tabUpdated"), count: preview.updated },
    { kind: "added", label: t("upload.tabAdded"), count: preview.added },
    { kind: "unchanged", label: t("upload.tabUnchanged"), count: preview.unchanged },
    { kind: "removed", label: t("upload.tabRemoved"), count: replacing ? preview.removed : 0 },
  ];
  const shown = parts.filter((part) => part.count > 0);
  const tabs = issues.length
    ? [...shown, { kind: "issues" as const, label: t("upload.tabIssues"), count: issues.length }]
    : shown;

  const [picked, setPicked] = useState<Kind | null>(null);
  const openable = tabs.filter((tab) => tab.kind !== "unchanged");
  /* „Nestaje” se gubi kad se promeni način uvoza, pa izbor mora da se proveri. */
  const active = (openable.find((tab) => tab.kind === picked) ?? openable[0])?.kind;
  const money = (value: number) => formatAmount(value, currency);

  return (
    <div className="up-result flex min-h-0 flex-1 flex-col">
      <div className="px-3 pt-5">
        <p className="flex items-baseline gap-2.5">
          <span className="text-[40px] font-semibold leading-none tracking-[-0.04em] tabular-nums">
            {preview.rowCount}
          </span>
          <span className="text-sm text-muted-foreground">{t("upload.found")}</span>
        </p>
        <div className="up-bar mt-4" data-pick={active} aria-hidden>
          {shown.map((part) => (
            <span
              key={part.kind}
              data-kind={part.kind}
              data-on={active === "issues" || part.kind === active || undefined}
              style={{ flexGrow: part.count }}
            />
          ))}
        </div>
      </div>

      <div data-glass-host="" className="up-tabs relative isolate mt-3" role="group" aria-label={t("upload.tabsLabel")}>
        {active ? <TabLens value={active} /> : null}
        {tabs.map((tab) => (
          <button
            key={tab.kind}
            type="button"
            className="up-tab"
            data-glass-option={tab.kind === "unchanged" ? undefined : ""}
            data-kind={tab.kind}
            disabled={tab.kind === "unchanged"}
            aria-pressed={tab.kind === "unchanged" ? undefined : tab.kind === active}
            onClick={() => setPicked(tab.kind)}
          >
            {tab.kind === active ? <TabMark className="up-tab__mark" /> : null}
            <span className="relative z-20">
              {tab.label} <b>{tab.count}</b>
            </span>
          </button>
        ))}
      </div>

      {active ? (
        <ul key={active} className="up-list mt-2 border-t border-border" tabIndex={0}>
          {active === "updated"
            ? preview.sampleUpdated.map((row) => (
                <Row key={row.sku} sku={row.sku} name={row.name}>
                  {Math.abs(row.oldPrice - row.newPrice) > 0.001 ? (
                    <span className="inline-flex items-center gap-2">
                      <s className="text-[13px] text-muted-foreground">{money(row.oldPrice)}</s>
                      {row.newPrice > row.oldPrice ? (
                        <ArrowUp className="h-3.5 w-3.5" />
                      ) : (
                        <ArrowDown className="h-3.5 w-3.5" />
                      )}
                      <span className="font-medium">{money(row.newPrice)}</span>
                    </span>
                  ) : (
                    <span className="text-[13px] text-muted-foreground">
                      {t("upload.otherChange")}
                    </span>
                  )}
                </Row>
              ))
            : active === "issues"
              ? issues.map((issue, i) => (
                  <Row key={i} sku={issue.sku || "—"} name={issue.name}>
                    <span className="text-[13px] text-muted-foreground">
                      {t(`upload.issue_${issue.kind}`)}
                    </span>
                  </Row>
                ))
              : (active === "added" ? preview.sampleAdded : preview.sampleRemoved).map((row) => (
                  <Row key={row.sku} sku={row.sku} name={row.name}>
                    <span className="font-medium">{money(row.price)}</span>
                  </Row>
                ))}
        </ul>
      ) : (
        <p className="px-3 py-6 text-sm text-muted-foreground">{t("upload.nothingChanges")}</p>
      )}
    </div>
  );
}

function Row({
  sku,
  name,
  children,
}: {
  sku: string;
  name: string;
  children: React.ReactNode;
}) {
  return (
    <li className="up-row">
      <span className="text-[13px] tabular-nums text-muted-foreground">{sku}</span>
      <span className="min-w-0 break-words">{name}</span>
      <span className="up-row__end">{children}</span>
    </li>
  );
}
