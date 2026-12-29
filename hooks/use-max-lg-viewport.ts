"use client";

import { useSyncExternalStore } from "react";

/** Tailwind `max-lg` — viewport &lt; 1024px. */
const QUERY = "(max-width: 1023px)";

function subscribe(onChange: () => void) {
  const mq = window.matchMedia(QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

export function useMaxLgViewport(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    // Server ne zna širinu ekrana; prava stigne odmah posle prvog crtanja.
    () => false,
  );
}
