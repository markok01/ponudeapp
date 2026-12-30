"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useGlassKit } from "@/components/glass/use-glass-kit";
import { cn } from "@/lib/utils";

/** Otvoren spisak iz Select-a crta se van panela, pa klik u njemu nije klik „sa strane“. */
const selectIsOpen = () =>
  Boolean(
    document.querySelector("[data-radix-select-viewport], [data-unfold-list]:popover-open"),
  );

export interface PopoverTriggerProps {
  type: "button";
  onClick: () => void;
  "aria-haspopup": "dialog";
  "aria-expanded": boolean;
  "aria-controls": string | undefined;
  "data-glass-host"?: "";
  "data-glass-unfold"?: "";
}

/** Panel koji iskače ispod dugmeta. Zatvara ga klik sa strane, Escape ili izlazak tasterom Tab. */
export function Popover({
  label,
  trigger,
  children,
  align = "start",
  className,
  panelClassName,
  unfold = true,
}: {
  label: string;
  trigger: (props: PopoverTriggerProps, open: boolean) => ReactNode;
  /** `close` vraća fokus na dugme, pa prozor otvoren posle toga zna gde da ga vrati. */
  children: (close: () => void) => ReactNode;
  align?: "start" | "end";
  className?: string;
  panelClassName?: string;
  /** Uz stakleni efekat panel se izlije iz dugmeta; ne za dugme bez svoje površine. */
  unfold?: boolean;
}) {
  const id = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const glassKit = useGlassKit();
  const kit = unfold ? glassKit : null;
  /** Staklo se posle zatvaranja vraća u dugme, pa panel do tada ostaje. */
  const [leaving, setLeaving] = useState(false);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    setLeaving(!open && kit !== null);
  }
  const shown = open || (leaving && kit !== null);
  const [triggerEl, setTriggerEl] = useState<Element | null>(null);
  const [panelEl, setPanelEl] = useState<Element | null>(null);

  useLayoutEffect(() => {
    setTriggerEl(
      kit
        ? (rootRef.current?.querySelector("[data-glass-unfold]") ?? null)
        : null,
    );
    setPanelEl(kit && shown ? panelRef.current : null);
  }, [kit, shown]);

  useEffect(() => {
    if (!leaving) return;
    let gone = false;
    const leave = () => {
      if (!gone) setLeaving(false);
    };
    const hold = panelRef.current?.querySelector(":scope > [data-glass-hold]");
    void Promise.allSettled(
      (hold?.getAnimations() ?? []).map((move) => move.finished),
    ).then(leave);
    const late = window.setTimeout(leave, 1500);
    return () => {
      gone = true;
      window.clearTimeout(late);
    };
  }, [leaving]);

  const close = useCallback(() => {
    document
      .querySelector<HTMLElement>(`[aria-controls="${id}"]`)
      ?.focus({ preventScroll: true });
    setOpen(false);
  }, [id]);

  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    (panel?.querySelector<HTMLElement>("[data-autofocus]") ?? panel)?.focus({
      preventScroll: true,
    });
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || selectIsOpen())
        return;
      event.preventDefault();
      close();
    };
    const onPointer = (event: PointerEvent) => {
      if (rootRef.current?.contains(event.target as Node) || selectIsOpen())
        return;
      setOpen(false);
    };
    document.addEventListener("keydown", onKey, true);
    document.addEventListener("pointerdown", onPointer, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("pointerdown", onPointer, true);
    };
  }, [open, close]);

  /** Strelice idu od stavke do stavke, kao u meniju. */
  function step(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    if (event.target instanceof HTMLTextAreaElement) return;
    const items = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>(
        "button:not(:disabled), a[href]",
      ),
    );
    if (!items.length) return;
    event.preventDefault();
    const at = items.indexOf(document.activeElement as HTMLElement);
    const next =
      event.key === "ArrowDown"
        ? (at + 1) % items.length
        : (at <= 0 ? items.length : at) - 1;
    items[next].focus();
  }

  return (
    <div
      ref={rootRef}
      className={cn("relative", className)}
      onBlur={(event) => {
        const to = event.relatedTarget as Node | null;
        if (to && !event.currentTarget.contains(to) && !selectIsOpen())
          setOpen(false);
      }}
    >
      {trigger(
        {
          type: "button",
          onClick: () => setOpen((value) => !value),
          "aria-haspopup": "dialog",
          "aria-expanded": open,
          "aria-controls": open ? id : undefined,
          ...(kit
            ? ({ "data-glass-host": "", "data-glass-unfold": "" } as const)
            : null),
        },
        open,
      )}
      {kit ? <kit.UnfoldGlass trigger={triggerEl} panel={panelEl} /> : null}
      {shown ? (
        <div
          ref={panelRef}
          id={id}
          role="dialog"
          inert={!open}
          {...(kit
            ? {
                "data-glass-popup": "",
                "data-glass-skip": "",
                "data-open": open ? "" : undefined,
                "data-ending-style": open ? undefined : "",
              }
            : { "data-ui-glass": "" })}
          aria-label={label}
          tabIndex={-1}
          onKeyDown={step}
          className={cn(
            kit ? "glass-unfold" : "ui-pop ui-pop--in",
            "absolute top-full z-40 mt-1.5 w-[min(340px,calc(100vw-24px))] p-[7px] outline-none",
            align === "end" ? "right-0" : "left-0",
            panelClassName,
          )}
        >
          <div data-glass-list={kit ? "" : undefined}>{children(close)}</div>
        </div>
      ) : null}
    </div>
  );
}
