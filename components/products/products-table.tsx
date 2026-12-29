"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { FileUp, PackageOpen, Plus, Star } from "lucide-react";
import { toast } from "sonner";
import { errorText } from "@/lib/client-api";
import { CatalogFilters } from "@/components/catalog/catalog-filters";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { NewPriceListDialog, PriceListTitle } from "@/components/products/price-list-title";
import { SaveButton } from "@/components/ui/action-buttons";
import { DownloadFileButton } from "@/components/ui/download-file-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { InfoHint } from "@/components/ui/info-hint";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ProductsCatalogLayoutProvider } from "@/components/catalog/products-catalog-layout-context";
import { ProductsHorecaTable } from "@/components/products/products-horeca-table";
import { StatusMark } from "@/components/ui/status-mark";
import { useSettledValue } from "@/hooks/use-settled-value";
import { useOrgAccess } from "@/hooks/use-org-access";
import { downloadExcelBlob } from "@/lib/client-files";
import { normalizeCurrency } from "@/lib/currency";
import { useTranslations } from "@/lib/i18n/locale-provider";
import type { PriceListRecord, PriceListTemplate, Product } from "@/types";
import "./products-bar.css";

const ALL_PRODUCTS_PAGE_SIZE = 50_000;

export function ProductsTable() {
  const t = useTranslations();
  const access = useOrgAccess();
  const canManage = !access.loading && access.staff;
  const [lists, setLists] = useState<PriceListRecord[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [total, setTotal] = useState(0);
  const [categories, setCategories] = useState<string[]>([]);
  const [loadingLists, setLoadingLists] = useState(true);
  const [loading, setLoading] = useState(true);
  const [newListOpen, setNewListOpen] = useState(false);
  const [activating, setActivating] = useState(false);
  const [showForm, setShowForm] = useState(false);
  /** Dodat, a može još da se poništi: polja tada miruju. */
  const [saved, setSaved] = useState(false);
  const createdId = useRef<number | null>(null);
  const [search, setSearch] = useState("");
  const wanted = useSettledValue(search.trim());
  const [category, setCategory] = useState("all");
  const [showInactive, setShowInactive] = useState(false);
  const [form, setForm] = useState({
    sku: "",
    name: "",
    category: "",
    price: "",
    pdv: "20",
    measure_unit: "",
  });

  const selected = lists.find((l) => l.id === selectedId) ?? null;
  const template: PriceListTemplate = selected?.template ?? "empty";

  const loadLists = useCallback(async (preferId?: number) => {
    setLoadingLists(true);
    try {
      const res = await fetch("/api/price-lists", { credentials: "include" });
      const data = (await res.json()) as PriceListRecord[] | { error?: string };
      if (!res.ok || !Array.isArray(data)) {
        throw new Error(!Array.isArray(data) ? data.error : t("lists.loadFailed"));
      }
      setLists(data);
      setSelectedId((prev) => {
        if (preferId && data.some((l) => l.id === preferId)) return preferId;
        if (prev && data.some((l) => l.id === prev)) return prev;
        return data.find((l) => l.active)?.id ?? data[0]?.id ?? null;
      });
    } catch {
      toast.error(t("lists.loadFailed"));
    } finally {
      setLoadingLists(false);
    }
  }, [t]);

  const request = useRef(0);
  const loadProducts = useCallback(async () => {
    // Sporiji odgovor na staru pretragu ne sme da prekrije noviji.
    const turn = ++request.current;
    if (!selectedId) {
      setProducts([]);
      setTotal(0);
      setCategories([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: "1",
        pageSize: String(ALL_PRODUCTS_PAGE_SIZE),
        priceListId: String(selectedId),
      });
      if (showInactive) params.set("all", "1");
      if (wanted) params.set("search", wanted);
      if (category !== "all") params.set("category", category);

      const res = await fetch(`/api/products?${params}`, { credentials: "include" });
      const data = await res.json();
      if (request.current !== turn) return;
      if (!res.ok || !Array.isArray(data.products)) throw new Error(data.error);
      setProducts(data.products);
      setTotal(data.total ?? 0);
      setCategories(Array.isArray(data.categories) ? data.categories : []);
    } catch {
      if (request.current === turn) toast.error(t("products.loadFailed"));
    } finally {
      if (request.current === turn) setLoading(false);
    }
  }, [selectedId, showInactive, wanted, category, t]);

  useEffect(() => {
    void loadLists();
  }, [loadLists]);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  function handleProductUpdated(updated: Product) {
    setProducts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  }

  function handleProductDeleted(productId: number) {
    setProducts((prev) => prev.filter((p) => p.id !== productId));
    void loadLists(selectedId ?? undefined);
  }

  async function handleCreate() {
    if (!selectedId) {
      toast.error(t("lists.select"));
      throw new Error("no list");
    }
    const price = parseFloat(form.price.replace(",", "."));
    const pdv = parseFloat(form.pdv.replace(",", "."));
    if (Number.isNaN(price) || price < 0) {
      toast.error(t("products.invalidPrice"));
      throw new Error("invalid price");
    }

    setSaved(true);
    try {
      const res = await fetch("/api/products", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sku: form.sku,
          name: form.name,
          category: form.category || undefined,
          price,
          pdv_percent: Number.isNaN(pdv) ? 20 : pdv,
          measure_unit: form.measure_unit || undefined,
          priceListId: selectedId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      createdId.current = data.id;
      void loadProducts();
      void loadLists(selectedId);
    } catch (error) {
      setSaved(false);
      toast.error(errorText(error, t("common.error")));
      throw error;
    }
  }

  /** Sklanja upravo dodat proizvod; forma ostaje popunjena. */
  async function undoCreate() {
    try {
      const res = await fetch(`/api/products/${createdId.current}`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.message(t("buttons.undone"));
      setSaved(false);
      void loadProducts();
      void loadLists(selectedId ?? undefined);
    } catch (error) {
      toast.error(errorText(error, t("common.error")));
      closeForm();
    }
  }

  function closeForm() {
    setSaved(false);
    setForm({ sku: "", name: "", category: "", price: "", pdv: "20", measure_unit: "" });
    setShowForm(false);
  }

  async function activateList() {
    if (!selected) return;
    setActivating(true);
    try {
      const res = await fetch(`/api/price-lists/${selected.id}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: true }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? t("lists.activateFailed"));
      toast.success(t("lists.activated"));
      await loadLists();
    } catch (error) {
      toast.error(errorText(error, t("lists.activateFailed")));
    } finally {
      setActivating(false);
    }
  }

  async function handleExport() {
    const qs = selectedId ? `?priceListId=${selectedId}` : "";
    try {
      const res = await fetch(`/api/products/export${qs}`, { credentials: "include" });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? t("buttons.downloadFailed"));
      }
      const blob = await res.blob();
      downloadExcelBlob(blob, "cenovnik-export.xlsx");
    } catch (error) {
      toast.error(errorText(error, t("buttons.downloadFailed")));
      throw error;
    }
  }

  const columnsHint = t(`lists.columns.${template}`);

  const filtered = Boolean(search.trim()) || category !== "all" || showInactive;
  const summary = selected
    ? [
        filtered
          ? t("products.foundCount", { count: total })
          : t("common.productsCount", { count: selected.product_count }),
        normalizeCurrency(selected.currency),
        selected.active ? t("lists.usedForQuotes") : null,
      ]
        .filter(Boolean)
        .join(" · ")
    : null;

  return (
    <DashboardShell
      title={t("products.title")}
      heading={
        selected ? (
          <PriceListTitle
            lists={lists}
            selected={selected}
            onSelect={setSelectedId}
            onChanged={() => void loadLists()}
            onNew={() => setNewListOpen(true)}
            onActivate={() => void activateList()}
            canManage={canManage}
          />
        ) : undefined
      }
      description={
        summary ? (
          <span className="inline-flex items-center gap-1.5">
            {summary}
            <InfoHint text={t("help.priceList")} label={t("help.aria")} side="bottom" />
          </span>
        ) : loadingLists ? (
          "\u00a0"
        ) : (
          t("products.description")
        )
      }
    >
    <div className="space-y-3">
      <NewPriceListDialog
        open={newListOpen}
        onOpenChange={setNewListOpen}
        onCreated={(id) => void loadLists(id)}
      />

      {selected && !selected.active ? (
        <div className="ui-warn flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <p className="min-w-0 flex-1 basis-64">{t("lists.notActiveHint")}</p>
          {canManage ? (
            <Button
              type="button"
              variant="outline"
              disabled={activating}
              onClick={() => void activateList()}
            >
              {activating ? (
                <StatusMark status="running" size={16} />
              ) : (
                <Star className="h-4 w-4" />
              )}
              {t("lists.setActive")}
            </Button>
          ) : null}
        </div>
      ) : null}

      {canManage && showForm ? (
        <Card>
          <CardHeader>
            <CardTitle>{t("products.addProduct")}</CardTitle>
            <p className="text-xs text-muted-foreground">{columnsHint}</p>
          </CardHeader>
          <CardContent>
            <form onSubmit={(e) => e.preventDefault()}>
              <fieldset disabled={saved} className="grid gap-4 md:grid-cols-2">
              {template !== "simple" ? (
                <div className="space-y-2">
                  <Label htmlFor="sku">{t("products.sku")}</Label>
                  <Input
                    id="sku"
                    value={form.sku}
                    placeholder={t("products.skuOptional")}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                  />
                </div>
              ) : null}
              <div className="space-y-2">
                <Label htmlFor="name">{t("products.article")}</Label>
                <Input
                  id="name"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              {template !== "simple" ? (
                <div className="space-y-2 md:col-span-2">
                  <Label htmlFor="category">{t("products.brandCategory")}</Label>
                  <Input
                    id="category"
                    placeholder={t("products.brandExample")}
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                  />
                </div>
              ) : null}
              <div className="space-y-2">
                <Label htmlFor="price">
                  {t("products.priceExVat")}
                  {selected ? ` (${selected.currency})` : ""}
                </Label>
                <Input
                  id="price"
                  inputMode="decimal"
                  required
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="pdv">{t("products.vatPercent")}</Label>
                <Input
                  id="pdv"
                  inputMode="decimal"
                  value={form.pdv}
                  onChange={(e) => setForm({ ...form, pdv: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="unit">{t("products.measureUnit")}</Label>
                <Input
                  id="unit"
                  placeholder={t("products.measureUnitPlaceholder")}
                  value={form.measure_unit}
                  onChange={(e) => setForm({ ...form, measure_unit: e.target.value })}
                />
              </div>
              </fieldset>
              <div className="mt-4 flex gap-2">
                <SaveButton
                  type="submit"
                  disabled={!selectedId}
                  onCommit={handleCreate}
                  onUndo={undoCreate}
                  onSettled={closeForm}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={saved ? closeForm : () => setShowForm(false)}
                >
                  {t("common.cancel")}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Card className="pb-box">
        {selectedId ? (
          <div className="pb-bar">
            <CatalogFilters
              search={search}
              onSearchChange={setSearch}
              category={category}
              onCategoryChange={setCategory}
              categories={categories}
              showInactive={showInactive}
              onShowInactiveChange={setShowInactive}
            />
            <div className="pb-acts">
              {canManage ? (
                <Button variant="secondary" asChild>
                  <Link
                    href="/upload"
                    className="pb-icon"
                    aria-label={t("products.importExcel")}
                    title={t("products.importExcel")}
                  >
                    <FileUp className="h-4 w-4" />
                    <span className="pb-text">{t("products.importShort")}</span>
                  </Link>
                </Button>
              ) : null}
              <DownloadFileButton
                tone="soft"
                className="pb-icon"
                label={t("products.exportShort")}
                workingLabel=""
                title={t("products.exportExcel")}
                onDownload={handleExport}
              />
              {canManage ? (
                <Button className="pb-new" onClick={() => setShowForm((v) => !v)}>
                  <Plus className="h-4 w-4" />
                  {t("products.newProduct")}
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}
        <div className="min-w-0 px-2 pb-2">
          {(loadingLists && !lists.length) || loading ? (
            <div className="flex items-center justify-center py-20 text-muted-foreground">
              <StatusMark status="running" size={20} label={t("common.loading")} />
            </div>
          ) : !selectedId ? (
            <EmptyState
              icon={PackageOpen}
              title={t("products.noProducts")}
              description={t("products.noListHint")}
              action={
                canManage ? (
                  <Button type="button" onClick={() => setNewListOpen(true)}>
                    <Plus className="h-4 w-4" />
                    {t("lists.new")}
                  </Button>
                ) : undefined
              }
            />
          ) : products.length === 0 ? (
            <EmptyState
              icon={PackageOpen}
              title={t("products.noProducts")}
              description={`${t("products.noProductsHint")} ${columnsHint}`}
              action={
                canManage ? (
                <Button type="button" onClick={() => setShowForm(true)}>
                  <Plus className="h-4 w-4" />
                  {t("products.newProduct")}
                </Button>
                ) : undefined
              }
            />
          ) : (
            <ProductsCatalogLayoutProvider>
                <ProductsHorecaTable
                  readOnly={!canManage}
                  products={products}
                  onProductUpdated={handleProductUpdated}
                  onProductDeleted={handleProductDeleted}
                />
            </ProductsCatalogLayoutProvider>
          )}
        </div>
      </Card>
    </div>
    </DashboardShell>
  );
}
