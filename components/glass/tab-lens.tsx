"use client";

import { useGlassKit } from "./use-glass-kit";

/**
 * Stakleno sočivo koje klizi između tabova. Stoji kao prvo u okviru sa `data-glass-host`,
 * dugmad nose `data-glass-option`, a izabrano u sebi ima `TabMark`.
 */
export function TabLens({ value, menu = false }: { value: string; menu?: boolean }) {
  const kit = useGlassKit();
  if (!kit) return null;
  // `menu`: uspravan spisak na staklu, isto sočivo kao u glavnom meniju.
  return menu ? (
    <kit.GlassLens value={value} orientation="vertical" surface="hybrid" />
  ) : (
    <kit.GlassLens value={value} surface="liquid" />
  );
}

/** Mirna oznaka izabranog taba; njenu boju i uglove preuzima sočivo. */
export function TabMark({ className }: { className: string }) {
  return useGlassKit() ? (
    <span
      aria-hidden
      data-glass-highlight=""
      className={`glass-tab-mark ${className}`}
    />
  ) : null;
}
