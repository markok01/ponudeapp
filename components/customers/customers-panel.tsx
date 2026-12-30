"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpDown, ListFilter, Plus, Users, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { errorText } from "@/lib/client-api";
import { CustomerRow } from "@/components/customers/customer-row";
import { SaveButton } from "@/components/ui/action-buttons";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Hint } from "@/components/ui/hint";
import { Input } from "@/components/ui/input";
import { RowGlide } from "@/components/ui/row-glide";
import { SearchInput } from "@/components/ui/search-input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { PeopleSkeleton } from "@/components/ui/page-skeletons";
import { useTranslations } from "@/lib/i18n/locale-provider";
import type { Customer, CustomerWithQuotes } from "@/types";

const FILTERS = {
  all: { label: "customers.filterAll", match: () => true },
  with: { label: "customers.filterWith", match: (c) => c.quote_count > 0 },
  without: { label: "customers.filterWithout", match: (c) => c.quote_count === 0 },
  incomplete: { label: "customers.filterIncomplete", match: (c) => !c.tax_id || !c.email },
} satisfies Record<string, { label: string; match: (c: CustomerWithQuotes) => boolean }>;

const time = (value: string | undefined) => (value ? new Date(value).getTime() : 0);

/** Server šalje kupce po nazivu, pa isti ostaju tim redom. */
const SORTS = {
  name: { label: "customers.sortName", compare: () => 0 },
  nameDesc: { label: "customers.sortNameDesc", compare: null },
  lastQuote: {
    label: "customers.sortLastQuote",
    compare: (a, b) => time(b.quotes[0]?.created_at) - time(a.quotes[0]?.created_at),
  },
  mostQuotes: {
    label: "customers.sortMostQuotes",
    compare: (a, b) => b.quote_count - a.quote_count,
  },
  fewestQuotes: {
    label: "customers.sortFewestQuotes",
    compare: (a, b) => a.quote_count - b.quote_count,
  },
  newest: {
    label: "customers.sortNewest",
    compare: (a, b) => time(b.created_at) - time(a.created_at) || b.id - a.id,
  },
} satisfies Record<
  string,
  { label: string; compare: ((a: CustomerWithQuotes, b: CustomerWithQuotes) => number) | null }
>;

type FilterKey = keyof typeof FILTERS;
type SortKey = keyof typeof SORTS;

interface FormState {
  name: string;
  tax_id: string;
  address: string;
  email: string;
  phone: string;
}

const emptyForm: FormState = {
  name: "",
  tax_id: "",
  address: "",
  email: "",
  phone: "",
};

const customerForm = (customer: Customer): FormState => ({
  name: customer.name,
  tax_id: customer.tax_id ?? "",
  address: customer.address ?? "",
  email: customer.email ?? "",
  phone: customer.phone ?? "",
});

const toolClass =
  "border-transparent bg-[var(--ui-fill)] w-auto font-medium max-sm:min-w-0 max-sm:flex-auto";

function ToolLabel({ icon: Icon, children }: { icon: LucideIcon; children: string }) {
  return (
    <span className="flex min-w-0 items-center gap-2 text-sm">
      <Icon className="h-4 w-4 shrink-0" />
      <span className="truncate">{children}</span>
    </span>
  );
}

export function CustomersPanel({
  onCounts,
}: {
  /** Koliko ima svih kupaca i koliko njih bez ponude; pretraga ih ne menja. */
  onCounts: (all: number, withoutQuotes: number) => void;
}) {
  const t = useTranslations();
  const [customers, setCustomers] = useState<CustomerWithQuotes[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterKey>("all");
  const [sort, setSort] = useState<SortKey>("name");
  /** Kupac čije su ponude otvorene ispod reda. */
  const [openQuotes, setOpenQuotes] = useState<number | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [open, setOpen] = useState(false);
  /** Sačuvano, a može još da se poništi: polja tada miruju. */
  const [saved, setSaved] = useState(false);
  const createdId = useRef<number | null>(null);

  const load = useCallback(async (q: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/customers?quotes=1&q=${encodeURIComponent(q)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setCustomers(data);
      if (!q.trim()) {
        const all = data as CustomerWithQuotes[];
        onCounts(all.length, all.filter((customer) => !customer.quotes.length).length);
      }
    } catch {
      toast.error(t("customers.loadFailed"));
    } finally {
      setLoading(false);
    }
  }, [t, onCounts]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(search), 200);
    return () => window.clearTimeout(timer);
  }, [load, search]);

  const visible = useMemo(() => {
    const list = customers.filter(FILTERS[filter].match);
    const { compare } = SORTS[sort];
    return compare ? list.sort(compare) : list.reverse();
  }, [customers, filter, sort]);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setSaved(false);
    setOpen(true);
  }

  function openEdit(customer: Customer) {
    setEditing(customer);
    setForm(customerForm(customer));
    setSaved(false);
    setOpen(true);
  }

  async function write(url: string, method: "POST" | "PATCH" | "DELETE", body?: FormState) {
    try {
      const res = await fetch(url, {
        method,
        ...(body
          ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
          : {}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      void load(search);
      return data as Customer;
    } catch (error) {
      toast.error(errorText(error, t("common.error")));
      throw error;
    }
  }

  async function save() {
    setSaved(true);
    try {
      if (editing) {
        await write(`/api/customers/${editing.id}`, "PATCH", form);
      } else {
        createdId.current = (await write("/api/customers", "POST", form)).id;
      }
    } catch (error) {
      setSaved(false);
      throw error;
    }
  }

  /** Vraća kupca na stare podatke, a novog sklanja; prozor ostaje sa onim što je uneto. */
  async function undoSave() {
    try {
      if (editing) {
        await write(`/api/customers/${editing.id}`, "PATCH", customerForm(editing));
      } else {
        await write(`/api/customers/${createdId.current}`, "DELETE");
      }
      toast.message(t("buttons.undone"));
      setSaved(false);
    } catch {
      setOpen(false);
    }
  }

  async function remove(customer: Customer) {
    try {
      const res = await fetch(`/api/customers/${customer.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.success(t("customers.deleted"));
    } catch (error) {
      toast.error(errorText(error, t("common.error")));
      throw error;
    }
  }

  return (
    <div>
      <Card className="p-2">
        <div className="flex flex-wrap gap-2">
          <SearchInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("customers.search")}
            className="max-lg:w-full lg:flex-1"
          />
          <div className="flex gap-2 max-sm:w-full">
            <Select value={filter} onValueChange={(value) => setFilter(value as FilterKey)}>
              <SelectTrigger aria-label={t("customers.filter")} data-ui-glass-btn="" className={toolClass}>
                <ToolLabel icon={ListFilter}>
                  {filter === "all" ? t("customers.filter") : t(FILTERS[filter].label)}
                </ToolLabel>
              </SelectTrigger>
              <SelectContent align="end">
                {(Object.keys(FILTERS) as FilterKey[]).map((key) => (
                  <SelectItem key={key} value={key}>
                    {t(FILTERS[key].label)}{" "}
                    <span className="ml-1 font-normal tabular-nums text-muted-foreground">
                      {customers.filter(FILTERS[key].match).length}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={sort} onValueChange={(value) => setSort(value as SortKey)}>
              <SelectTrigger aria-label={t("customers.sort")} data-ui-glass-btn="" className={toolClass}>
                <ToolLabel icon={ArrowUpDown}>{t(SORTS[sort].label)}</ToolLabel>
              </SelectTrigger>
              <SelectContent align="end">
                {(Object.keys(SORTS) as SortKey[]).map((key) => (
                  <SelectItem key={key} value={key}>
                    {t(SORTS[key].label)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button onClick={openCreate} className="max-sm:w-full sm:max-lg:ml-auto">
            <Plus className="h-4 w-4" />
            {t("customers.new")}
          </Button>
        </div>

        {loading ? (
          <PeopleSkeleton className="mt-2" />
        ) : customers.length === 0 ? (
          <EmptyState
            icon={Users}
            title={t("customers.empty")}
            description={t("customers.emptyHint")}
          />
        ) : visible.length === 0 ? (
          <EmptyState
            icon={Users}
            title={t("customers.noMatch")}
            action={
              <Button variant="secondary" onClick={() => setFilter("all")}>
                {t("customers.showAll")}
              </Button>
            }
          />
        ) : (
          <RowGlide className="mt-2" resetKey={visible}>
            <ul>
              {visible.map((customer) => (
                <CustomerRow
                  key={customer.id}
                  customer={customer}
                  open={openQuotes === customer.id}
                  onToggle={() =>
                    setOpenQuotes((id) => (id === customer.id ? null : customer.id))
                  }
                  onEdit={() => openEdit(customer)}
                  onRemove={() => remove(customer)}
                  onRemoved={() => void load(search)}
                />
              ))}
            </ul>
          </RowGlide>
        )}
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? t("customers.edit") : t("customers.new")}</DialogTitle>
          </DialogHeader>
          <fieldset disabled={saved} className="space-y-3">
            <div className="space-y-1.5">
              <Label>{t("customers.name")}</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="block w-fit">
                <Hint text={t("help.taxId")}>{t("customers.taxId")}</Hint>
              </Label>
              <Input
                value={form.tax_id}
                onChange={(e) => setForm((f) => ({ ...f, tax_id: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t("customers.address")}</Label>
              <Input
                value={form.address}
                onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>{t("customers.email")}</Label>
                <Input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t("customers.phone")}</Label>
                <Input
                  value={form.phone}
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                />
              </div>
            </div>
          </fieldset>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              {t("common.cancel")}
            </Button>
            <SaveButton
              onCommit={save}
              onUndo={undoSave}
              onSettled={() => setOpen(false)}
              disabled={!form.name.trim()}
            />
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
