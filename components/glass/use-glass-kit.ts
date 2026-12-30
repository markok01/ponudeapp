"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useGlass } from "@/lib/glass";

type GlassKit = typeof import("./glass-kit");

let kit: GlassKit | null = null;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

function load() {
  loading ??= import("./glass-kit")
    .then((parts) => {
      // Bez WebGL-a stakla nema, pa ostaju obični delovi.
      if (parts.glassWorks()) kit = parts;
      listeners.forEach((tell) => tell());
    })
    .catch(() => {
      loading = null;
    });
}

function subscribe(tell: () => void) {
  listeners.add(tell);
  return () => void listeners.delete(tell);
}

/** Stakleni prekidač, sočivo i spiskovi; `null` dok je efekat ugašen ili se još učitava. */
export function useGlassKit(): GlassKit | null {
  const { on } = useGlass();
  const loaded = useSyncExternalStore(
    subscribe,
    () => kit,
    () => null,
  );
  useEffect(() => {
    if (on) load();
  }, [on]);
  return on ? loaded : null;
}
