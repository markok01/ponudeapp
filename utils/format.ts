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

export function formatTime(value: string | Date): string {
  return new Intl.DateTimeFormat("sr-RS", { timeStyle: "short" }).format(new Date(value));
}

/** „Danas“, „Juče“ ili „Ponedeljak, 28. decembar“; godina samo kad nije tekuća. */
export function dayHeading(
  day: Date,
  locale: "sr" | "en",
  words: { today: string; yesterday: string },
): string {
  const now = new Date();
  if (day.toDateString() === now.toDateString()) return words.today;
  const before = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (day.toDateString() === before.toDateString()) return words.yesterday;
  const text = new Intl.DateTimeFormat(locale === "sr" ? "sr-Latn-RS" : "en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    ...(day.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
  }).format(day);
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Oblik reči uz broj: 1 kupac, 2 kupca, 5 kupaca; na engleskom samo jednina i množina. */
export function countForm(count: number): "one" | "few" | "many" {
  const ten = count % 10;
  const hundred = count % 100;
  if (ten === 1 && hundred !== 11) return "one";
  if (ten >= 2 && ten <= 4 && (hundred < 12 || hundred > 14)) return "few";
  return "many";
}
