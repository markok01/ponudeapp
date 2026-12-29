"use client";

import { useEffect, useState } from "react";

/** Vrednost pretrage tek kad kucanje zastane; prazno polje važi odmah. */
export function useSettledValue(value: string, delay = 160): string {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return value === "" ? "" : settled;
}
