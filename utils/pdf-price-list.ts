import type { PriceListIssue, PriceListRow } from "@/types/price-list";
import type { PdfDocumentTables, PdfRow } from "@/utils/pdf-table";
import { relevantIssues, separateDuplicates, type FoundProduct } from "@/utils/price-list-duplicates";
import {
  buildHeaderMap,
  extractBrendDashBrand,
  isMissingCode,
  isPureColumnHeaderRow,
  parsePdvPercent,
  parsePriceHint,
  resolveSku,
  sanitizePriceListRow,
  withUnlabelledNova,
  type ColumnKind,
} from "@/utils/price-list-columns";

type Columns = Partial<Record<ColumnKind, number>>;

function columnsFromRow(row: PdfRow): Columns | null {
  if (!isPureColumnHeaderRow(row.texts)) return null;
  const cols = withUnlabelledNova(buildHeaderMap(row.texts), row.texts);
  return cols.name && cols.price ? cols : null;
}

/** Red sa jednim natpisom je naslov grupe (brend) za proizvode ispod. */
function brandLabel(row: PdfRow): string | null {
  const filled = row.texts.filter(Boolean);
  const dashed = extractBrendDashBrand(filled);
  if (dashed) return dashed;
  if (filled.length !== 1) return null;
  const label = filled[0];
  if (label.length < 2 || label.length >= 80 || /^[\d\s.,/%-]+$/.test(label)) return null;
  return label;
}

/**
 * Proizvodi iz tabela PDF-a. null kad u PDF-u nema zaglavlja cenovnika
 * (šifra, artikal, cena), pa se kolone ne mogu pouzdano znati.
 */
export function priceListFromPdf(
  document: PdfDocumentTables,
): { rows: PriceListRow[]; issues: PriceListIssue[] } | null {
  const rows = document.pages.flatMap((page) => page.rows);
  const first = rows.findIndex((row) => columnsFromRow(row));
  if (first < 0) return null;

  const firstCols = columnsFromRow(rows[first]) as Columns;
  let cols = firstCols;
  let brand: string | null = null;
  const found: FoundProduct[] = [];
  const issues: PriceListIssue[] = [];

  rows.forEach((row, index) => {
    const header = columnsFromRow(row);
    if (header) {
      /* Šifre ne menjaju mesto usred cenovnika: dobavljač ume da zameni natpise
         „šifra” i „nova šifra” u jednom zaglavlju, a kolone ostanu iste. */
      cols =
        firstCols.novaSifra && header.name === firstCols.name
          ? { ...header, sku: firstCols.sku, novaSifra: firstCols.novaSifra }
          : header;
      return;
    }

    const at = (kind: ColumnKind) => (cols[kind] ? (row.texts[cols[kind]! - 1] ?? "") : "");
    const name = at("name");
    const price = /\d/.test(at("price")) ? parsePriceHint(at("price")) : null;

    if (price == null) {
      /* Naslov lista iznad prve tabele nije brend; brend prve grupe jeste. */
      const label = row.inTable || index > first ? brandLabel(row) : null;
      if (label) brand = label;
      else if (name && /\d/.test(at("sku") + at("novaSifra"))) {
        issues.push({ kind: "skipped", sku: resolveSku(at("sku"), at("novaSifra")), name });
      }
      return;
    }

    const sku = resolveSku(at("sku"), at("novaSifra"));
    const product = sanitizePriceListRow({
      sku,
      name,
      category: at("category") || brand,
      price,
      pdv_percent: at("pdv") ? parsePdvPercent(at("pdv")) : 20,
    });
    if (!product) {
      if (name) issues.push({ kind: "skipped", sku, name });
      return;
    }
    if (cols.novaSifra && isMissingCode(at("novaSifra"))) {
      issues.push({ kind: "oldCode", sku, name });
    }
    found.push({ row: product, oldCode: at("sku") });
  });

  const products = separateDuplicates(found, issues);
  return { rows: products, issues: relevantIssues(issues, products) };
}
