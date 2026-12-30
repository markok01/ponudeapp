"use client";

import { PanelLeftOpen } from "lucide-react";
import { useAppNav } from "@/components/layout/app-nav";
import { useTranslations } from "@/lib/i18n/locale-provider";
import { cn } from "@/lib/utils";

/** Otvara glavni meni tamo gde on nije stalno na ekranu. */
export function MenuButton({ className }: { className?: string }) {
  const t = useTranslations();
  const { drawerOpen, openDrawer } = useAppNav();

  return (
    <button
      type="button"
      onClick={openDrawer}
      aria-expanded={drawerOpen}
      aria-label={t("nav.openMenu")}
      data-ui-glass-btn=""
      className={cn(
        "app-menu-btn flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
    >
      <PanelLeftOpen className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden />
    </button>
  );
}
