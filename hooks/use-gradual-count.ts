"use client";

import { startTransition, useEffect, useState } from "react";

const FIRST = 40;
const STEP = 80;

/**
 * Koliko redova velike liste da se nacrta. Prvi ekran se vidi odmah, a ostatak
 * stiže u delovima između kojih strana reaguje. Kad se spisak samo malo promeni,
 * već nacrtani redovi ostaju.
 */
export function useGradualCount(total: number): number {
  const [state, setState] = useState({ total, count: FIRST });
  let count = state.count;
  if (state.total !== total) {
    count = Math.max(FIRST, Math.min(state.count, state.total));
    setState({ total, count });
  }

  useEffect(() => {
    if (count >= total) return;
    const timer = window.setTimeout(() => {
      startTransition(() =>
        setState((prev) =>
          prev.total === total && prev.count === count ? { total, count: count + STEP } : prev,
        ),
      );
    }, 0);
    return () => window.clearTimeout(timer);
  }, [count, total]);

  return Math.min(count, total);
}
