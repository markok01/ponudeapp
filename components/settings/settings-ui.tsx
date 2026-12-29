"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function SectionHead({
  title,
  text,
  action,
}: {
  title: ReactNode;
  text?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="mb-4 flex items-start gap-3">
      <div className="min-w-0 flex-1">
        <h2 className="flex items-center gap-1.5 text-[19px] font-semibold leading-[26px] tracking-[-0.02em]">
          {title}
        </h2>
        {text ? <p className="mt-0.5 text-[13px] leading-5 text-muted-foreground">{text}</p> : null}
      </div>
      {action}
    </div>
  );
}

/** Naziv i objašnjenje levo, polje ili dugme desno; na uskom jedno ispod drugog. */
export function SettingRow({
  title,
  text,
  children,
  className,
}: {
  title: ReactNode;
  text?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3 border-t border-border py-5 @xl:flex-row @xl:items-center @xl:gap-8",
        className,
      )}
    >
      <div className="min-w-0 flex-1">
        <h3 className="flex items-center gap-1.5 text-sm font-medium">{title}</h3>
        {text ? (
          <div className="mt-0.5 max-w-prose text-[13px] leading-5 text-muted-foreground">{text}</div>
        ) : null}
      </div>
      {children ? <div className="shrink-0">{children}</div> : null}
    </div>
  );
}

/** Donja traka sa čuvanjem: levo piše šta još nije sačuvano. */
export function SaveBar({ note, children }: { note: string | null; children: ReactNode }) {
  return (
    <div className="mt-auto pt-5">
      <div className="flex min-h-[68px] flex-wrap items-center gap-3 border-t border-border pt-3">
        <p aria-live="polite" className="min-w-0 flex-1 text-[13px] text-muted-foreground">
          {note}
        </p>
        {children}
      </div>
    </div>
  );
}
