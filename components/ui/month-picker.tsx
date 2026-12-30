"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLocale } from "@/lib/i18n/locale-provider";

const pad = (n: number) => String(n).padStart(2, "0");
const toYmd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** Podne, da letnje računanje vremena ne pomeri dan. */
const fromYmd = (ymd: string) => new Date(`${ymd.slice(0, 10)}T12:00:00`);
const addDays = (d: Date, days: number) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() + days, 12);

const QUICK_DAYS = [7, 15, 30];

const STEPS: Record<string, number> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: -7,
  ArrowDown: 7,
};

/** Mesečni kalendar za izbor jednog dana; vrednost je „2027-01-15“ ili prazno. */
export function MonthPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const { locale, t } = useLocale();
  const tag = locale === "sr" ? "sr-Latn-RS" : "en-GB";
  const today = new Date();
  const selected = value ? value.slice(0, 10) : "";
  /** Dan do kog se došlo strelicama; po njemu se zna i koji je mesec otvoren. */
  const [at, setAt] = useState(() => (selected ? fromYmd(selected) : today));
  const gridRef = useRef<HTMLDivElement>(null);
  const byKeys = useRef(false);

  useEffect(() => {
    if (!byKeys.current) return;
    byKeys.current = false;
    gridRef.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus();
  }, [at]);

  const year = at.getFullYear();
  const month = at.getMonth();
  const first = new Date(year, month, 1, 12);
  const blanks = (first.getDay() + 6) % 7;
  const total = new Date(year, month + 1, 0).getDate();
  const days = Array.from({ length: total }, (_, i) => new Date(year, month, i + 1, 12));
  const title = first.toLocaleDateString(tag, { month: "long", year: "numeric" });
  /* 4. januar 2027. je ponedeljak. */
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    new Date(2027, 0, 4 + i, 12).toLocaleDateString(tag, { weekday: "short" }).replace(".", ""),
  );

  const turn = (by: number) =>
    setAt(new Date(year, month + by, Math.min(at.getDate(), new Date(year, month + by + 1, 0).getDate()), 12));

  return (
    <div>
      <div className="flex items-center">
        <p className="min-w-0 flex-1 pl-2 text-[15px] font-semibold tracking-tight first-letter:uppercase" aria-live="polite">
          {title}
        </p>
        <button type="button" className="ui-day w-11" aria-label={t("calendar.previous")} onClick={() => turn(-1)}>
          <ChevronLeft className="h-4 w-4" aria-hidden />
        </button>
        <button type="button" className="ui-day w-11" aria-label={t("calendar.next")} onClick={() => turn(1)}>
          <ChevronRight className="h-4 w-4" aria-hidden />
        </button>
      </div>
      <div aria-hidden className="grid grid-cols-7 py-1 text-center text-[11px] text-muted-foreground">
        {weekdays.map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>
      <div
        ref={gridRef}
        role="group"
        aria-label={title}
        className="grid grid-cols-7"
        onKeyDown={(event) => {
          const step = STEPS[event.key];
          if (!step) return;
          event.preventDefault();
          event.stopPropagation();
          byKeys.current = true;
          setAt(addDays(at, step));
        }}
      >
        {days.map((day, index) => {
          const ymd = toYmd(day);
          return (
            <button
              key={ymd}
              type="button"
              className="ui-day"
              style={index === 0 ? { gridColumnStart: blanks + 1 } : undefined}
              tabIndex={day.getDate() === at.getDate() ? 0 : -1}
              aria-label={day.toLocaleDateString(tag, { day: "numeric", month: "long", year: "numeric" })}
              aria-pressed={ymd === selected}
              data-today={ymd === toYmd(today) || undefined}
              data-past={ymd < toYmd(today) || undefined}
              onClick={() => onChange(ymd)}
            >
              {day.getDate()}
            </button>
          );
        })}
      </div>
      <div className="mt-[7px] flex gap-2 border-t border-border pt-[7px]">
        {QUICK_DAYS.map((count) => (
          <button
            key={count}
            type="button"
            className="ui-day ui-day--quick flex-1"
            onClick={() => onChange(toYmd(addDays(today, count)))}
          >
            {t("calendar.days", { count })}
          </button>
        ))}
        <button
          type="button"
          className="ui-day flex-1"
          disabled={!selected}
          onClick={() => onChange("")}
        >
          {t("calendar.clear")}
        </button>
      </div>
    </div>
  );
}
