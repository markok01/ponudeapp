"use client";

import { useEffect, useRef, useState } from "react";
import { Archive, Check, ChevronDown, Pencil, Plus, Star } from "lucide-react";
import { toast } from "sonner";
import { errorText } from "@/lib/client-api";
import { shellTitleClass } from "@/components/layout/dashboard-shell";
import { HoldDeleteButton, SaveButton } from "@/components/ui/action-buttons";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover } from "@/components/ui/popover";
import { useTranslations } from "@/lib/i18n/locale-provider";
import { fetchAppSettings } from "@/lib/app-settings";
import { defaultCurrencyForLocale, normalizeCurrency, type Currency } from "@/lib/currency";
import { CurrencySelect } from "@/components/ui/currency-select";
import { StatusMark } from "@/components/ui/status-mark";
import { cn } from "@/lib/utils";
import type { PriceListRecord, PriceListTemplate } from "@/types";

/** Prozor se otvara iz menija kog više nema, pa se fokus vraća na naslov. */
const focusTitle = () => document.querySelector<HTMLElement>(".app-header h1 button")?.focus();

/** Naslov strane je ime cenovnika; strelica otvara ostale cenovnike i radnje. */
export function PriceListTitle({
  lists,
  selected,
  onSelect,
  onChanged,
  onNew,
  onActivate,
  canManage = true,
}: {
  lists: PriceListRecord[];
  selected: PriceListRecord;
  onSelect: (id: number) => void;
  onChanged: () => void;
  onNew: () => void;
  onActivate: () => void;
  canManage?: boolean;
}) {
  const t = useTranslations();
  const [renameOpen, setRenameOpen] = useState(false);
  const [name, setName] = useState("");
  const [currency, setCurrency] = useState<Currency>("RSD");
  /** Sačuvano, a može još da se poništi: polja tada miruju. */
  const [renamed, setRenamed] = useState(false);
  const previous = useRef<{ name: string; currency: Currency } | null>(null);

  async function saveList(next: { name: string; currency: Currency }) {
    if (!selected) return;
    try {
      const res = await fetch(`/api/price-lists/${selected.id}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? t("lists.renameFailed"));
      onChanged();
    } catch (error) {
      toast.error(errorText(error, t("lists.renameFailed")));
      throw error;
    }
  }

  async function renameList() {
    if (selected) {
      previous.current = {
        name: selected.name,
        currency: normalizeCurrency(selected.currency),
      };
    }
    setRenamed(true);
    try {
      await saveList({ name, currency });
    } catch (error) {
      setRenamed(false);
      throw error;
    }
  }

  async function undoRename() {
    if (!previous.current) return;
    try {
      await saveList(previous.current);
      toast.message(t("buttons.undone"));
      setRenamed(false);
    } catch {
      setRenameOpen(false);
    }
  }

  async function archiveList() {
    if (!selected) return;
    try {
      const res = await fetch(`/api/price-lists/${selected.id}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ archived: true }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? t("lists.archiveFailed"));
      toast.success(t("lists.archived"));
    } catch (error) {
      toast.error(errorText(error, t("lists.archiveFailed")));
      throw error;
    }
  }

  if (!canManage && lists.length < 2) {
    return <h1 className={shellTitleClass}>{selected.name}</h1>;
  }

  return (
    <>
      <Popover
        className="min-w-0"
        unfold={false}
        label={t("lists.select")}
        trigger={(props, open) => (
          <h1 className={cn(shellTitleClass, "overflow-visible")}>
            <button
              {...props}
              className="group flex min-h-11 max-w-full items-center gap-2.5 rounded-xl text-left outline-none"
            >
              <span className="min-w-0 truncate">{selected.name}</span>
              <span
                data-ui-glass-btn="tile"
                className={cn(
                  "no-print grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-foreground/6 transition-colors group-hover:bg-foreground/10 group-focus-visible:ring-2 group-focus-visible:ring-ring",
                  open && "bg-foreground/10",
                )}
              >
                <ChevronDown
                  className={cn(
                    "h-[18px] w-[18px] transition-transform duration-200 motion-reduce:transition-none",
                    open && "rotate-180",
                  )}
                />
              </span>
            </button>
          </h1>
        )}
        panelClassName="text-sm leading-5 tracking-normal"
      >
        {(close) => (
          <>
            <div className="max-h-[min(40vh,308px)] overflow-y-auto overscroll-contain rounded-xl">
              {lists.map((list) => {
                const current = list.id === selected.id;
                return (
                  <button
                    key={list.id}
                    type="button"
                    className="ui-item"
                    aria-current={current}
                    onClick={() => {
                      close();
                      if (!current) onSelect(list.id);
                    }}
                  >
                    <span className="min-w-0 flex-1 truncate">{list.name}</span>
                    {list.active ? (
                      <Star
                        className="h-3.5 w-3.5 shrink-0 fill-current"
                        role="img"
                        aria-label={t("lists.activeBadge")}
                      />
                    ) : null}
                    <span className="shrink-0 text-xs font-normal tabular-nums text-muted-foreground">
                      {list.product_count} · {normalizeCurrency(list.currency)}
                    </span>
                    <span className={cn("h-5 w-5 shrink-0", current && "ui-tile")}>
                      {current ? <Check className="h-3 w-3" strokeWidth={3} /> : null}
                    </span>
                  </button>
                );
              })}
            </div>
            {canManage ? (
              <div className="mt-[7px] border-t border-border pt-[7px]">
                <button
                  type="button"
                  className="ui-item"
                  onClick={() => {
                    close();
                    onNew();
                  }}
                >
                  <Plus className="h-4 w-4 shrink-0" />
                  {t("lists.new")}
                </button>
                <button
                  type="button"
                  className="ui-item"
                  onClick={() => {
                    close();
                    setName(selected.name);
                    setCurrency(normalizeCurrency(selected.currency));
                    setRenamed(false);
                    setRenameOpen(true);
                  }}
                >
                  <Pencil className="h-4 w-4 shrink-0" />
                  {t("lists.editList")}
                </button>
                <button
                  type="button"
                  className="ui-item"
                  disabled={selected.active}
                  onClick={() => {
                    close();
                    onActivate();
                  }}
                >
                  <Star className="h-4 w-4 shrink-0" />
                  {t("lists.setActive")}
                </button>
                <HoldDeleteButton
                  className="ui-hold-item"
                  icon={<Archive className="h-4 w-4 shrink-0" />}
                  confirmedLabel={t("buttons.archived")}
                  disabled={lists.length < 2}
                  onConfirm={archiveList}
                  onSettled={() => {
                    close();
                    onChanged();
                  }}
                >
                  {t("buttons.holdArchive")}
                </HoldDeleteButton>
              </div>
            ) : null}
          </>
        )}
      </Popover>

      <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
        <DialogContent onCloseAutoFocus={focusTitle}>
          <DialogHeader>
            <DialogTitle>{t("lists.renameTitle")}</DialogTitle>
          </DialogHeader>
          <fieldset disabled={renamed} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="rename-list">{t("lists.name")}</Label>
              <Input
                id="rename-list"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="rename-currency">{t("lists.currency")}</Label>
              <CurrencySelect
                id="rename-currency"
                value={currency}
                onChange={setCurrency}
              />
            </div>
          </fieldset>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setRenameOpen(false)}>
              {t("common.cancel")}
            </Button>
            <SaveButton
              onCommit={renameList}
              onUndo={undoRename}
              onSettled={() => setRenameOpen(false)}
            />
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function NewPriceListDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (id: number) => void;
}) {
  const t = useTranslations();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent onCloseAutoFocus={focusTitle}>
        <DialogHeader>
          <DialogTitle>{t("lists.newTitle")}</DialogTitle>
          <DialogDescription>{t("lists.newHint")}</DialogDescription>
        </DialogHeader>
        <NewPriceListForm onCreated={onCreated} onClose={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

/** Nastaje pri svakom otvaranju prozora, pa uvek kreće prazna. */
function NewPriceListForm({
  onCreated,
  onClose,
}: {
  onCreated: (id: number) => void;
  onClose: () => void;
}) {
  const t = useTranslations();
  const [name, setName] = useState("");
  const [template, setTemplate] = useState<PriceListTemplate>("horeca");
  const [currency, setCurrency] = useState<Currency>("RSD");
  const [makeActive, setMakeActive] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    void fetchAppSettings().then((s) => {
      if (alive) {
        setCurrency(normalizeCurrency(s.currency) || defaultCurrencyForLocale(s.locale));
      }
    });
    return () => {
      alive = false;
    };
  }, []);

  async function createList() {
    setBusy(true);
    try {
      const res = await fetch("/api/price-lists", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim() || t("lists.defaultName"),
          template,
          active: makeActive,
          currency,
        }),
      });
      const data = (await res.json()) as PriceListRecord & {
        error?: string;
        redirect?: string;
      };
      if (!res.ok) throw new Error(data.error ?? t("lists.createFailed"));
      toast.success(t("lists.created"));
      onCreated(data.id);
      onClose();
    } catch (error) {
      toast.error(errorText(error, t("lists.createFailed")));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="list-name">{t("lists.name")}</Label>
          <Input
            id="list-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t("lists.defaultName")}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="list-currency">{t("lists.currency")}</Label>
          <CurrencySelect
            id="list-currency"
            value={currency}
            onChange={setCurrency}
          />
        </div>
        <div className="space-y-2">
          <Label>{t("lists.templateLabel")}</Label>
          <div className="grid gap-2">
            {(["empty", "simple", "horeca"] as PriceListTemplate[]).map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={template === key}
                className="ui-choice text-sm"
                onClick={() => setTemplate(key)}
              >
                <span className="flex items-center gap-2 font-medium">
                  {template === key ? <Check className="h-3.5 w-3.5" /> : null}
                  {t(`lists.template.${key}`)}
                </span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  {t(`lists.templateHint.${key}`)}
                </span>
              </button>
            ))}
          </div>
        </div>
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4 accent-primary"
            checked={makeActive}
            onChange={(e) => setMakeActive(e.target.checked)}
          />
          <span>{t("lists.setActive")}</span>
        </label>
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {t("common.cancel")}
        </Button>
        <Button type="button" disabled={busy} onClick={() => void createList()}>
          {busy ? <StatusMark status="running" size={16} /> : null}
          {t("lists.create")}
        </Button>
      </DialogFooter>
    </>
  );
}
