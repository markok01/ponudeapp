/**
 * Cena ukucana u polje, sa tačkom za hiljade: „3.927,21“ je 3927,21, a ne 3,92.
 * Tačka bez zareza je decimalna („12.5“), osim kad odvaja tačno po tri cifre („1.250“).
 */
export function parseTypedPrice(raw: string): number | null {
  let text = raw.replace(/\s/g, "");
  if (!text) return null;
  if (text.includes(",") || /^\d{1,3}(\.\d{3})+$/.test(text)) {
    text = text.replace(/\./g, "").replace(",", ".");
  }
  const parsed = parseFloat(text);
  return Number.isNaN(parsed) ? null : parsed;
}
