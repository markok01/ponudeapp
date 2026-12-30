"use client";

import Link from "next/link";
import { useAppNav } from "@/components/layout/app-nav";
import { MenuButton } from "@/components/layout/menu-button";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { BillingBanner } from "@/components/billing/billing-banner";
import { cn } from "@/lib/utils";

export const shellTitleClass =
  "min-w-0 truncate text-[23px] font-semibold leading-8 tracking-[-0.03em] sm:text-[length:inherit] sm:leading-[inherit]";

interface DashboardShellProps {
  /** Bez naslova strana crta svoj (početna i strana ponude). */
  title?: string;
  /** Umesto običnog naslova, kad naslov otvara meni. Sadrži svoj h1. */
  heading?: React.ReactNode;
  description?: React.ReactNode;
  /** Strana iznad ove; stoji sivo ispred naslova. */
  parent?: { label: string; href: string };
  children: React.ReactNode;
  actions?: React.ReactNode;
  printClassName?: string;
  /** Visina ekrana, uz sklopljen meni; ispod 1024px meni je fioka (nova/izmena ponude). */
  variant?: "default" | "workspace";
}

export function DashboardShell({
  title,
  heading,
  description,
  parent,
  children,
  actions,
  printClassName,
  variant = "default",
}: DashboardShellProps) {
  const isWorkspace = variant === "workspace";
  const { folded } = useAppNav();

  return (
    <div
      className={cn(
        "dashboard-bg flex min-h-[100dvh]",
        isWorkspace && "dashboard-workspace h-[100dvh] max-h-[100dvh] overflow-hidden",
        printClassName,
      )}
    >
      <div
        className={cn(
          "flex min-w-0 flex-1 flex-col",
          isWorkspace
            ? "min-h-0 overflow-hidden lg:pl-[5.5rem]"
            : cn(
                "app-nav-offset sm:pl-[5.5rem]",
                folded ? "lg:pl-[5.5rem]" : "lg:pl-[17.5rem]",
              ),
        )}
      >
        <main
          className={cn(
            "flex-1 px-3 pt-[max(0.75rem,env(safe-area-inset-top))]",
            isWorkspace
              ? "flex min-h-0 flex-col lg:pb-3 lg:pl-0"
              : "pb-3 max-sm:pb-[calc(var(--app-bottom-bar)+1rem)] sm:pl-0",
          )}
        >
          <div
            className={cn("relative min-w-0", isWorkspace && "flex min-h-0 flex-1 flex-col")}
          >
            {title || heading ? (
              <header className="app-header mb-4 sm:pl-2">
                <div className="flex items-center gap-3 lg:min-h-13">
                  <MenuButton className="sm:hidden" />
                  <div className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-baseline sm:gap-2.5 sm:text-[30px] sm:leading-10 sm:tracking-[-0.03em]">
                    {parent ? (
                      <Link
                        href={parent.href}
                        className="no-print shrink-0 self-start rounded-lg text-[12px] font-medium leading-4 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:self-auto sm:text-[length:inherit] sm:leading-[inherit]"
                      >
                        {parent.label}
                      </Link>
                    ) : null}
                    {heading ?? <h1 className={shellTitleClass}>{title}</h1>}
                  </div>
                  <div className="app-header-actions flex shrink-0 items-center gap-2">
                    {actions ? (
                      <div className="hidden items-center gap-2 sm:flex">{actions}</div>
                    ) : null}
                    <ThemeToggle />
                  </div>
                </div>
                {description ? (
                  <p className="print-description max-w-3xl max-sm:mt-2 text-[13px] leading-5 text-muted-foreground sm:text-sm">
                    {description}
                  </p>
                ) : null}
                {actions ? (
                  <div className="app-header-actions mt-3 flex flex-col gap-2 sm:hidden">
                    {actions}
                  </div>
                ) : null}
              </header>
            ) : isWorkspace ? null : (
              <div className="relative z-10 mb-3 flex items-center justify-between sm:absolute sm:right-0 sm:top-0 sm:mb-0 lg:top-1">
                <MenuButton className="sm:hidden" />
                <ThemeToggle />
              </div>
            )}
            <BillingBanner />
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
