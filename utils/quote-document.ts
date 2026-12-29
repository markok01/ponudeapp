import type { QuoteItemWithProduct } from "@/types";
import { normalizeCurrency } from "@/lib/currency";
import { inferMeasureUnit } from "@/utils/measure-unit";

/** Zajedničko za PDF i njegov pregled na ekranu; bez jsPDF-a, da pregled ostane lagan. */

export function formatPdfMoney(value: number, currency = "RSD"): string {
  const amount = new Intl.NumberFormat("sr-RS", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
  return `${amount} ${normalizeCurrency(currency)}`;
}

export function formatPdfDiscount(percent: number): string {
  if (!Number.isFinite(percent) || percent === 0) return "—";
  const rounded = Math.round(percent * 100) / 100;
  const text = Number.isInteger(rounded)
    ? String(rounded)
    : rounded.toLocaleString("sr-RS", {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      });
  return `${text} %`;
}

export function pdfMeasureUnit(item: QuoteItemWithProduct): string {
  return item.measure_unit?.trim() || inferMeasureUnit(item.name, item.category);
}

export function groupQuoteItemsByBrand(
  items: QuoteItemWithProduct[],
): { label: string; items: QuoteItemWithProduct[] }[] {
  const sorted = [...items].sort((a, b) => {
    const order = a.sort_order - b.sort_order;
    if (order !== 0) return order;
    return a.id - b.id;
  });

  const groups: { label: string; items: QuoteItemWithProduct[] }[] = [];

  for (const item of sorted) {
    const label = item.category?.trim() || "Ostalo";
    const last = groups[groups.length - 1];
    if (last && last.label === label) {
      last.items.push(item);
    } else {
      groups.push({ label, items: [item] });
    }
  }

  return groups;
}
