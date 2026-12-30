"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { Check, ChevronDown, Plus } from "lucide-react";
import { useTranslations } from "@/lib/i18n/locale-provider";
import { cn } from "@/lib/utils";
import type { Customer } from "@/types";

const ROW_H = 40;

/** Kupac u naslovu ponude: upiše se ime ili izabere iz šifarnika. */
export function CustomerTitleField({
  customers,
  customerId,
  name,
  onChange,
}: {
  customers: Customer[];
  customerId: number | null;
  name: string;
  onChange: (name: string, customerId: number | null) => void;
}) {
  const t = useTranslations();
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<"all" | "typing" | null>(null);
  const [active, setActive] = useState(-1);

  const query = name.trim().toLowerCase();
  const matches =
    open === "typing" && query
      ? customers.filter((c) => c.name.toLowerCase().includes(query))
      : customers;
  // Prvi red u celom spisku je „Novi kupac“.
  const rows: (Customer | null)[] = open === "typing" ? matches : [null, ...matches];
  const shown = open !== null && rows.length > 0;

  useEffect(() => {
    const list = listRef.current;
    if (!shown || !list || active < 0) return;
    const top = active * ROW_H;
    if (top < list.scrollTop) list.scrollTop = top;
    else if (top + ROW_H > list.scrollTop + list.clientHeight - 16) {
      list.scrollTop = top + ROW_H - list.clientHeight + 16;
    }
  }, [active, shown]);

  function close() {
    setOpen(null);
    setActive(-1);
  }

  function openAll() {
    setOpen("all");
    setActive(Math.max(0, customers.findIndex((c) => c.id === customerId) + 1));
  }

  function pick(customer: Customer | null) {
    onChange(customer?.name ?? "", customer?.id ?? null);
    close();
    inputRef.current?.focus();
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!shown) return openAll();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((prev) =>
        prev < 0 && step < 0 ? rows.length - 1 : (prev + step + rows.length) % rows.length,
      );
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (shown && active >= 0) pick(rows[active]);
      else close();
    } else if (event.key === "Escape" && shown) {
      event.preventDefault();
      close();
    }
  }

  return (
    <div
      className="relative flex min-w-0 items-center gap-2"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) close();
      }}
    >
      {/* Nevidljiv natpis drži polje tačno onoliko široko koliko je ime. */}
      <span className="relative block min-w-0 overflow-hidden">
        <span aria-hidden className="invisible block whitespace-pre pr-1">
          {name || t("quotes.customerTitle")}
        </span>
        <input
          ref={inputRef}
          id="customer"
          role="combobox"
          aria-label={t("quotes.customerName")}
          aria-expanded={shown}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={shown && active >= 0 ? `${listId}-${active}` : undefined}
          autoComplete="off"
          value={name}
          placeholder={t("quotes.customerTitle")}
          onChange={(event) => {
            const next = event.target.value;
            const match = customers.find(
              (c) => c.name.toLowerCase() === next.trim().toLowerCase(),
            );
            onChange(next, match?.id ?? null);
            setOpen(next.trim() && !match ? "typing" : null);
            setActive(-1);
          }}
          onKeyDown={onKeyDown}
          // Dugačko ime se posle kucanja opet vidi od početka.
          onBlur={(event) => {
            event.currentTarget.scrollLeft = 0;
          }}
          className="absolute inset-0 w-full bg-transparent font-[inherit] tracking-[inherit] text-foreground outline-none placeholder:text-muted-foreground/60"
        />
      </span>
      <button
        type="button"
        aria-label={t("quotes.pickCustomer")}
        title={t("quotes.pickCustomer")}
        aria-expanded={shown}
        onClick={() => {
          if (shown) close();
          else {
            openAll();
            inputRef.current?.focus();
          }
        }}
        data-ui-glass-btn=""
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-foreground/[0.07] transition-colors hover:bg-foreground/[0.12] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground"
      >
        <ChevronDown
          className={cn("h-4 w-4 transition-transform duration-200", shown && "rotate-180")}
          aria-hidden
        />
      </button>

      {shown ? (
        <div data-ui-glass="" className="ui-pop absolute left-0 top-[calc(100%+0.5rem)] z-40 w-80 max-w-[calc(100vw-5rem)]">
        <div
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label={t("customers.pick")}
          className="max-h-[min(19rem,50dvh)] overflow-y-auto overscroll-contain p-2 text-[14px] font-medium tracking-normal"
        >
          <div className="relative">
            {active >= 0 ? (
              <span
                aria-hidden
                className="absolute inset-x-0 top-0 h-10 rounded-xl bg-[var(--ui-fill)] transition-transform duration-200 ease-out motion-reduce:transition-none"
                style={{ transform: `translateY(${active * ROW_H}px)` }}
              />
            ) : null}
            {rows.map((customer, i) => {
              const selected = customer !== null && customer.id === customerId;
              return (
                <div
                  key={customer?.id ?? "new"}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={selected}
                  onPointerDown={(event) => event.preventDefault()}
                  onPointerMove={() => setActive(i)}
                  onClick={() => pick(customer)}
                  className="relative flex h-10 cursor-pointer items-center gap-2 px-3"
                >
                  {customer ? null : <Plus className="h-4 w-4 shrink-0" aria-hidden />}
                  <span className="min-w-0 flex-1 truncate">
                    {customer?.name ?? t("customers.pickNew")}
                  </span>
                  {selected ? <Check className="h-4 w-4 shrink-0" aria-hidden /> : null}
                </div>
              );
            })}
          </div>
        </div>
        </div>
      ) : null}
    </div>
  );
}
