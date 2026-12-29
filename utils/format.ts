import {
  type Currency,
  currencyNumberLocale,
  DEFAULT_CURRENCY,
  normalizeCurrency,
} from "@/lib/currency";

export function formatCurrency(
  value: number,
  currency: Currency | string = DEFAULT_CURRENCY,
): string {
  const code = normalizeCurrency(currency);
  return new Intl.NumberFormat(currencyNumberLocale(code), {
    style: "currency",
    currency: code,
    minimumFractionDigits: 2,
  }).format(value);
}

export function formatDate(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("sr-RS", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

/** Datum bez vremena, za rok važenja. */
export function formatDay(value: string): string {
  return new Intl.DateTimeFormat("sr-RS", { dateStyle: "medium" }).format(
    new Date(`${value.slice(0, 10)}T12:00:00`),
  );
}

/** Iznos bez oznake valute, kad valuta već piše pored. */
export function formatAmount(value: number, currency: Currency): string {
  return new Intl.NumberFormat(currencyNumberLocale(normalizeCurrency(currency)), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

/** 4.200.000 → "4,2 MB"; decimalni zarez kao u ostatku aplikacije. */
export function formatFileSize(bytes: number): string {
  if (bytes < 1000) return `${bytes} B`;
  const [value, unit] = bytes < 1_000_000 ? [bytes / 1000, "KB"] : [bytes / 1_000_000, "MB"];
  return `${value.toLocaleString("sr-RS", { maximumFractionDigits: value < 10 ? 1 : 0 })} ${unit}`;
}
