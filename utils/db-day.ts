/** mysql2 vraća DATE kao Date (ponoć po UTC); aplikacija radi sa "2027-01-15". */
export function toDay(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  if (typeof value === "string") return value.slice(0, 10);
  return Number.isNaN(value.getTime()) ? null : value.toISOString().slice(0, 10);
}
