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

  // Dok se spisak skroluje, isticanje ide pravo na red pod mišem: klizanje bi
  // na velikom cenovniku crtalo celu tabelu u svakom kadru.
  useEffect(() => {
    let rest: number | undefined;
    const onScroll = (event: Event) => {
      const mark = markRef.current;
      if (!mark || !(event.target as Node).contains(mark)) return;
      mark.setAttribute("data-scrolling", "");
      window.clearTimeout(rest);
      rest = window.setTimeout(() => mark.removeAttribute("data-scrolling"), 120);
    };
    window.addEventListener("scroll", onScroll, { capture: true, passive: true });
    return () => {
      window.clearTimeout(rest);
      window.removeEventListener("scroll", onScroll, { capture: true });
    };
  }, []);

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
