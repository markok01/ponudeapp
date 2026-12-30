"use client";

import { SlidersHorizontal } from "lucide-react";
import { Popover } from "@/components/ui/popover";
import { SearchInput } from "@/components/ui/search-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useTranslations } from "@/lib/i18n/locale-provider";
import { cn } from "@/lib/utils";

interface CatalogFiltersProps {
  search: string;
  onSearchChange: (value: string) => void;
  category: string;
  onCategoryChange: (value: string) => void;
  categories: string[];
  showInactive: boolean;
  onShowInactiveChange: (value: boolean) => void;
}

/** Pretraga, brend i dugme za filtere. Kad je polje usko, i brend je u filterima. */
export function CatalogFilters({
  search,
  onSearchChange,
  category,
  onCategoryChange,
  categories,
  showInactive,
  onShowInactiveChange,
}: CatalogFiltersProps) {
  const t = useTranslations();
  const brandChosen = category !== "all";

  const brandSelect = (className?: string) => (
    <Select value={category} onValueChange={onCategoryChange}>
      <SelectTrigger data-ui-glass-btn="" className={className} aria-label={t("catalog.brand")}>
        <SelectValue placeholder={t("catalog.allBrands")} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="all">{t("catalog.allBrands")}</SelectItem>
        {categories.map((cat) => (
          <SelectItem key={cat} value={cat}>
            {cat}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  return (
    <div className="pb-find">
      <SearchInput
        placeholder={t("catalog.searchPlaceholder")}
        value={search}
        onChange={(e) => onSearchChange(e.target.value)}
        className="min-w-0 flex-1"
      />
      {categories.length > 0 ? brandSelect("pb-brand") : null}
      <Popover
        align="end"
        label={t("catalog.filters")}
        trigger={(props, open) => (
          <button
            {...props}
            aria-label={t("catalog.filters")}
            title={t("catalog.filters")}
            data-ui-glass-btn=""
            className={cn(
              "relative grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-border bg-card outline-none transition-colors hover:bg-muted/70 focus-visible:ring-2 focus-visible:ring-ring",
              open && "bg-muted/70",
            )}
          >
            <SlidersHorizontal className="h-4 w-4" />
            {showInactive || brandChosen ? (
              <span
                aria-hidden
                className={cn(
                  "absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-primary ring-2 ring-card",
                  !showInactive && "pb-narrow",
                )}
              />
            ) : null}
          </button>
        )}
      >
        {() => (
          <>
            {categories.length > 0 ? (
              <div className="pb-narrow pb-[7px]">{brandSelect()}</div>
            ) : null}
            <div className="flex min-h-11 items-center justify-between gap-3 pl-3 text-sm font-medium">
              {t("catalog.showInactive")}
              <Switch
                checked={showInactive}
                onChange={onShowInactiveChange}
                label={t("catalog.showInactive")}
              />
            </div>
          </>
        )}
      </Popover>
    </div>
  );
}
