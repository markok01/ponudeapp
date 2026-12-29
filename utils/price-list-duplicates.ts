import type { PriceListIssue, PriceListRow } from "@/types/price-list";
import { isMissingCode } from "@/utils/price-list-columns";

export type FoundProduct = { row: PriceListRow; oldCode: string };

/**
 * Ista šifra na dva različita proizvoda: poslednji je zadržava (kao i do sada),
 * a raniji dobija svoju staru šifru, da se ne izgubi.
 */
export function separateDuplicates(
  found: FoundProduct[],
  issues: PriceListIssue[],
): PriceListRow[] {
  const lastWith = new Map<string, number>();
  found.forEach((item, i) => lastWith.set(item.row.sku, i));

  const kept: PriceListRow[] = [];
  found.forEach(({ row, oldCode }, i) => {
    const winner = lastWith.get(row.sku)!;
    if (winner === i) {
      kept.push(row);
      return;
    }
    if (found[winner].row.name === row.name) return;
    const free = oldCode && !isMissingCode(oldCode) && !lastWith.has(oldCode);
    issues.push({ kind: free ? "duplicate" : "skipped", sku: row.sku, name: row.name });
    if (!free) return;
    lastWith.set(oldCode, i);
    kept.push({ ...row, sku: oldCode });
  });
  return kept.map((row, index) => ({ ...row, sort_order: index }));
}

/** Red bez cene nije problem ako isti proizvod niže ima cenu. */
export function relevantIssues(issues: PriceListIssue[], rows: PriceListRow[]): PriceListIssue[] {
  const imported = new Set(rows.map((r) => `${r.sku}|${r.name}`));
  return issues.filter((i) => i.kind !== "skipped" || !imported.has(`${i.sku}|${i.name}`));
}
