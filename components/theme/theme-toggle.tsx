"use client";

import { useTheme } from "next-themes";
import { useEffect, useRef, useState } from "react";
import { waveTheme } from "@/components/theme/theme-wave";
import { useGlass } from "@/lib/glass";
import { playSound, wakeSound } from "@/lib/sounds";
import { useTranslations } from "@/lib/i18n/locale-provider";
import "@/components/theme/theme-toggle.css";

export function ThemeToggle() {
  const t = useTranslations();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  /** Skok ide samo posle klika, ne i pri učitavanju stranice. */
  const [jump, setJump] = useState<"in" | "out">();

  useEffect(() => setMounted(true), []);

  const { on: glass } = useGlass();
  /** Prelaz kroz staklo; učitava se samo kad je stakleni efekat uključen. */
  const throughGlass = useRef<typeof import("@/components/theme/theme-glass") | null>(null);
  useEffect(() => {
    if (!glass) return;
    let wanted = true;
    const timer = window.setTimeout(() => {
      import("@/components/theme/theme-glass")
        .then((module) => {
          if (!wanted) return;
          module.warmThemeGlass();
          throughGlass.current = module;
        })
        .catch(() => undefined);
    }, 600);
    return () => {
      wanted = false;
      window.clearTimeout(timer);
      throughGlass.current = null;
    };
  }, [glass]);

  if (!mounted) {
    return <div className="theme-toggle-slot h-11 w-[68px] shrink-0" aria-hidden />;
  }

  const isDark = resolvedTheme === "dark";

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      data-jump={jump}
      aria-label={isDark ? t("theme.light") : t("theme.dark")}
      onPointerDown={(event) => throughGlass.current?.loadIcons(event.currentTarget)}
      onClick={(event) => {
        const next = isDark ? "light" : "dark";
        const move = isDark ? "out" : "in";
        /* Bez pokreta nema skoka, pa nema ni zvuka skoka. */
        const jumps = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (jumps) wakeSound(move);
        const apply = () => {
          setJump(move);
          if (jumps) playSound(move);
          setTheme(next);
        };
        if (!throughGlass.current?.glassTheme(event.currentTarget, next, apply))
          waveTheme(event.currentTarget, next, apply);
      }}
      className="theme-toggle relative h-11 w-[68px] shrink-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span aria-hidden className="theme-toggle-z">z</span>
      <span aria-hidden className="theme-toggle-z">z</span>
      <span aria-hidden className="theme-toggle-z">z</span>
      <span aria-hidden className="theme-toggle-bed">
        <span className="theme-toggle-board" data-ui-glass-btn="bed" />
        <span className="theme-toggle-pillow" data-ui-glass-btn="bed" />
      </span>
      <span aria-hidden className="theme-toggle-face">
        <span className="theme-toggle-eye" />
        <span className="theme-toggle-eye" />
      </span>
      <span aria-hidden className="theme-toggle-blanket" data-ui-glass-btn="bed" />
    </button>
  );
}
