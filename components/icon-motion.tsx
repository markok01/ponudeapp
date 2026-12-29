"use client";

import { useEffect } from "react";
import "./icon-motion.css";

/** Ono na šta se klikće; ikonica se pomera kad miš uđe u celo polje, ne samo u nju. */
const CONTROL =
  "a[href], button, label, summary, [role='button'], [role='option'], [role='switch'], [role='combobox'], [role='menuitem'], [data-glide-row], .cursor-pointer";
const ICON = "svg.lucide, svg[data-icon]";
/** Najduži pokret sa kašnjenjem poslednjeg dela. */
const PLAY_MS = 760;

/**
 * Sve ikonice u aplikaciji odigraju se jednom, kao u glavnom meniju:
 * na računaru kad miš pređe preko dugmeta, na telefonu kad se dodirne.
 * Pokret svake ikonice je u icon-motion.css, po njenom imenu.
 */
export function IconMotion() {
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const timers = new Map<Element, number>();
    let touch = false;

    function play(target: EventTarget | null, from: EventTarget | null = null) {
      if (reduced.matches || !(target instanceof Element)) return;
      const control = target.closest(CONTROL);
      /* Ikonica koja nije na dugmetu, na primer uz naslov, pomera se kad je miš na tom redu. */
      const zone = control ?? target.closest(ICON)?.parentElement ?? iconRow(target);
      if (!zone || (from instanceof Node && zone.contains(from))) return;
      if (zone.matches(":disabled, [aria-disabled='true']")) return;

      for (const icon of zone.querySelectorAll(ICON)) {
        if (timers.has(icon) || icon.closest(CONTROL) !== control) continue;
        icon.setAttribute("data-playing", "");
        timers.set(
          icon,
          window.setTimeout(() => {
            icon.removeAttribute("data-playing");
            timers.delete(icon);
          }, PLAY_MS),
        );
      }
    }

    const over = (event: PointerEvent) => {
      if (event.pointerType === "mouse") play(event.target, event.relatedTarget);
    };
    const down = (event: PointerEvent) => {
      touch = event.pointerType !== "mouse";
    };
    /* Na dodir tek uz klik, da se ikonice ne pomeraju dok se lista samo prevlači. */
    const click = (event: MouseEvent) => {
      if (touch) play(event.target);
    };

    document.addEventListener("pointerover", over, { passive: true });
    document.addEventListener("pointerdown", down, { passive: true, capture: true });
    document.addEventListener("click", click, { passive: true, capture: true });
    return () => {
      document.removeEventListener("pointerover", over);
      document.removeEventListener("pointerdown", down, { capture: true });
      document.removeEventListener("click", click, { capture: true });
      for (const [icon, timer] of timers) {
        window.clearTimeout(timer);
        icon.removeAttribute("data-playing");
      }
    };
  }, []);

  return null;
}

/** Red čija je ikonica neposredno u njemu (naslov sekcije, napomena). */
function iconRow(target: Element): Element | null {
  for (const element of [target, target.parentElement]) {
    if (element && Array.from(element.children).some((child) => child.matches(ICON))) return element;
  }
  return null;
}
