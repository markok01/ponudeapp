"use client";

import type { QuoteItemWithProduct } from "@/types";
import { type Currency } from "@/lib/currency";
import { useTranslations } from "@/lib/i18n/locale-provider";
import { formatAmount } from "@/utils/format";
import {
  quoteLineGrossAfterDiscount,
  quoteLineNetAfterDiscount,
  unitPriceWithPdv,
} from "@/utils/prices";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { HorizontalScroll } from "@/components/ui/horizontal-scroll";
import { TruncatedProductName } from "@/components/ui/product-name-tooltip";

interface QuoteDetailItemsProps {
  items: QuoteItemWithProduct[];
  currency: Currency;
}

/** Stavke gotove ponude; valuta piše uz ukupan iznos ispod. */
export function QuoteDetailItems({ items, currency }: QuoteDetailItemsProps) {
  const t = useTranslations();
  const rows = items.map((item) => ({
    item,
    unitNet: formatAmount(item.unit_price, currency),
    unitGross: formatAmount(unitPriceWithPdv(item.unit_price, item.pdv_percent), currency),
    net: formatAmount(
      quoteLineNetAfterDiscount(item.unit_price, item.discount_percent, item.qty),
      currency,
    ),
    gross: formatAmount(
      quoteLineGrossAfterDiscount(
        item.unit_price,
        item.discount_percent,
        item.pdv_percent,
        item.qty,
      ),
      currency,
    ),
    discount: `${String(item.discount_percent).replace(".", ",")} %`,
  }));

  return (
    <div className="qd-items">
      <ul className="qd-items__list tabular-nums">
        {rows.map(({ item, unitNet, unitGross, net, gross, discount }) => (
          <li key={item.id} className="flex items-center gap-3 py-2 pl-3 pr-2">
            <div className="min-w-0 flex-1 [&>span]:block">
              <TruncatedProductName
                name={item.name}
                lines={2}
                className="text-[14px] font-medium leading-snug"
              />
              <p className="mt-0.5 text-[11px] leading-4 text-muted-foreground">
                <span className="whitespace-nowrap">
                  {item.sku} · {item.qty} × {unitNet} ·
                </span>{" "}
                <span className="whitespace-nowrap">
                  {t("quotes.incVat")} {unitGross}
                </span>
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-[14px] font-semibold leading-5">{gross}</p>
              <p className="text-[11px] leading-4 text-muted-foreground">
                {item.discount_percent ? (
                  <>
                    <span className="sr-only">{t("quotes.discount")} </span>
                    <span className="font-semibold text-foreground">−{discount}</span>
                    {" · "}
                  </>
                ) : null}
                {net}
              </p>
            </div>
          </li>
        ))}
      </ul>

      <HorizontalScroll className="qd-items__table">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("products.sku")}</TableHead>
              <TableHead className="w-full">{t("quotes.product")}</TableHead>
              <TableHead className="text-center">{t("quotes.qty")}</TableHead>
              <TableHead className="whitespace-nowrap text-right">{t("quotes.exVatPerUnit")}</TableHead>
              <TableHead className="whitespace-nowrap text-right">{t("quotes.incVatPerUnit")}</TableHead>
              <TableHead className="text-center">{t("quotes.discount")}</TableHead>
              <TableHead className="whitespace-nowrap text-right">{t("quotes.totalExVat")}</TableHead>
              <TableHead className="whitespace-nowrap text-right">{t("quotes.totalIncVat")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="tabular-nums">
            {rows.map(({ item, unitNet, unitGross, net, gross, discount }) => (
              <TableRow key={item.id} className="[&>td]:h-11">
                <TableCell className="whitespace-nowrap rounded-l-xl text-muted-foreground">
                  {item.sku}
                </TableCell>
                <TableCell className="min-w-40 max-w-0 font-medium [&>span]:block">
                  <TruncatedProductName name={item.name} />
                </TableCell>
                <TableCell className="text-center text-muted-foreground">{item.qty}</TableCell>
                <TableCell className="whitespace-nowrap text-right">{unitNet}</TableCell>
                <TableCell className="whitespace-nowrap text-right text-muted-foreground">
                  {unitGross}
                </TableCell>
                <TableCell
                  className={
                    item.discount_percent
                      ? "whitespace-nowrap text-center font-semibold"
                      : "whitespace-nowrap text-center text-muted-foreground"
                  }
                >
                  {discount}
                </TableCell>
                <TableCell className="whitespace-nowrap text-right text-muted-foreground">{net}</TableCell>
                <TableCell className="whitespace-nowrap rounded-r-xl text-right font-semibold">
                  {gross}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </HorizontalScroll>
    </div>
  );
}
