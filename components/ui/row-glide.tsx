"use client";

import { useEffect, useRef, type PointerEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Sivo isticanje koje klizi za mišem od reda do reda, kao u meniju.
 * Pomera se direktno u DOM-u: cenovnik ima stotine redova i ne sme ponovo da se crta.
 */
export function RowGlide({
  children,
  className,
  resetKey,
  minWidth,
}: {
  children: ReactNode;
  className?: string;
  /** Kad se redovi promene, isticanje čeka sledeći pokret miša. */
  resetKey?: unknown;
  minWidth?: number;
}) {
  const markRef = useRef<HTMLDivElement>(null);

  function hide() {
    markRef.current?.removeAttribute("data-on");
  }

  useEffect(() => hide(), [resetKey]);

  function follow(event: PointerEvent<HTMLDivElement>) {
    const mark = markRef.current;
    if (!mark || event.pointerType !== "mouse") return;
    const row = (event.target as Element).closest<HTMLElement>(
      "[data-glide-row], [data-glide-rows] > tr",
    );
    if (!row) return hide();

    const appearing = !mark.hasAttribute("data-on");
    if (appearing) mark.style.transition = "none";
    mark.style.transform = `translateY(${row.offsetTop}px)`;
    mark.style.height = `${row.offsetHeight}px`;
    if (appearing) {
      void mark.offsetHeight;
      mark.style.transition = "";
    }
    mark.setAttribute("data-on", "");
  }

  return (
    <div className={cn("ui-glide", className)} style={{ minWidth }} onPointerOver={follow} onPointerLeave={hide}>
      <div ref={markRef} aria-hidden className="ui-glide__mark" />
      {children}
    </div>
  );
}
