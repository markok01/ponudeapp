"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import { Columns3, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { errorText, sharedGet } from "@/lib/client-api";
import { CatalogList } from "@/components/quotes/catalog-list";
import { CatalogMobileToolbar } from "@/components/quotes/catalog-mobile-toolbar";
import { QuoteLineCards } from "@/components/quotes/quote-line-cards";
import { QuoteLinesTable } from "@/components/quotes/quote-lines-table";
import {
  QuoteWorkspaceLayoutProvider,
  useQuoteWorkspaceLayout,
} from "@/components/quotes/quote-workspace-layout-context";
import { QuoteWorkspaceSplit } from "@/components/quotes/quote-workspace-split";
import { prepareSavedQuote } from "@/lib/saved-quote";
import type { QuoteWorkspaceMobileTab } from "@/components/quotes/quote-workspace-mobile-tabs";
import { QuoteTerms } from "@/components/quotes/quote-terms";
import { QuoteWorkspaceMeta } from "@/components/quotes/quote-workspace-meta";
import { RowHeightHandle } from "@/components/quotes/row-height-handle";
import { FinishQuoteButton } from "@/components/quotes/finish-quote-button";
import { SaveButton } from "@/components/ui/action-buttons";
import { SearchInput } from "@/components/ui/search-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ProductsSkeleton } from "@/components/ui/page-skeletons";
import {
  clearQuoteDraft,
  dropAbandonedDraft,
  hasInvalidDiscount,
  loadQuoteDraft,
  quoteDraftStorageKey,
  saveQuoteDraft,
  type QuoteBuilderDraft,
} from "@/lib/quote-draft";
import { fetchAppSettings } from "@/lib/app-settings";
import { DEFAULT_CURRENCY, normalizeCurrency, type Currency } from "@/lib/currency";
import { useSettledValue } from "@/hooks/use-settled-value";
import { useTranslations } from "@/lib/i18n/locale-provider";
import type {
  Customer,
  PriceListRecord,
  Product,
  QuoteLineDraft,
  QuoteWithItems,
} from "@/types";
import { formatCurrency } from "@/utils/format";
import { sumQuoteGross, sumQuoteNet } from "@/utils/prices";
import { cn } from "@/lib/utils";
import "./quote-workspace.css";

/** Strana ponude, učitana dok se ponuda čuva. */
export type SavedQuoteView = ComponentType<{ id: string }>;

export interface QuoteBuilderProps {
  mode?: "create" | "edit";
  quoteId?: number;
  duplicateFromId?: number;
  /** Broj ponude koja se menja, za naslov. */
  quoteLabel?: string;
  /** Ponuda koju je strana već učitala, da se ne traži dva puta. */
  loaded?: QuoteWithItems | null;
  /** Prikazuje upravo sačuvanu novu ponudu umesto ove strane. */
  onOpenSaved?: (id: number, view: SavedQuoteView) => void;
}

const ALL_CATALOG_PAGE_SIZE = 5_000;

/** Nova ponuda se završava jednim pritiskom; izmena postojeće se čuva i može da se poništi. */
function SaveQuoteButton({
  mode,
  saveQuote,
  openSaved,
  className,
}: {
  mode: "create" | "edit";
  saveQuote: () => Promise<void>;
  openSaved: () => void;
  className?: string;
}) {
  const t = useTranslations();
  return mode === "edit" ? (
    // Čuvanje uzima današnje cene iz cenovnika, pa se posle ne bi moglo tačno
    // vratiti: zato se upisuje tek kad istekne vreme za Poništi.
    <SaveButton
      commitOn="fuse"
      duration={3000}
      className={cn("w-full", className)}
      onCommit={saveQuote}
      onSettled={openSaved}
    >
      {t("quotes.saveChanges")}
    </SaveButton>
  ) : (
    <FinishQuoteButton className={className} onFinish={saveQuote} onOpen={openSaved} />
  );
}

function quoteToLines(quote: QuoteWithItems): QuoteLineDraft[] {
  return quote.items.map((item) => {
    const product: Product = {
      id: item.product_id,
      price_list_id: 0,
      sku: item.sku,
      name: item.name,
      category: item.category,
      price: item.unit_price,
      pdv_percent: item.pdv_percent,
      measure_unit: item.measure_unit,
      sort_order: item.sort_order,
      active: true,
      created_at: quote.created_at,
    };
    return {
      product,
      discount_percent: item.discount_percent,
      qty: item.qty,
    };
  });
}

export function QuoteBuilder({
  mode = "create",
  quoteId,
  duplicateFromId,
  quoteLabel,
  loaded,
  onOpenSaved,
}: QuoteBuilderProps) {
  const t = useTranslations();
  const router = useRouter();
  const draftKey = quoteDraftStorageKey(mode === "edit" ? quoteId : undefined);
  const hydratedRef = useRef(false);

  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [catalogTotal, setCatalogTotal] = useState(0);
  const [catalogCategories, setCatalogCategories] = useState<string[]>([]);
  const [customerName, setCustomerName] = useState("");
  const [customerId, setCustomerId] = useState<number | null>(null);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [note, setNote] = useState("");
  const [validUntil, setValidUntil] = useState("");
  const [currency, setCurrency] = useState<Currency>(DEFAULT_CURRENCY);
  const [catalogCurrency, setCatalogCurrency] = useState<Currency>(DEFAULT_CURRENCY);
  const [lines, setLines] = useState<QuoteLineDraft[]>([]);
  const [activeProductId, setActiveProductId] = useState<number | null>(null);
  const [spoken, setSpoken] = useState("");
  const [discountDraft, setDiscountDraft] = useState<Record<number, string>>({});
  const [search, setSearch] = useState("");
  const wanted = useSettledValue(search.trim());
  const [category, setCategory] = useState("all");
  const [loading, setLoading] = useState(true);
  /** Ponuda kakva je bila kad je izmena krenula. */
  const basedOn = useRef<string | undefined>(undefined);
  const untouched = useRef<string | undefined>(undefined);
  const savedId = useRef<number | null>(null);
  const savedView = useRef<SavedQuoteView | null>(null);

  const request = useRef(0);
  const fetchCatalog = useCallback(async () => {
    // Sporiji odgovor na staru pretragu ne sme da prekrije noviji.
    const turn = ++request.current;
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: "1",
        pageSize: String(ALL_CATALOG_PAGE_SIZE),
      });
      if (wanted) params.set("search", wanted);
      if (category !== "all") params.set("category", category);

      const res = await fetch(`/api/products?${params}`, { credentials: "include" });
      const data = await res.json();
      if (request.current !== turn) return;
      if (!res.ok) throw new Error(data.error);

      setCatalogTotal(data.total ?? 0);
      setCatalogCategories(Array.isArray(data.categories) ? data.categories : []);
      setAllProducts(data.products ?? []);
    } catch {
      if (request.current === turn) toast.error(t("products.loadFailed"));
    } finally {
      if (request.current === turn) setLoading(false);
    }
  }, [wanted, category, t]);

  useEffect(() => {
    void fetchCatalog();
  }, [fetchCatalog]);

  useEffect(() => {
    async function loadCustomers() {
      try {
        const res = await fetch("/api/customers");
        const data = res.ok ? await res.json() : [];
        setCustomers(Array.isArray(data) ? data : []);
      } catch {
        /* optional */
      }
    }
    void loadCustomers();
  }, []);

  useEffect(() => {
    void sharedGet<PriceListRecord[]>("/api/price-lists")
      .then(({ ok, data: lists }) => {
        if (!ok || !Array.isArray(lists)) return;
        const active = lists.find((l) => l.active) ?? lists[0];
        if (active?.currency) {
          setCatalogCurrency(normalizeCurrency(active.currency));
        }
      })
      .catch(() => {
        /* optional */
      });
  }, []);

  useEffect(() => {
    if (hydratedRef.current) return;
    let cancelled = false;

    async function hydrate() {
      const sourceId = mode === "edit" ? quoteId : duplicateFromId;
      if (sourceId) {
        try {
          let quote = mode === "edit" ? loaded : null;
          if (!quote) {
            const res = await fetch(`/api/quotes/${sourceId}`);
            const data = await res.json();
            if (!res.ok) throw new Error(data.error);
            quote = data as QuoteWithItems;
          }
          if (cancelled) return;
          basedOn.current = JSON.stringify(quote);
          const kept = mode === "edit" ? loadQuoteDraft(draftKey) : null;
          if (kept?.basedOn === basedOn.current) {
            // Strana je osvežena ili je pukla usred izmene: nastavlja se gde se stalo.
            untouched.current = "";
            setCustomerName(kept.customerName);
            setCustomerId(kept.customerId ?? null);
            setNote(kept.note);
            setValidUntil(kept.validUntil);
            setCurrency(normalizeCurrency(kept.currency));
            setLines(kept.lines);
            hydratedRef.current = true;
            toast.message(t("quotes.draftLoaded"));
            return;
          }
          if (mode === "edit" || quote.customer_id) {
            setCustomerId(quote.customer_id);
            setCustomerName(quote.customer_name);
          } else {
            setCustomerId(null);
            setCustomerName(`${quote.customer_name} ${t("quotes.duplicateSuffix")}`);
          }
          setNote(quote.note ?? "");
          setValidUntil(quote.valid_until ?? "");
          setCurrency(normalizeCurrency(quote.currency));
          setLines(quoteToLines(quote));
          hydratedRef.current = true;
          return;
        } catch {
          if (cancelled) return;
          toast.error(t("products.loadFailed"));
        }
      }

      const saved = loadQuoteDraft(draftKey);
      if (saved && mode === "create" && !duplicateFromId) {
        setCustomerName(saved.customerName);
        setCustomerId(saved.customerId ?? null);
        setNote(saved.note);
        setValidUntil(saved.validUntil);
        if (saved.currency) setCurrency(normalizeCurrency(saved.currency));
        setLines(saved.lines);
        if (saved.lines.length) toast.message(t("quotes.draftLoaded"));
      }
      // Ponuda započeta na početnoj strani nosi samo kupca, bez valute.
      if (mode === "create" && (duplicateFromId || !saved?.currency)) {
        try {
          const [settings, listsRes] = await Promise.all([
            fetchAppSettings(),
            sharedGet<PriceListRecord[]>("/api/price-lists"),
          ]);
          const active =
            listsRes.ok && Array.isArray(listsRes.data)
              ? listsRes.data.find((l) => l.active)
              : undefined;
          if (cancelled) return;
          setCurrency(
            normalizeCurrency(active?.currency ?? settings.currency),
          );
          if (active?.currency) {
            setCatalogCurrency(normalizeCurrency(active.currency));
          }
        } catch {
          /* keep default */
        }
      }
      if (!cancelled) hydratedRef.current = true;
    }

    void hydrate();
    return () => {
      cancelled = true;
    };
  }, [draftKey, duplicateFromId, loaded, mode, quoteId, t]);

  useEffect(() => {
    if (!hydratedRef.current || savedId.current) return;
    if (mode === "edit" && !basedOn.current) return;
    const draft: QuoteBuilderDraft = {
      ...(mode === "edit" ? { basedOn: basedOn.current } : null),
      customerName,
      customerId,
      note,
      validUntil,
      currency,
      lines,
    };
    if (mode === "edit") {
      // Dok ništa nije promenjeno, nema šta da se čuva.
      const now = JSON.stringify(draft);
      untouched.current ??= now;
      if (now === untouched.current) return clearQuoteDraft(draftKey);
    }
    saveQuoteDraft(draftKey, draft);
  }, [customerName, customerId, note, validUntil, currency, lines, draftKey, mode]);

  // Izmena postojeće ponude čeka samo osvežavanje strane; odlazak sa nje je odbacuje.
  const leaving = useRef<number | undefined>(undefined);
  useEffect(() => {
    window.clearTimeout(leaving.current);
    if (mode !== "edit") return;
    return () => {
      leaving.current = window.setTimeout(() => dropAbandonedDraft(draftKey), 0);
    };
  }, [draftKey, mode]);

  const inQuoteIds = useMemo(
    () => new Set(lines.map((l) => l.product.id)),
    [lines],
  );

  const invalidDiscount = useMemo(() => hasInvalidDiscount(lines), [lines]);

  const totals = useMemo(() => {
    const items = lines.map((line) => ({
      unit_price: line.product.price,
      discount_percent: line.discount_percent,
      pdv_percent: line.product.pdv_percent,
      qty: 1,
    }));
    return {
      net: sumQuoteNet(items),
      gross: sumQuoteGross(items),
    };
  }, [lines]);

  function addProduct(product: Product) {
    setActiveProductId(product.id);
    // Da je dodato vidi se na redu i na broju stavki; čitač ekrana to dobija kao tekst.
    const already = inQuoteIds.has(product.id);
    setSpoken(`${t(already ? "quotes.alreadyInQuote" : "quotes.added")}: ${product.name}`);
    if (already) return;
    setLines((prev) =>
      prev.some((l) => l.product.id === product.id)
        ? prev
        : [...prev, { product, discount_percent: 0, qty: 1 }],
    );
  }

  function updateDiscount(productId: number, discount_percent: number) {
    setLines((prev) =>
      prev.map((line) =>
        line.product.id === productId ? { ...line, discount_percent } : line,
      ),
    );
  }

  /** Gotove vrednosti sa tastature na telefonu; ne prolaze kroz polje za kucanje. */
  function setDiscounts(discounts: Record<number, number>) {
    setLines((prev) =>
      prev.map((line) =>
        line.product.id in discounts
          ? { ...line, discount_percent: discounts[line.product.id] }
          : line,
      ),
    );
    setDiscountDraft((prev) =>
      Object.fromEntries(Object.entries(prev).filter(([id]) => !(Number(id) in discounts))),
    );
  }

  function discountInputValue(productId: number, stored: number): string {
    if (productId in discountDraft) return discountDraft[productId];
    return stored === 0 ? "" : String(stored);
  }

  function handleDiscountChange(productId: number, raw: string) {
    if (raw !== "" && !/^-?[\d.,]*$/.test(raw)) return;
    setDiscountDraft((prev) => ({ ...prev, [productId]: raw }));

    const trimmed = raw.trim();
    if (trimmed === "" || trimmed === "." || trimmed === "," || trimmed === "-") {
      updateDiscount(productId, 0);
      return;
    }

    const parsed = parseFloat(trimmed.replace(",", "."));
    if (!Number.isNaN(parsed)) updateDiscount(productId, parsed);
  }

  function handleDiscountBlur(productId: number) {
    const raw = discountDraft[productId];
    if (raw === undefined) return;

    const trimmed = raw.trim();
    if (trimmed === "" || trimmed === "." || trimmed === "," || trimmed === "-") {
      setDiscountDraft((prev) => {
        const next = { ...prev };
        delete next[productId];
        return next;
      });
      updateDiscount(productId, 0);
      return;
    }

    const parsed = parseFloat(trimmed.replace(",", "."));
    const value = Number.isNaN(parsed) ? 0 : parsed;
    updateDiscount(productId, value);
    setDiscountDraft((prev) => {
      const next = { ...prev };
      if (value === 0) delete next[productId];
      else next[productId] = String(value);
      return next;
    });

    if (value < 0 || value > 100) {
      toast.warning(t("quotes.discountRange"));
    }
  }

  function removeLine(productId: number) {
    setLines((prev) => prev.filter((l) => l.product.id !== productId));
    setDiscountDraft((prev) => {
      const next = { ...prev };
      delete next[productId];
      return next;
    });
  }

  /** Iz cenovnika se vadi jednim klikom, pa stavka sa rabatom može da se vrati. */
  function removeFromCatalog(productId: number) {
    const index = lines.findIndex((l) => l.product.id === productId);
    if (index < 0) return;
    const line = lines[index];
    removeLine(productId);
    setActiveProductId((active) => (active === productId ? null : active));
    setSpoken(`${t("quotes.removedFromQuote")}: ${line.product.name}`);
    // Bez rabata nema šta da se izgubi: proizvod se vraća istim dodirom.
    if (!line.discount_percent) return;
    toast.message(t("quotes.removedFromQuote"), {
      description: line.product.name,
      duration: 6000,
      action: {
        label: t("common.undo"),
        onClick: () =>
          setLines((prev) =>
            prev.some((l) => l.product.id === productId)
              ? prev
              : [...prev.slice(0, index), line, ...prev.slice(index)],
          ),
      },
    });
  }

  async function saveQuote() {
    if (!customerName.trim()) {
      toast.error(t("quotes.enterCustomer"));
      throw new Error("customer");
    }
    if (!lines.length) {
      toast.error(t("quotes.addProduct"));
      throw new Error("lines");
    }
    if (invalidDiscount) {
      toast.error(t("quotes.fixDiscount"));
      throw new Error("discount");
    }

    try {
      const payload = {
        customer_id: customerId,
        customer_name: customerName,
        note: note.trim() || null,
        valid_until: validUntil.trim() || null,
        currency,
        items: lines.map((line) => ({
          product_id: line.product.id,
          qty: 1,
          discount_percent: line.discount_percent,
        })),
      };

      const res = await fetch(
        mode === "edit" && quoteId ? `/api/quotes/${quoteId}` : "/api/quotes",
        {
          method: mode === "edit" ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const data = await res.json();
      if (res.status === 402) {
        router.push("/settings/billing");
        throw new Error(data.error ?? t("billing.trialExpired"));
      }
      if (!res.ok) throw new Error(data.error);

      savedId.current = data.id;
      clearQuoteDraft(draftKey);
      if (mode === "create") {
        router.prefetch(`/quotes/${data.id}`);
        // Ponuda je već sačuvana: ako ovo ne uspe, strana se otvara na uobičajen način.
        const [view] = await Promise.all([
          import("@/components/quotes/quote-detail-view").catch(() => null),
          prepareSavedQuote(data.id),
        ]);
        savedView.current = view?.QuoteDetailView ?? null;
      }
    } catch (error) {
      toast.error(errorText(error, t("common.error")));
      throw error;
    }
  }

  /** Novu ponudu prvo pokaže na mestu, da je talas otkrije celu, pa menja adresu. */
  function openSaved() {
    if (savedView.current && savedId.current) onOpenSaved?.(savedId.current, savedView.current);
    router.push(`/quotes/${savedId.current}`);
  }

  // Cenovnik se crta samo kad se promeni ono što prikazuje, ne na svako slovo u polju kupca.
  const catalogActions = useRef({ addProduct, removeFromCatalog });
  useEffect(() => {
    catalogActions.current = { addProduct, removeFromCatalog };
  });
  const addFromCatalog = useCallback(
    (product: Product) => catalogActions.current.addProduct(product),
    [],
  );
  const dropFromCatalog = useCallback(
    (id: number) => catalogActions.current.removeFromCatalog(id),
    [],
  );

  return (
    <QuoteWorkspaceLayoutProvider>
      <p role="status" className="sr-only">
        {spoken}
      </p>
      <QuoteBuilderWorkspace
        saveButton={
          <SaveQuoteButton mode={mode} saveQuote={saveQuote} openSaved={openSaved} />
        }
        prefix={
          mode === "edit" && quoteLabel ? (
            <>
              <Link
                href={`/quotes/${quoteId}`}
                className="rounded-md transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground"
              >
                {quoteLabel}
              </Link>{" "}
              {t("quotes.forCustomer")}
            </>
          ) : (
            t(duplicateFromId ? "quotes.copyFor" : "quotes.titleFor")
          )
        }
        t={t}
        customerName={customerName}
        setCustomerName={setCustomerName}
        customerId={customerId}
        setCustomerId={setCustomerId}
        customers={customers}
        validUntil={validUntil}
        setValidUntil={setValidUntil}
        currency={currency}
        setCurrency={setCurrency}
        catalogCurrency={catalogCurrency}
        note={note}
        setNote={setNote}
        invalidDiscount={invalidDiscount}
        loading={loading}
        allProducts={allProducts}
        catalogTotal={catalogTotal}
        catalogCategories={catalogCategories}
        search={search}
        setSearch={setSearch}
        category={category}
        setCategory={setCategory}
        inQuoteIds={inQuoteIds}
        activeProductId={activeProductId}
        addProduct={addFromCatalog}
        lines={lines}
        discountInputValue={discountInputValue}
        handleDiscountChange={handleDiscountChange}
        handleDiscountBlur={handleDiscountBlur}
        setDiscounts={setDiscounts}
        removeLine={removeLine}
        removeFromCatalog={dropFromCatalog}
        totals={totals}
      />
    </QuoteWorkspaceLayoutProvider>
  );
}

function QuoteBuilderWorkspace({
  saveButton,
  prefix,
  t,
  customerName,
  setCustomerName,
  customerId,
  setCustomerId,
  customers,
  validUntil,
  setValidUntil,
  currency,
  setCurrency,
  catalogCurrency,
  note,
  setNote,
  invalidDiscount,
  loading,
  allProducts,
  catalogTotal,
  catalogCategories,
  search,
  setSearch,
  category,
  setCategory,
  inQuoteIds,
  activeProductId,
  addProduct,
  lines,
  discountInputValue,
  handleDiscountChange,
  handleDiscountBlur,
  setDiscounts,
  removeLine,
  removeFromCatalog,
  totals,
}: {
  saveButton: React.ReactNode;
  prefix: React.ReactNode;
  t: ReturnType<typeof useTranslations>;
  customerName: string;
  setCustomerName: (v: string) => void;
  customerId: number | null;
  setCustomerId: (v: number | null) => void;
  customers: Customer[];
  validUntil: string;
  setValidUntil: (v: string) => void;
  currency: Currency;
  setCurrency: (v: Currency) => void;
  catalogCurrency: Currency;
  note: string;
  setNote: (v: string) => void;
  invalidDiscount: boolean;
  loading: boolean;
  allProducts: Product[];
  catalogTotal: number;
  catalogCategories: string[];
  search: string;
  setSearch: (v: string) => void;
  category: string;
  setCategory: (v: string) => void;
  inQuoteIds: Set<number>;
  activeProductId: number | null;
  addProduct: (p: Product) => void;
  lines: QuoteLineDraft[];
  discountInputValue: (id: number, stored: number) => string;
  handleDiscountChange: (id: number, raw: string) => void;
  handleDiscountBlur: (id: number) => void;
  setDiscounts: (discounts: Record<number, number>) => void;
  removeLine: (id: number) => void;
  removeFromCatalog: (id: number) => void;
  totals: { net: number; gross: number };
}) {
  const { isCompactCatalog } = useQuoteWorkspaceLayout();
  const [mobilePanel, setMobilePanel] = useState<QuoteWorkspaceMobileTab>("catalog");
  const [columnsOpen, setColumnsOpen] = useState(false);
  /** Telefon: brend i kolone su sklopljeni, da spisak dobije mesto. */
  const [toolsOpen, setToolsOpen] = useState(false);

  const brandSelect =
    catalogCategories.length > 0 ? (
      <Select value={category} onValueChange={setCategory}>
        <SelectTrigger aria-label={t("catalog.brand")} className="qw-pill min-w-0 max-w-44 [&>span]:truncate">
          <SelectValue placeholder={t("catalog.allBrands")} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">{t("catalog.allBrands")}</SelectItem>
          {catalogCategories.map((cat) => (
            <SelectItem key={cat} value={cat}>
              {cat}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    ) : null;

  const totalsBlock = lines.length ? (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1 px-3 tabular-nums">
      <div>
        <p className="text-[11px] text-muted-foreground">{t("quotes.totalExVat")}</p>
        <p className="text-[17px] font-medium leading-7 text-muted-foreground">
          {formatCurrency(totals.net, currency)}
        </p>
      </div>
      <div className="ml-auto text-right">
        <p className="text-[11px] text-muted-foreground">{t("quotes.totalIncVat")}</p>
        <p className="text-[22px] font-semibold leading-8 tracking-[-0.03em] lg:text-[26px]">
          {formatCurrency(totals.gross, currency)}
        </p>
      </div>
    </div>
  ) : null;

  return (
    <div className="qw-root flex min-h-0 flex-1 flex-col gap-3">
      <QuoteWorkspaceMeta
        prefix={prefix}
        customerName={customerName}
        setCustomerName={setCustomerName}
        customerId={customerId}
        setCustomerId={setCustomerId}
        customers={customers}
      />

      {invalidDiscount ? (
        <p
          role="alert"
          className="ui-warn shrink-0"
        >
          {t("quotes.discountInvalid")}
        </p>
      ) : null}

      <QuoteWorkspaceSplit
        mobileTab={mobilePanel}
        onMobileTabChange={setMobilePanel}
        quoteLineCount={lines.length}
        catalog={
          <div className="flex min-h-0 flex-1 flex-col gap-2">
            <div className="hidden min-h-11 shrink-0 flex-wrap items-center gap-2 pl-3 lg:flex">
              <h2 className="text-[15px] font-semibold tracking-tight">{t("quotes.catalogTitle")}</h2>
              <span className="text-[11px] tabular-nums text-muted-foreground">
                {catalogTotal.toLocaleString("sr-RS")}
              </span>
              <div className="ml-auto flex min-w-0 items-center gap-2">
                {isCompactCatalog ? null : brandSelect}
                <RowHeightHandle />
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <SearchInput
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("catalog.searchPlaceholder")}
                className="min-w-0 flex-1"
              />
              <button
                type="button"
                aria-expanded={toolsOpen}
                aria-label={t("catalog.filters")}
                onClick={() => setToolsOpen((open) => !open)}
                className="qw-pill qw-pill--icon sm:hidden!"
                data-set={category !== "all" || undefined}
              >
                <SlidersHorizontal className="h-4 w-4" aria-hidden />
              </button>
            </div>
            {isCompactCatalog ? (
              <>
                <div
                  className={cn("flex shrink-0 items-center gap-2", !toolsOpen && "max-sm:hidden")}
                >
                  {brandSelect}
                  <button
                    type="button"
                    aria-expanded={columnsOpen}
                    onClick={() => setColumnsOpen((v) => !v)}
                    className="qw-pill inline-flex shrink-0"
                  >
                    <Columns3 className="h-3.5 w-3.5" aria-hidden />
                    {t("catalog.columns")}
                  </button>
                  <span className="ml-auto whitespace-nowrap pr-2 text-[11px] tabular-nums text-muted-foreground">
                    {t("common.productsCount", { count: catalogTotal })}
                  </span>
                </div>
                {columnsOpen ? (
                  <div className={cn("shrink-0", !toolsOpen && "max-sm:hidden")}>
                    <CatalogMobileToolbar />
                  </div>
                ) : null}
              </>
            ) : null}
            {loading && !allProducts.length ? (
              <ProductsSkeleton count={16} className="min-h-0 flex-1 overflow-hidden" />
            ) : allProducts.length === 0 ? (
              <WorkspaceEmpty title={t("common.noResults")} text={t("quotes.catalogEmpty")} />
            ) : (
              <CatalogList
                products={allProducts}
                inQuoteIds={inQuoteIds}
                activeProductId={activeProductId}
                onSelect={addProduct}
                onRemove={removeFromCatalog}
                currency={catalogCurrency}
              />
            )}
          </div>
        }
        quote={
          <div className="qw-quote flex min-h-0 flex-1 flex-col gap-2">
            <div className="qw-meta-fields relative flex min-h-11 shrink-0 items-center gap-2 lg:pl-3">
              <h2 className="truncate text-[15px] font-semibold tracking-tight max-lg:hidden">
                {t("quotes.linesTitle")}
              </h2>
              {lines.length ? (
                <span className="text-[11px] tabular-nums text-muted-foreground max-lg:hidden">
                  {lines.length}
                </span>
              ) : null}
              <div className="flex min-w-0 items-center gap-2 max-lg:w-full lg:ml-auto">
                <QuoteTerms
                  validUntil={validUntil}
                  setValidUntil={setValidUntil}
                  currency={currency}
                  setCurrency={setCurrency}
                  note={note}
                  setNote={setNote}
                />
                <RowHeightHandle />
              </div>
            </div>
            {lines.length === 0 ? (
              <WorkspaceEmpty title={t("quotes.emptyQuote")} text={t("quotes.emptyQuoteHint")} />
            ) : isCompactCatalog ? (
              <div data-page-list="" className="qw-scroll">
                <QuoteLineCards
                  lines={lines}
                  currency={currency}
                  activeProductId={activeProductId}
                  visible={mobilePanel === "quote"}
                  onDiscounts={setDiscounts}
                  onRemove={removeLine}
                />
              </div>
            ) : (
              <QuoteLinesTable
                lines={lines}
                activeProductId={activeProductId}
                discountInputValue={discountInputValue}
                onDiscountChange={handleDiscountChange}
                onDiscountBlur={handleDiscountBlur}
                onRemove={removeLine}
              />
            )}
            <div
              className={cn(
                "flex shrink-0 flex-col gap-3 border-t border-border pt-3",
                !lines.length && "max-lg:hidden",
              )}
            >
              {totalsBlock}
              <div className="max-lg:hidden">{saveButton}</div>
            </div>
          </div>
        }
      />

      <div className="quote-finish-bar shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
        {saveButton}
      </div>
    </div>
  );
}

function WorkspaceEmpty({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-6 text-center">
      <p className="text-[17px] font-semibold tracking-tight">{title}</p>
      <p className="mt-1 max-w-72 text-[13px] leading-relaxed text-muted-foreground">{text}</p>
    </div>
  );
}
