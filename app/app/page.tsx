"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Users } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { toast } from "sonner";
import { errorText, sharedGet } from "@/lib/client-api";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { HoldDeleteButton } from "@/components/ui/action-buttons";
import { StartButton } from "@/components/start-button";
import { AttentionSkeleton } from "@/components/ui/page-skeletons";
import { EtherWaves } from "@/components/ui/ether-waves";
import { StatusMark } from "@/components/ui/status-mark";
import { useLocale, useTranslations } from "@/lib/i18n/locale-provider";
import type { Locale } from "@/lib/i18n/types";
import {
  clearQuoteDraft,
  hasDraftContent,
  loadQuoteDraft,
  loadShelf,
  quoteDraftStorageKey,
  saveQuoteDraft,
  saveShelf,
  type QuoteBuilderDraft,
} from "@/lib/quote-draft";
import { quoteDisplayStatus } from "@/lib/quote-status";
import { cn } from "@/lib/utils";
import type { Customer, PriceListRecord, Quote } from "@/types";

const DRAFT_KEY = quoteDraftStorageKey();
const MAX_CHIPS = 5;
const MAX_ROWS = 5;
/** Koliko dana pre i posle roka ponuda traži pažnju. */
const EXPIRY_WINDOW = 7;

const SR_MONTHS = [
  "januara",
  "februara",
  "marta",
  "aprila",
  "maja",
  "juna",
  "jula",
  "avgusta",
  "septembra",
  "oktobra",
  "novembra",
  "decembra",
];

async function getJson<T>(url: string): Promise<T> {
  const { ok, data } = await sharedGet<T>(url);
  if (!ok || data === null) throw new Error(url);
  return data;
}

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("");

function monthName(date: Date, locale: Locale) {
  return locale === "sr"
    ? SR_MONTHS[date.getMonth()]
    : date.toLocaleDateString("en-GB", { month: "long" });
}

function dayAndMonth(date: Date, locale: Locale) {
  return locale === "sr"
    ? `${date.getDate()}. ${monthName(date, locale)}`
    : `${date.getDate()} ${monthName(date, locale)}`;
}

/** "2027-01-02..." kao lokalni dan, bez pomeranja zbog vremenske zone. */
function localDay(value: string) {
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  return new Date(year, month - 1, day);
}

function daysFromToday(day: Date) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((day.getTime() - today.getTime()) / 86_400_000);
}

type Row = {
  key: string;
  name: string;
  detail: string;
  action: string;
  href?: string;
  onOpen?: () => void;
  busy?: boolean;
  onDiscard?: () => void;
};

export default function AppHomePage() {
  const t = useTranslations();
  const { locale } = useLocale();
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  const [customerName, setCustomerName] = useState("");
  const [quotes, setQuotes] = useState<Quote[] | null>(null);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [priceLists, setPriceLists] = useState<PriceListRecord[] | null>(null);
  const [isStaff, setIsStaff] = useState(false);
  const [staleIds, setStaleIds] = useState<number[]>([]);
  const [starting, setStarting] = useState(false);
  const [refreshingId, setRefreshingId] = useState<number | null>(null);
  /** Nedovršene ponude iz ovog prozora: tekuća, pa one sklonjene. */
  const [unfinished, setUnfinished] = useState<QuoteBuilderDraft[]>([]);

  useEffect(() => {
    let cancelled = false;
    const keep =
      <T,>(set: (value: T) => void) =>
      (value: T) => {
        if (!cancelled) set(value);
      };
    void Promise.resolve([loadQuoteDraft(DRAFT_KEY), ...loadShelf()].filter(hasDraftContent)).then(
      keep(setUnfinished),
    );
    getJson<{ authEnabled?: boolean; user?: { role?: string } | null }>("/api/auth/me")
      .then(
        keep((data) =>
          setIsStaff(
            !data.authEnabled || data.user?.role === "admin" || data.user?.role === "owner",
          ),
        ),
      )
      .catch(() => undefined);
    getJson<Quote[]>("/api/quotes")
      .then(async (data) => {
        const list = Array.isArray(data) ? data : [];
        if (cancelled) return;
        setQuotes(list);
        // Spisak ne govori da li su cene zastarele, pa se to pita za nacrte koji se vide.
        const drafts = list.filter((q) => q.status === "draft").slice(0, MAX_ROWS);
        const checked = await Promise.all(
          drafts.map((q) => getJson<Quote>(`/api/quotes/${q.id}`).catch(() => null)),
        );
        if (cancelled) return;
        setStaleIds(checked.flatMap((q) => (q?.prices_stale ? [q.id] : [])));
      })
      .catch(() => {
        if (cancelled) return;
        setQuotes([]);
        toast.error(t("quotes.listLoadFailed"));
      });
    getJson<Customer[]>("/api/customers")
      .then(keep((data) => setCustomers(Array.isArray(data) ? data : [])))
      .catch(() => undefined);
    getJson<PriceListRecord[]>("/api/price-lists")
      .then(keep((data) => setPriceLists(Array.isArray(data) ? data : null)))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [t]);

  // Na računaru se odmah kuca; na telefonu bi tastatura prekrila stranu.
  useEffect(() => {
    if (window.matchMedia("(pointer: fine) and (min-width: 1024px)").matches) {
      inputRef.current?.focus({ preventScroll: true });
    }
  }, []);

  const query = customerName.trim().toLowerCase();
  const chips = useMemo(() => {
    const names = [...(quotes ?? []).map((q) => q.customer_name), ...customers.map((c) => c.name)];
    const seen = new Set<string>();
    const found: string[] = [];
    for (const name of names) {
      const key = name.trim().toLowerCase();
      if (!key || seen.has(key) || (query && !key.includes(query))) continue;
      seen.add(key);
      found.push(name);
      if (found.length === MAX_CHIPS) break;
    }
    return found;
  }, [quotes, customers, query]);

  /** Otvara izabranu ponudu, a ostale nedovršene čuva sa strane. */
  function openDraft(next: QuoteBuilderDraft) {
    saveShelf(unfinished.filter((draft) => draft !== next));
    saveQuoteDraft(DRAFT_KEY, next);
    router.push("/quotes/new");
  }

  function startQuote(name: string) {
    const trimmed = name.trim();
    const same = trimmed
      ? unfinished.find((draft) => sameName(draft.customerName, trimmed))
      : undefined;
    openDraft(
      same ?? {
        customerName: trimmed,
        customerId: customers.find((c) => sameName(c.name, trimmed))?.id ?? null,
        note: "",
        validUntil: "",
        lines: [],
      },
    );
  }

  function discard(draft: QuoteBuilderDraft) {
    const rest = unfinished.filter((item) => item !== draft);
    clearQuoteDraft(DRAFT_KEY);
    saveShelf(rest);
    setUnfinished(rest);
  }

  async function refreshPrices(id: number) {
    setRefreshingId(id);
    try {
      const res = await fetch(`/api/quotes/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "refresh_prices" }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error);
      setStaleIds((prev) => prev.filter((item) => item !== id));
      toast.success(t("quotes.pricesRefreshed"));
    } catch (error) {
      toast.error(errorText(error, t("common.error")));
    } finally {
      setRefreshingId(null);
    }
  }

  const rows: Row[] = unfinished.map((draft, i) => ({
    key: `unfinished-${i}-${draft.customerName}`,
    name: draft.customerName.trim() || t("home.noName"),
    detail: t("home.unfinished", { count: draft.lines.length }),
    action: t("home.continue"),
    onOpen: () => openDraft(draft),
    onDiscard: () => discard(draft),
  }));
  if (priceLists?.length === 0 && isStaff) {
    rows.push({
      key: "price-list",
      name: t("home.noPriceList"),
      detail: t("home.noPriceListHint"),
      action: t("home.add"),
      href: "/upload",
    });
  }
  const expiring = (quotes ?? [])
    .filter((q) => q.status === "sent" && q.valid_until)
    .map((quote) => {
      const day = localDay(quote.valid_until as string);
      return { quote, day, left: daysFromToday(day) };
    })
    .filter(({ left }) => Math.abs(left) <= EXPIRY_WINDOW)
    // Prvo ono što tek ističe, pa ono što je već isteklo.
    .sort((a, b) => Number(a.left < 0) - Number(b.left < 0) || Math.abs(a.left) - Math.abs(b.left));
  for (const { quote, day, left } of expiring) {
    rows.push({
      key: `quote-${quote.id}`,
      name: quote.customer_name,
      detail:
        left === 0
          ? t("home.expiresToday")
          : left === 1
            ? t("home.expiresTomorrow")
            : t(left < 0 ? "home.expiredOn" : "home.expiresOn", {
                date: dayAndMonth(day, locale),
              }),
      action: t("home.open"),
      href: `/quotes/${quote.id}`,
    });
  }
  const drafts = (quotes ?? [])
    .filter((q) => q.status === "draft")
    .sort((a, b) => Number(staleIds.includes(b.id)) - Number(staleIds.includes(a.id)));
  for (const quote of drafts) {
    const stale = staleIds.includes(quote.id);
    rows.push({
      key: `quote-${quote.id}`,
      name: quote.customer_name,
      detail: stale
        ? t("home.stale")
        : t("home.draftFrom", { date: dayAndMonth(new Date(quote.created_at), locale) }),
      action: stale ? t("home.refresh") : t("home.continue"),
      ...(stale
        ? { onOpen: () => void refreshPrices(quote.id), busy: refreshingId === quote.id }
        : { href: `/quotes/${quote.id}/edit` }),
    });
  }

  const now = new Date();
  const activeList = priceLists?.find((l) => l.active) ?? priceLists?.[0];
  const counts = [
    {
      label: t("home.waiting"),
      value: quotes?.filter((q) => quoteDisplayStatus(q) === "sent").length,
      href: "/quotes",
    },
    {
      label: t("home.accepted", { month: monthName(now, locale) }),
      value: quotes?.filter((q) => {
        const made = new Date(q.created_at);
        return (
          q.status === "accepted" &&
          made.getMonth() === now.getMonth() &&
          made.getFullYear() === now.getFullYear()
        );
      }).length,
      href: "/quotes",
    },
    { label: t("home.products"), value: activeList?.product_count ?? (priceLists ? 0 : undefined), href: "/products" },
  ];

  return (
    <DashboardShell>
      <div className="relative isolate">
        <EtherWaves className="-inset-x-3 -top-20 h-48 sm:-top-3 sm:h-[27rem]" />
        <div className="mx-auto w-full max-w-[620px] pb-4 sm:pt-12">
          <h1 className="flex min-h-11 items-center text-[23px] font-semibold leading-tight tracking-[-0.03em] sm:text-[38px]">
            {t("home.question")}
          </h1>

          <form
            onSubmit={(event) => {
              event.preventDefault();
              setStarting(true);
              startQuote(customerName);
            }}
            data-ui-glass-field="live"
            className="ui-card ui-card--grow mt-4 rounded-xl border border-border bg-card p-[9px] sm:mt-6"
          >
            <div className="flex items-center gap-3 border-b border-border pb-2.5 pl-3">
              <Users className="h-5 w-5 shrink-0 text-muted-foreground" strokeWidth={1.6} aria-hidden />
              <input
                ref={inputRef}
                value={customerName}
                onChange={(event) => setCustomerName(event.target.value)}
                placeholder={t("home.customer")}
                aria-label={t("home.customer")}
                autoComplete="off"
                enterKeyHint="go"
                className="h-11 min-w-0 flex-1 bg-transparent text-[17px] outline-none placeholder:text-muted-foreground"
              />
              <StartButton ready={customerName.trim().length > 0} going={starting}>
                {t("home.start")}
              </StartButton>
            </div>
            {/* Visina ostaje ista dok se kuca; bez ijednog kupca nema šta da se prikaže. */}
            <div className={cn((quotes === null || quotes.length + customers.length > 0) && "min-h-[92px] pt-2.5")}>
              {chips.length ? (
                <>
                  <p className="px-3 text-[12px] text-muted-foreground">
                    {query ? t("home.matches") : t("home.recent")}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {chips.map((name) => (
                      <button
                        key={name}
                        type="button"
                        onClick={() => startQuote(name)}
                        data-ui-glass-btn=""
                        className="flex h-11 max-w-full items-center gap-2 rounded-xl bg-muted pl-1.5 pr-3.5 text-[13px] font-medium transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <span
                          aria-hidden
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent text-[11px] font-semibold uppercase text-accent-foreground"
                        >
                          {initials(name)}
                        </span>
                        <span className="truncate">{name}</span>
                      </button>
                    ))}
                  </div>
                </>
              ) : null}
            </div>
          </form>

          <h2 className="mt-8 text-[17px] font-semibold tracking-tight">{t("home.attention")}</h2>
          {quotes === null ? (
            <AttentionSkeleton />
          ) : rows.length ? (
            <AttentionRail rows={rows.slice(0, MAX_ROWS)} />
          ) : (
            <p className="mt-2 text-[14px] text-muted-foreground">{t("home.calm")}</p>
          )}

          <div className="mt-7 grid grid-cols-3 gap-3 border-t border-border pt-4">
            {counts.map((count) => (
              <Link
                key={count.label}
                href={count.href}
                className="-mx-2 rounded-xl px-2 py-1.5 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="block text-[24px] font-semibold leading-tight tracking-tight tabular-nums">
                  {count.value === undefined
                    ? "–"
                    : count.value.toLocaleString(locale === "sr" ? "sr-RS" : "en-GB")}
                </span>
                <span className="mt-0.5 block text-[12px] leading-snug text-muted-foreground sm:text-[13px]">
                  {count.label}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}

/** Šina sa tačkama: istaknuti red prati miša i tastaturu, kao izbor u meniju. */
function AttentionRail({ rows }: { rows: Row[] }) {
  const t = useTranslations();
  const reduce = useReducedMotion();
  const [active, setActive] = useState(0);
  const current = Math.min(active, rows.length - 1);
  const glide = reduce ? { duration: 0 } : { type: "spring" as const, stiffness: 520, damping: 42 };

  return (
    <ul className="relative mt-3" onPointerLeave={() => setActive(0)}>
      <span aria-hidden className="absolute bottom-3 left-[5px] top-3 w-px bg-border" />
      {rows.map((row, i) => {
        const on = i === current;
        const body = (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14px] font-medium">{row.name}</span>
              <span className="mt-0.5 block text-[13px] leading-snug text-muted-foreground">
                {row.detail}
              </span>
            </span>
            <span className="flex shrink-0 items-center gap-2 text-[13px] font-semibold text-primary">
              {row.busy ? <StatusMark status="running" size={14} /> : null}
              {row.action}
            </span>
          </>
        );
        const className =
          "relative flex min-w-0 flex-1 items-center gap-3 rounded-xl px-3 py-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
        return (
          <li
            key={row.key}
            className="relative flex items-center pl-[18px]"
            onPointerEnter={() => setActive(i)}
            onFocus={() => setActive(i)}
          >
            <span
              aria-hidden
              className={cn(
                "absolute left-[3px] top-1/2 h-[5px] w-[5px] -translate-y-1/2 rounded-full bg-muted-foreground/45 ring-[3px] ring-background transition-opacity",
                on && "opacity-0",
              )}
            />
            {on ? (
              <>
                <motion.span
                  aria-hidden
                  layoutId="attention-bar"
                  transition={glide}
                  className="absolute left-[4px] top-[calc(50%-9px)] h-[18px] w-[3px] rounded-full bg-foreground"
                />
                <motion.span
                  aria-hidden
                  layoutId="attention-pill"
                  transition={glide}
                  className="absolute inset-y-0 left-[18px] right-0 rounded-xl bg-accent/60"
                />
              </>
            ) : null}
            {row.href ? (
              <Link href={row.href} className={className}>
                {body}
              </Link>
            ) : (
              <button type="button" onClick={row.onOpen} disabled={row.busy} className={className}>
                {body}
              </button>
            )}
            {row.onDiscard ? (
              <HoldDeleteButton
                iconOnly
                className="mr-2"
                label={t("buttons.holdDelete")}
                onSettled={row.onDiscard}
              />
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
