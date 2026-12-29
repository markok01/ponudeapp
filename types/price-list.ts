export interface PriceListRow {
  sku: string;
  name: string;
  category: string | null;
  price: number;
  pdv_percent?: number;
  /** Red u Excel cenovniku (0-based), za identičan redosled prikaza. */
  sort_order?: number;
}

/** Red koji vredi pogledati pre čuvanja cenovnika. */
export interface PriceListIssue {
  /** oldCode: nema nove šifre · duplicate: ista šifra na dva proizvoda · skipped: red bez šifre ili cene */
  kind: "oldCode" | "duplicate" | "skipped";
  sku: string;
  name: string;
}

export interface PriceListImportResult {
  issues: PriceListIssue[];
  rows: PriceListRow[];
  source: "xlsx" | "pdf";
  convertedFromPdf: boolean;
}
