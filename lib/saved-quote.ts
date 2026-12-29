import type { QuoteWithItems } from "@/types";

/** Koliko dugo se pamti; strana ponude ionako odmah učita svežu. */
const KEEP = 10_000;

/**
 * Upravo sačuvana ponuda, učitana pre nego što se otvori njena strana.
 * Tako je strana cela čim talas pređe preko ekrana, bez učitavanja.
 */
let saved: { quote: QuoteWithItems; at: number } | null = null;

export async function prepareSavedQuote(id: number) {
  try {
    const res = await fetch(`/api/quotes/${id}`);
    if (res.ok) saved = { quote: (await res.json()) as QuoteWithItems, at: Date.now() };
  } catch {
    // Strana ponude će je učitati sama.
  }
}

export function readSavedQuote(id: string) {
  return saved && String(saved.quote.id) === id && Date.now() - saved.at < KEEP
    ? saved.quote
    : null;
}
