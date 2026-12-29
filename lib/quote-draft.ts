import type { QuoteLineDraft } from "@/types";
import type { Currency } from "@/lib/currency";

export interface QuoteBuilderDraft {
  customerName: string;
  customerId?: number | null;
  note: string;
  validUntil: string;
  currency?: Currency;
  lines: QuoteLineDraft[];
  /** Stanje ponude od kog je izmena krenula; ako se u međuvremenu promenila, nacrt ne važi. */
  basedOn?: string;
}

export function quoteDraftStorageKey(quoteId?: number): string {
  return quoteId ? `ponudeapp-quote-edit-${quoteId}` : "ponudeapp-quote-new";
}

/**
 * U pregledaču nacrt pripada prozoru. Instalirana aplikacija ima samo jedan prozor, a
 * telefon je gasi čim zatreba memorija, pa tamo nacrt mora da preživi i gašenje.
 */
function draftStore(): Storage | null {
  try {
    if (typeof window === "undefined") return null;
    return window.matchMedia("(display-mode: standalone)").matches ? localStorage : sessionStorage;
  } catch {
    return null;
  }
}

/** Istekla prijava prekida rad usred izmene: nacrt tada ostaje za posle prijave. */
let keepOnLeave = false;
export function keepDraftsOnLeave(): void {
  keepOnLeave = true;
}

/** Izmena napuštena svojom voljom se odbacuje, kao i do sada. */
export function dropAbandonedDraft(key: string): void {
  if (!keepOnLeave) clearQuoteDraft(key);
}

/** Odjava na deljenom telefonu ne ostavlja nacrte sledećem korisniku. */
export function forgetKeptDrafts(): void {
  const store = draftStore();
  if (!store || store === sessionStorage) return;
  for (const key of Object.keys(store)) {
    if (key.startsWith("ponudeapp-quote-new") || key.startsWith("ponudeapp-quote-edit-") || key === SHELF_KEY)
      store.removeItem(key);
  }
}

export function loadQuoteDraft(key: string): QuoteBuilderDraft | null {
  const store = draftStore();
  if (!store) return null;
  try {
    const raw = store.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as QuoteBuilderDraft;
  } catch {
    return null;
  }
}

export function saveQuoteDraft(key: string, draft: QuoteBuilderDraft): void {
  const store = draftStore();
  if (!store) return;
  try {
    store.setItem(key, JSON.stringify(draft));
  } catch {
    /* quota */
  }
}

export function clearQuoteDraft(key: string): void {
  const store = draftStore();
  if (!store) return;
  store.removeItem(key);
}

/** Nedovršene ponude sklonjene kad se krene nova za drugog kupca. */
const SHELF_KEY = "ponudeapp-quote-shelf";
const SHELF_SIZE = 4;

export function hasDraftContent(draft: QuoteBuilderDraft | null): draft is QuoteBuilderDraft {
  return Boolean(draft?.lines?.length);
}

export function loadShelf(): QuoteBuilderDraft[] {
  const store = draftStore();
  if (!store) return [];
  try {
    const saved = JSON.parse(store.getItem(SHELF_KEY) ?? "[]") as unknown;
    return Array.isArray(saved) ? (saved as QuoteBuilderDraft[]) : [];
  } catch {
    return [];
  }
}

export function saveShelf(drafts: QuoteBuilderDraft[]): void {
  const store = draftStore();
  if (!store) return;
  try {
    store.setItem(SHELF_KEY, JSON.stringify(drafts.slice(0, SHELF_SIZE)));
  } catch {
    /* quota */
  }
}

export function hasInvalidDiscount(lines: QuoteLineDraft[]): boolean {
  return lines.some((l) => l.discount_percent < 0 || l.discount_percent > 100);
}
