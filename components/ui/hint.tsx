"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

const GAP = 8;
const EDGE = 12;

/**
 * Natpis koji sam objašnjava šta je: mišem pređe preko njega, tastaturom dođe do
 * njega, na telefonu ga dodirne. Objašnjenje je na nivou strane, pa ga ne seče
 * nijedno polje, i uvek staje u ekran.
 */
export function Hint({
  text,
  children,
  className,
  side = "top",
  tap = true,
}: {
  text: string;
  children: ReactNode;
  className?: string;
  side?: "top" | "bottom";
  /** false kad natpis na dodir već radi nešto drugo (dugme, natpis polja). */
  tap?: boolean;
}) {
  const id = useId();
  const anchorRef = useRef<HTMLSpanElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [open, setOpen] = useState(false);

  useEffect(() => () => clearTimeout(timer.current), []);

  useLayoutEffect(() => {
    const anchor = anchorRef.current;
    const panel = panelRef.current;
    if (!open || !anchor || !panel) return;
    const at = anchor.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = panel;
    const above = at.top - GAP - height;
    const below = at.bottom + GAP;
    const fitsAbove = above >= EDGE;
    const fitsBelow = below + height <= window.innerHeight - EDGE;
    const onTop = side === "top" ? fitsAbove || !fitsBelow : !fitsBelow && fitsAbove;
    const left = at.left + at.width / 2 - width / 2;
    panel.style.top = `${onTop ? above : below}px`;
    panel.style.left = `${Math.max(EDGE, Math.min(left, window.innerWidth - width - EDGE))}px`;
    panel.dataset.side = onTop ? "top" : "bottom";
  }, [open, side, text]);

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    const onPointer = (event: PointerEvent) => {
      /* Natpis koji na dodir otvara nešto svoje sklanja objašnjenje, da ne stoje oba. */
      if (!tap || !anchorRef.current?.contains(event.target as Node)) close();
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [open, tap]);

  if (!text.trim()) return <span className={className}>{children}</span>;

  /* Dok je otvoren panel samog dugmeta, objašnjenje bi mu samo smetalo. */
  const show = () => {
    if (!anchorRef.current?.querySelector('[aria-expanded="true"]')) setOpen(true);
  };
  const hide = () => {
    clearTimeout(timer.current);
    setOpen(false);
  };

  return (
    <span
      ref={anchorRef}
      className={cn("ui-hint", className)}
      data-open={open || undefined}
      tabIndex={tap ? 0 : undefined}
      aria-describedby={open ? id : undefined}
      onPointerEnter={(event) => {
        if (event.pointerType !== "mouse") return;
        clearTimeout(timer.current);
        timer.current = setTimeout(show, 120);
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse") hide();
      }}
      onPointerDown={() => {
        if (!tap) hide();
      }}
      onClick={() => {
        if (!tap) hide();
      }}
      onPointerUp={(event) => {
        if (tap && event.pointerType !== "mouse") setOpen((shown) => !shown);
      }}
      onFocus={(event) => {
        if (event.target.matches(":focus-visible")) show();
      }}
      onBlur={hide}
    >
      {children}
      {open
        ? createPortal(
            <div ref={panelRef} id={id} role="tooltip" className="ui-pop ui-hint__panel">
              {text}
            </div>,
            document.body,
          )
        : null}
    </span>
  );
}
