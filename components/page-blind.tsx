"use client";

import { useLayoutEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/** Viši blok se ne otvara ceo, nego red po red iz njega. */
const ROW_MAX_PX = 140;
const DURATION_MS = 460;
/** Kašnjenje raste sa visinom na ekranu, pa se strana otvara odozgo nadole. */
const DELAY_PER_PX = 0.65;
const DELAY_MAX_MS = 560;
/** Koliko se posle prelaska čekaju podaci sa servera. */
const WAIT_MS = 10_000;
/** Toliko još pratimo stranu kad presijavanje nestane. */
const SETTLE_MS = 250;
/** Ovo ima svoj ulaz ili mora da miruje. */
const SKIP = ".ui-shimmer, .ui-waves, .theme-toggle, .theme-toggle-slot, .sr-only, .ui-pop, script, style";

const CLOSED: Keyframe = {
  opacity: 0,
  transform: "perspective(900px) translateY(-18px) rotateX(-72deg)",
  transformOrigin: "50% 0",
};
const OPENED: Keyframe = {
  opacity: 1,
  transform: "perspective(900px) translateY(0) rotateX(0deg)",
  transformOrigin: "50% 0",
};

/** Redovi koji se vide na ekranu, a još se nisu otvorili; važi za svaku stranu i polje. */
function collectRows(
  root: Element,
  rows: { el: HTMLElement; top: number }[],
  seen: WeakSet<Element>,
) {
  const bottom = window.innerHeight;
  for (const el of root.children) {
    if (!(el instanceof HTMLElement) || seen.has(el) || el.matches(SKIP)) continue;
    const box = el.getBoundingClientRect();
    if (!box.height && !el.childElementCount) continue;
    if (box.top > bottom) {
      /* Dugačke liste: ispod ekrana nema šta da se traži. */
      if (el.matches("tr, li, [data-glide-row]")) break;
      continue;
    }
    if (box.height && box.bottom < 0) continue;
    const place = getComputedStyle(el).position;
    if (place === "fixed" || (place === "absolute" && el.getAttribute("aria-hidden"))) continue;
    const split =
      el.childElementCount > 0 &&
      !el.matches("tr, li, button, a, label") &&
      (!box.height || box.height > ROW_MAX_PX || el.querySelector(".theme-toggle, .theme-toggle-slot, .ui-shimmer"));
    if (split) collectRows(el, rows, seen);
    else if (box.height && box.width) rows.push({ el, top: box.top });
  }
}

/**
 * Pri prelasku na drugu stranu polja i redovi se otvaraju jedan za drugim, kao
 * roletna. Prati se samo dok strana ne stigne; posle toga pretraga, filteri i
 * dodavanje rade bez efekta.
 */
export function PageBlind() {
  const pathname = usePathname();
  const entered = useRef(false);

  useLayoutEffect(() => {
    const first = !entered.current;
    entered.current = true;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const seen = new WeakSet<Element>();
    const page = () => document.querySelector("main") ?? document.querySelector(".dashboard-bg");
    let settle: ReturnType<typeof setTimeout> | undefined;

    function open(play: boolean) {
      const root = page();
      if (!root) return;
      const fresh: { el: HTMLElement; top: number }[] = [];
      collectRows(root, fresh, seen);
      for (const { el } of fresh) seen.add(el);
      if (!play || !fresh.length) return;
      const from = Math.min(...fresh.map((row) => row.top));
      for (const { el, top } of fresh) {
        el.animate([CLOSED, OPENED], {
          duration: DURATION_MS,
          delay: Math.min(DELAY_MAX_MS, (top - from) * DELAY_PER_PX),
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
          fill: "backwards",
        });
      }
    }

    function stop() {
      watch.disconnect();
      clearTimeout(settle);
      clearTimeout(limit);
      document.removeEventListener("pointerdown", stop, true);
      document.removeEventListener("keydown", stop, true);
    }

    function stopWhenLoaded() {
      clearTimeout(settle);
      if (page()?.querySelector(".ui-shimmer")) return;
      settle = setTimeout(stop, SETTLE_MS);
    }

    const watch = new MutationObserver(() => {
      open(true);
      stopWhenLoaded();
    });
    const limit = setTimeout(stop, WAIT_MS);

    /* Prvo otvaranje aplikacije: strana se već vidi, pa se otvara samo ono što tek stiže. */
    open(!first);
    watch.observe(document.body, { childList: true, subtree: true });
    document.addEventListener("pointerdown", stop, true);
    document.addEventListener("keydown", stop, true);
    stopWhenLoaded();
    return stop;
  }, [pathname]);

  return null;
}
