"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { errorText } from "@/lib/client-api";
import { HoldDeleteButton, SaveButton } from "@/components/ui/action-buttons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ProductNameTooltip } from "@/components/ui/product-name-tooltip";
import type { Product } from "@/types";
import {
  formatPriceHorecaAmount,
  groupProductsByCategory,
  sortProductsCatalogOrder,
  type ProductCategoryGroup,
} from "@/utils/catalog-display";
import { CatalogTableShell } from "@/components/catalog/catalog-table-shell";
import { RowHeightHandle } from "@/components/catalog/row-height-handle";
import { ResizableColumnHead } from "@/components/catalog/resizable-column-head";
import { useProductsCatalogLayout } from "@/components/catalog/products-catalog-layout-context";
import { RowGlide } from "@/components/ui/row-glide";
import { useGradualCount } from "@/hooks/use-gradual-count";
import { useTranslations } from "@/lib/i18n/locale-provider";
import type { ProductsCatalogColumnKey } from "@/lib/products-catalog-layout";
import type { TranslateFn } from "@/lib/i18n/translate";
import { parseTypedPrice } from "@/utils/typed-price";
import { cn } from "@/lib/utils";

const COL_COUNT = 6;

type RowDraft = {
  sku: string;
  name: string;
  category: string;
  price: string;
  pdv: string;
};

function parsePdvInput(raw: string): number | null {
  const trimmed = raw.trim().replace("%", "");
  if (!trimmed) return null;
  const parsed = parseFloat(trimmed.replace(",", "."));
  if (Number.isNaN(parsed)) return null;
  if (parsed > 0 && parsed <= 1) return Math.round(parsed * 100);
  return Math.min(100, Math.max(0, parsed));
}

function priceInputValue(price: number): string {
  return formatPriceHorecaAmount(price);
}

function rowDraftFromProduct(product: Product): RowDraft {
  return {
    sku: product.sku,
    name: product.name,
    category: product.category?.trim() ?? "",
    price: priceInputValue(product.price),
    pdv: String(product.pdv_percent),
  };
}

function groupKey(products: Product[]): string {
  return products
    .map((p) => p.id)
    .sort((a, b) => a - b)
    .join("-");
}

function isDraftDifferentFromBaseline(
  draft: RowDraft | undefined,
  baseline: RowDraft | undefined,
): boolean {
  if (!draft || !baseline) return false;
  return (
    draft.sku.trim() !== baseline.sku.trim() ||
    draft.name.trim() !== baseline.name.trim() ||
    draft.category.trim() !== baseline.category.trim() ||
    draft.price.trim() !== baseline.price.trim() ||
    draft.pdv.trim() !== baseline.pdv.trim()
  );
}

function buildBaselinesFromProducts(products: Product[]) {
  const sorted = sortProductsCatalogOrder(products);
  const grouped = groupProductsByCategory(sorted);
  const rows: Record<number, RowDraft> = {};
  const brands: Record<string, string> = {};

  for (const p of products) {
    rows[p.id] = rowDraftFromProduct(p);
  }
  for (const group of grouped) {
    brands[groupKey(group.products)] = group.groupLabel;
  }

  return { rows, brands, grouped };
}

function buildPatchFromDraft(
  product: Product,
  draft: RowDraft,
): {
  sku: string;
  name: string;
  category: string | null;
  price: number;
  pdv_percent: number;
} | null {
  // Nedirnuta cena ostaje kakva je bila, bez zaokruživanja iz polja.
  const price =
    draft.price.trim() === priceInputValue(product.price).trim()
      ? product.price
      : parseTypedPrice(draft.price);
  const pdv = parsePdvInput(draft.pdv);
  if (price == null || pdv == null) return null;

  const sku = draft.sku.trim();
  const name = draft.name.trim();
  if (!sku || !name) return null;

  return {
    sku,
    name,
    category: draft.category.trim() || null,
    price,
    pdv_percent: pdv,
  };
}

type KeyedGroup = ProductCategoryGroup & { key: string };

/** Prvih `count` redova, sa brendovima kojima pripadaju. */
function firstRows(groups: KeyedGroup[], count: number): KeyedGroup[] {
  const result: KeyedGroup[] = [];
  let left = count;
  for (const group of groups) {
    if (left <= 0) break;
    result.push(
      group.products.length <= left ? group : { ...group, products: group.products.slice(0, left) },
    );
    left -= group.products.length;
  }
  return result;
}

/** Radi za više proizvoda uporedo, ali ne zatrpava server. Prva greška prekida ostatak. */
async function forEachProduct(items: Product[], work: (item: Product) => Promise<void>) {
  const queue = [...items];
  const errors: unknown[] = [];
  async function worker() {
    for (let item = queue.shift(); item && !errors.length; item = queue.shift()) {
      await work(item).catch((error: unknown) => {
        errors.push(error);
      });
    }
  }
  await Promise.all([worker(), worker(), worker(), worker()]);
  if (errors.length) throw errors[0];
}

type SavedCatalog = { products: Product[]; brands: Record<string, string> };

interface ProductsHorecaTableProps {
  products: Product[];
  onProductUpdated: (product: Product) => void;
  onProductDeleted: (productId: number) => void;
}

export function ProductsHorecaTable({
  products,
  onProductUpdated,
  onProductDeleted,
  readOnly = false,
}: ProductsHorecaTableProps & { readOnly?: boolean }) {
  const t = useTranslations();
  const {
    layout,
    colStyles,
    tableMinWidth,
    isFluid,
    resizeCol,
    resizeRowHeight,
    setContainerWidth,
    headerFontPx,
    cellMetrics,
    containerWidth,
  } = useProductsCatalogLayout();
  const groups = useMemo(
    () =>
      groupProductsByCategory(sortProductsCatalogOrder(products), t("catalog.other")).map(
        (group) => ({ ...group, key: groupKey(group.products) }),
      ),
    [products, t],
  );
  const shown = useGradualCount(products.length);
  const shownGroups = useMemo(() => firstRows(groups, shown), [groups, shown]);

  const [rowDrafts, setRowDrafts] = useState<Record<number, RowDraft>>({});
  const [brandDrafts, setBrandDrafts] = useState<Record<string, string>>({});
  const [baselineRows, setBaselineRows] = useState<Record<number, RowDraft>>({});
  const [baselineBrands, setBaselineBrands] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const undoRef = useRef<SavedCatalog | null>(null);
  /** Sačuvano, a Poništi još važi: traka ostaje dok fitilj ne dogori. */
  const [undoable, setUndoable] = useState(false);

  const productIdsKey = useMemo(
    () =>
      products
        .map((p) => p.id)
        .sort((a, b) => a - b)
        .join(","),
    [products],
  );

  const lastProductIdsKey = useRef<string | null>(null);

  useEffect(() => {
    if (lastProductIdsKey.current === productIdsKey) return;
    lastProductIdsKey.current = productIdsKey;

    const { rows, brands } = buildBaselinesFromProducts(products);
    setRowDrafts(rows);
    setBrandDrafts(brands);
    setBaselineRows(rows);
    setBaselineBrands(brands);
  }, [productIdsKey, products]);

  const dirtyRowIds = useMemo(() => {
    const ids = new Set<number>();
    for (const p of products) {
      if (isDraftDifferentFromBaseline(rowDrafts[p.id], baselineRows[p.id])) {
        ids.add(p.id);
      }
    }
    return ids;
  }, [products, rowDrafts, baselineRows]);

  const dirtyBrandKeys = useMemo(() => {
    const keys = new Set<string>();
    for (const group of groups) {
      const key = group.key;
      const draft = (brandDrafts[key] ?? "").trim();
      const baseline = (baselineBrands[key] ?? "").trim();
      if (draft !== baseline) {
        keys.add(key);
      }
    }
    return keys;
  }, [groups, brandDrafts, baselineBrands]);

  const changeCount = dirtyRowIds.size + dirtyBrandKeys.size;
  const hasUnsavedChanges = changeCount > 0;

  const updateRowDraft = useCallback(
    (productId: number, patch: Partial<RowDraft>) => {
      setRowDrafts((prev) => ({
        ...prev,
        [productId]: { ...prev[productId], ...patch },
      }));
    },
    [],
  );

  const updateBrandDraft = useCallback((key: string, value: string) => {
    setBrandDrafts((prev) => ({ ...prev, [key]: value }));
  }, []);

  const syncRowFromProduct = useCallback((product: Product) => {
    const draft = rowDraftFromProduct(product);
    setRowDrafts((prev) => ({ ...prev, [product.id]: draft }));
    setBaselineRows((prev) => ({ ...prev, [product.id]: draft }));
  }, []);

  const syncBrandBaseline = useCallback((key: string, label: string) => {
    setBrandDrafts((prev) => ({ ...prev, [key]: label }));
    setBaselineBrands((prev) => ({ ...prev, [key]: label }));
  }, []);

  function undoAllChanges() {
    setRowDrafts({ ...baselineRows });
    setBrandDrafts({ ...baselineBrands });
    toast.message(t("products.changesUndone"));
  }

  async function saveAllChanges() {
    if (!hasUnsavedChanges) return;

    setSaving(true);
    const before: SavedCatalog = {
      products: products.filter(
        (p) =>
          dirtyRowIds.has(p.id) ||
          groups.some(
            (g) => dirtyBrandKeys.has(g.key) && g.products.includes(p),
          ),
      ),
      brands: Object.fromEntries(
        groups
          .map((g) => [g.key, g.groupLabel] as const)
          .filter(([key]) => dirtyBrandKeys.has(key)),
      ),
    };
    undoRef.current = before;
    setUndoable(true);
    let savedCount = 0;

    try {
      for (const group of groups) {
        const key = group.key;
        if (!dirtyBrandKeys.has(key)) continue;

        const nextCategory = (brandDrafts[key] ?? group.groupLabel).trim() || null;
        const label = nextCategory ?? t("catalog.other");
        await forEachProduct(group.products, async (product) => {
          const res = await fetch(`/api/products/${product.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ category: nextCategory }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error);
          onProductUpdated(data);
          syncRowFromProduct(data);
          savedCount++;
        });
        syncBrandBaseline(key, label);
      }

      const dirty = products.filter((product) => dirtyRowIds.has(product.id));
      await forEachProduct(dirty, async (product) => {
        const draft = rowDrafts[product.id];
        if (!draft) return;

        const patch = buildPatchFromDraft(product, draft);
        if (!patch) {
          toast.error(t("products.validateRow", { sku: product.sku }));
          return;
        }

        const res = await fetch(`/api/products/${product.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(patch),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        onProductUpdated(data);
        syncRowFromProduct(data);
        savedCount++;
      });

      if (savedCount > 0) {
        toast.success(
          savedCount === 1
            ? t("products.savedCountOne")
            : t("products.savedCount", { count: savedCount }),
        );
      } else if (hasUnsavedChanges) {
        toast.error(t("products.nothingSaved"));
        throw new Error("nothing saved");
      }
    } catch (error) {
      setUndoable(false);
      if (!(error instanceof Error && error.message === "nothing saved")) {
        toast.error(errorText(error, t("products.saveFailed")));
      }
      throw error;
    } finally {
      setSaving(false);
    }
  }

  /** Upisuje proizvode kakvi su bili pre poslednjeg čuvanja. */
  async function undoSave() {
    const before = undoRef.current;
    if (!before) return;
    setSaving(true);
    try {
      await forEachProduct(before.products, async (product) => {
        const res = await fetch(`/api/products/${product.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sku: product.sku,
            name: product.name,
            category: product.category,
            price: product.price,
            pdv_percent: product.pdv_percent,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        onProductUpdated(data);
        syncRowFromProduct(data);
      });
      for (const [key, label] of Object.entries(before.brands)) syncBrandBaseline(key, label);
      toast.message(t("buttons.undone"));
    } catch (error) {
      toast.error(errorText(error, t("products.saveFailed")));
    } finally {
      setSaving(false);
      setUndoable(false);
    }
  }

  async function deleteProduct(product: Product) {
    try {
      const res = await fetch(`/api/products/${product.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.success(data.message ?? t("products.productRemoved"));
    } catch (error) {
      toast.error(errorText(error, t("products.deleteFailed")));
      throw error;
    }
  }

  function forgetProduct(productId: number) {
    onProductDeleted(productId);
    setRowDrafts((prev) => {
      const next = { ...prev };
      delete next[productId];
      return next;
    });
  }

  // Redovi se pamte, pa radnje moraju da budu stalno iste, a da rade sa najnovijim stanjem.
  const actions = useRef({ deleteProduct, forgetProduct });
  useEffect(() => {
    actions.current = { deleteProduct, forgetProduct };
  });
  const remove = useCallback((product: Product) => actions.current.deleteProduct(product), []);
  const removed = useCallback((id: number) => actions.current.forgetProduct(id), []);

  if (!products.length) return null;

  return (
    <div className="space-y-2">
      <CatalogTableShell
        onWidthChange={setContainerWidth}
        maxHeightClass="max-h-[min(calc(100dvh-12rem),560px)] overflow-x-auto overflow-y-auto overscroll-contain max-md:max-h-[min(62dvh,calc(100dvh-10rem))] max-sm:[touch-action:pan-y_pinch-zoom] md:max-h-[max(20rem,calc(100dvh-13rem))]"
      >
        <RowGlide resetKey={productIdsKey}>
        <table
          className="catalog-table catalog-table-products w-full border-separate border-spacing-0 text-sm"
          data-dirty={dirtyRowIds.size > 0 || undefined}
          style={{
            tableLayout: "fixed",
            width: "100%",
            minWidth: isFluid || containerWidth === 0 ? 0 : tableMinWidth,
          }}
        >
          <colgroup>
            {(
              ["sku", "name", "brand", "price", "pdv", "actions"] as ProductsCatalogColumnKey[]
            ).map((key) => (
              <col
                key={key}
                className={key === "brand" ? "catalog-col-brand-col max-md:hidden" : undefined}
                style={{ width: colStyles[key] }}
              />
            ))}
          </colgroup>
          <thead>
            <tr>
              <ResizableColumnHead
                className="catalog-col-sku"
                headerFontPx={headerFontPx}
                onResize={(d) => resizeCol("sku", d)}
              >
                {t("catalog.sku")}
              </ResizableColumnHead>
              <ResizableColumnHead
                className="catalog-col-name"
                headerFontPx={headerFontPx}
                onResize={(d) => resizeCol("name", d)}
              >
                {t("catalog.article")}
              </ResizableColumnHead>
              <ResizableColumnHead
                className="catalog-col-brand max-md:hidden"
                headerFontPx={headerFontPx}
                onResize={(d) => resizeCol("brand", d)}
              >
                {t("catalog.brand")}
              </ResizableColumnHead>
              <ResizableColumnHead
                align="right"
                className="catalog-col-price"
                headerFontPx={headerFontPx}
                onResize={(d) => resizeCol("price", d)}
              >
                {t("catalog.unitPrice")}
              </ResizableColumnHead>
              <ResizableColumnHead
                align="center"
                className="catalog-col-pdv"
                headerFontPx={headerFontPx}
                onResize={(d) => resizeCol("pdv", d)}
              >
                {t("catalog.vat")}
              </ResizableColumnHead>
              <ResizableColumnHead
                align="center"
                className="catalog-col-actions"
                headerFontPx={headerFontPx}
                resizable={false}
              >
                {""}
              </ResizableColumnHead>
            </tr>
          </thead>
          <tbody>
            {shownGroups.map((group) => (
              <EditableGroupBlock
                key={group.groupKey}
                groupLabel={group.groupLabel}
                groupKey={group.key}
                products={group.products}
                rowDrafts={rowDrafts}
                brandDraft={brandDrafts[group.key] ?? group.groupLabel}
                dirtyRowIds={dirtyRowIds}
                isBrandDirty={dirtyBrandKeys.has(group.key)}
                onRowDraftChange={updateRowDraft}
                onBrandDraftChange={updateBrandDraft}
                readOnly={readOnly}
                onDelete={remove}
                onDeleted={removed}
                rowHeightPx={layout.rowHeightPx}
                cellMetrics={cellMetrics}
                t={t}
              />
            ))}
          </tbody>
        </table>
        </RowGlide>
      </CatalogTableShell>
      <div className="flex justify-center">
        <div className="max-md:hidden">
          <RowHeightHandle
            onResize={resizeRowHeight}
            title={t("quotes.resizeRows")}
          />
        </div>
      </div>

      {readOnly || !(hasUnsavedChanges || saving || undoable) ? null : (
      <div
        data-ui-glass=""
        className={cn(
          "pb-save flex flex-col gap-3 rounded-xl border p-2 pl-3 transition-colors sm:flex-row sm:flex-wrap sm:items-center sm:justify-between",
          "bg-card shadow-[var(--shadow-pop)]",
          hasUnsavedChanges ? "border-amber-400/50" : "border-border",
        )}
      >
        <div className="min-w-0 space-y-0.5">
          {hasUnsavedChanges ? (
            <>
              <p className="text-sm font-medium text-amber-950 dark:text-amber-100">
                {t("products.unsavedTitle")}
              </p>
              <p className="text-xs text-amber-800/90 dark:text-amber-200/80">
                {changeCount === 1
                  ? t("products.unsavedOne")
                  : t("products.unsavedMany", { count: changeCount })}
              </p>
            </>
          ) : (
            <p className="text-sm font-medium">{t("products.changesSaved")}</p>
          )}
        </div>
        <div className="flex shrink-0 gap-2 max-sm:[&>*]:flex-1">
          {hasUnsavedChanges ? (
            <Button
              type="button"
              variant="outline"
              onClick={undoAllChanges}
              disabled={saving}
            >
              <RotateCcw className="h-4 w-4" />
              {t("common.undo")}
            </Button>
          ) : null}
          <SaveButton
            onCommit={saveAllChanges}
            onUndo={undoSave}
            onSettled={() => setUndoable(false)}
            disabled={!hasUnsavedChanges || saving}
          >
            {t("products.saveChanges")}
          </SaveButton>
        </div>
      </div>
      )}
    </div>
  );
}

function EditableGroupBlock({
  groupLabel,
  groupKey: gKey,
  products,
  rowDrafts,
  brandDraft,
  dirtyRowIds,
  isBrandDirty,
  readOnly = false,
  onRowDraftChange,
  onBrandDraftChange,
  onDelete,
  onDeleted,
  rowHeightPx,
  cellMetrics,
  t,
}: {
  groupLabel: string;
  groupKey: string;
  products: Product[];
  rowDrafts: Record<number, RowDraft>;
  brandDraft: string;
  dirtyRowIds: Set<number>;
  isBrandDirty: boolean;
  readOnly?: boolean;
  onRowDraftChange: (id: number, patch: Partial<RowDraft>) => void;
  onBrandDraftChange: (key: string, value: string) => void;
  onDelete: (product: Product) => Promise<void>;
  onDeleted: (productId: number) => void;
  rowHeightPx: number;
  cellMetrics: (key: ProductsCatalogColumnKey) => import("@/lib/catalog-table-layout").CellMetrics;
  t: TranslateFn;
}) {
  const nameMetrics = cellMetrics("name");

  return (
    <>
      <tr>
        <td colSpan={COL_COUNT} className="p-0">
          <div
            className={cn("ui-brand", isBrandDirty && "ring-1 ring-inset ring-amber-400")}
            style={{ fontSize: nameMetrics.fontPx }}
          >
            <input
              className="h-8 min-w-0 flex-1 bg-transparent uppercase tracking-[inherit] outline-none placeholder:text-muted-foreground"
              value={brandDraft}
              readOnly={readOnly}
              placeholder={t("products.brandCategory")}
              aria-label={t("products.brandCategory")}
              onChange={(e) => onBrandDraftChange(gKey, e.target.value)}
            />
          </div>
        </td>
      </tr>
      {products.map((product) => (
        <EditableProductRow
          key={product.id}
          product={product}
          draft={rowDrafts[product.id]}
          isDirty={dirtyRowIds.has(product.id)}
          rowHeightPx={rowHeightPx}
          cellMetrics={cellMetrics}
          readOnly={readOnly}
          onRowDraftChange={onRowDraftChange}
          onDelete={onDelete}
          onDeleted={onDeleted}
          t={t}
        />
      ))}
    </>
  );
}

function ProductsDataCell({
  colKey,
  children,
  className,
  label,
}: {
  colKey: ProductsCatalogColumnKey;
  children: React.ReactNode;
  className?: string;
  /** Natpis ispred polja na telefonu, gde nema zaglavlja tabele. */
  label?: string;
}) {
  const { cellMetrics } = useProductsCatalogLayout();
  const m = cellMetrics(colKey);

  return (
    <td
      data-label={label}
      className={cn("catalog-cell", className)}
      style={{
        height: m.rowHeightPx,
        maxHeight: m.rowHeightPx,
        fontSize: m.fontPx,
        lineHeight: 1.25,
        paddingTop: m.paddingYPx,
        paddingBottom: m.paddingYPx,
        paddingLeft: colKey === "sku" ? 8 : 4,
        paddingRight: 4,
        verticalAlign: "middle",
      }}
    >
      {children}
    </td>
  );
}

const EditableProductRow = memo(function EditableProductRow({
  product,
  draft: saved,
  isDirty,
  rowHeightPx,
  cellMetrics,
  readOnly = false,
  onRowDraftChange,
  onDelete,
  onDeleted,
  t,
}: {
  product: Product;
  draft: RowDraft | undefined;
  isDirty: boolean;
  rowHeightPx: number;
  readOnly?: boolean;
  cellMetrics: (key: ProductsCatalogColumnKey) => import("@/lib/catalog-table-layout").CellMetrics;
  onRowDraftChange: (id: number, patch: Partial<RowDraft>) => void;
  onDelete: (product: Product) => Promise<void>;
  onDeleted: (productId: number) => void;
  t: TranslateFn;
}) {
  const draft = saved ?? rowDraftFromProduct(product);
  const onDraftChange = (patch: Partial<RowDraft>) => onRowDraftChange(product.id, patch);
  const inputClass =
    "min-w-0 rounded-xl border-transparent bg-transparent focus-visible:bg-card";

  const inputStyle = (key: ProductsCatalogColumnKey) => {
    const m = cellMetrics(key);
    return {
      height: Math.max(20, rowHeightPx - 6),
      fontSize: m.fontPx,
      padding: `${Math.max(1, m.paddingYPx - 1)}px 4px`,
    };
  };

  const btnSize = Math.max(24, rowHeightPx - 4);

  return (
    <tr
      data-glide-row
      data-dirty={isDirty || undefined}
      className={cn(
        "[&>td:first-child]:rounded-l-xl [&>td:last-child]:rounded-r-xl",
        isDirty && "[&>td]:bg-amber-500/10",
      )}
      style={{ height: rowHeightPx }}
    >
      <ProductsDataCell colKey="sku" className="catalog-col-sku catalog-cell-sku">
        <Input
          className={cn(inputClass, "text-muted-foreground")}
          style={inputStyle("sku")}
          readOnly={readOnly}
          value={draft.sku}
          onChange={(e) => onDraftChange({ sku: e.target.value })}
          onClick={(e) => e.stopPropagation()}
        />
      </ProductsDataCell>
      <ProductsDataCell colKey="name" className="catalog-col-name">
        <ProductNameTooltip text={draft.name} className="block w-full min-w-0">
          <Input
            className={cn(inputClass, "truncate font-medium")}
            style={inputStyle("name")}
            readOnly={readOnly}
          value={draft.name}
            onChange={(e) => onDraftChange({ name: e.target.value })}
            onClick={(e) => e.stopPropagation()}
          />
        </ProductNameTooltip>
      </ProductsDataCell>
      <ProductsDataCell colKey="brand" className="catalog-col-brand max-md:hidden">
        <Input
          className={inputClass}
          style={inputStyle("brand")}
          value={draft.category}
          placeholder={t("catalog.brandPlaceholder")}
          onChange={(e) => onDraftChange({ category: e.target.value })}
          onClick={(e) => e.stopPropagation()}
        />
      </ProductsDataCell>
      <ProductsDataCell
        colKey="price"
        className="catalog-col-price catalog-cell-price"
      >
        <Input
          className={cn(inputClass, "text-right ui-price font-semibold tabular-nums")}
          style={inputStyle("price")}
          inputMode="decimal"
          readOnly={readOnly}
          value={draft.price}
          onChange={(e) => onDraftChange({ price: e.target.value })}
          onClick={(e) => e.stopPropagation()}
        />
      </ProductsDataCell>
      <ProductsDataCell colKey="pdv" className="catalog-col-pdv" label={t("catalog.vat")}>
        <Input
          className={cn(inputClass, "text-center tabular-nums text-muted-foreground")}
          style={inputStyle("pdv")}
          inputMode="decimal"
          readOnly={readOnly}
          value={draft.pdv}
          onChange={(e) => onDraftChange({ pdv: e.target.value })}
          onClick={(e) => e.stopPropagation()}
        />
      </ProductsDataCell>
      <ProductsDataCell colKey="actions" className="catalog-col-actions text-center">
        {readOnly ? null : (
          <HoldDeleteButton
            iconOnly
            duration={1000}
            className="ui-bare-delete rounded-lg"
            style={{ width: btnSize, height: btnSize }}
            label={`${t("buttons.holdDelete")}: ${product.name}`}
            onConfirm={() => onDelete(product)}
            onSettled={() => onDeleted(product.id)}
          />
        )}
      </ProductsDataCell>
    </tr>
  );
});
