"use client";

import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { waveTheme } from "@/components/theme/theme-wave";
import { useTranslations } from "@/lib/i18n/locale-provider";
import "@/components/theme/theme-toggle.css";

export function ThemeToggle() {
  const t = useTranslations();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  /** Skok ide samo posle klika, ne i pri učitavanju stranice. */
  const [jump, setJump] = useState<"in" | "out">();

  useEffect(() => setMounted(true), []);

  if (!mounted) {
    return <div className="h-11 w-[68px] shrink-0" aria-hidden />;
  }

  const isDark = resolvedTheme === "dark";

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      data-jump={jump}
      aria-label={isDark ? t("theme.light") : t("theme.dark")}
      onClick={(event) => {
        const next = isDark ? "light" : "dark";
        waveTheme(event.currentTarget, next, () => {
          setJump(isDark ? "out" : "in");
          setTheme(next);
        });
      }}
      className="theme-toggle relative h-11 w-[68px] shrink-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span aria-hidden className="theme-toggle-z">z</span>
      <span aria-hidden className="theme-toggle-z">z</span>
      <span aria-hidden className="theme-toggle-z">z</span>
      <span aria-hidden className="theme-toggle-bed">
        <span className="theme-toggle-board" />
        <span className="theme-toggle-pillow" />
      </span>
      <span aria-hidden className="theme-toggle-face">
        <span className="theme-toggle-eye" />
        <span className="theme-toggle-eye" />
      </span>
      <span aria-hidden className="theme-toggle-blanket" />
    </button>
  );
}
