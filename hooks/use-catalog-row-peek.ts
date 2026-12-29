"use client";

import { useCallback, useEffect, useRef } from "react";

const LONG_PRESS_MS = 480;

/** Dugi pritisak na red cenovnika — prikaži naziv bez dodavanja u ponudu. */
export function useCatalogRowPeek(onPeek: () => void) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => clearTimer, [clearTimer]);

  const onTouchStart = useCallback(() => {
    clearTimer();
    timerRef.current = setTimeout(() => {
      onPeek();
      if (typeof navigator !== "undefined" && navigator.vibrate) {
        navigator.vibrate(10);
      }
    }, LONG_PRESS_MS);
  }, [clearTimer, onPeek]);

  return { onTouchStart, onTouchEnd: clearTimer, onTouchCancel: clearTimer, onTouchMove: clearTimer };
}
