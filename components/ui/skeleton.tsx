import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Sivi oblici koji drže mesto sadržaju, a preko svih zajedno prelazi jedan odsjaj.
 * Vide se tek kad učitavanje potraje (kašnjenje je u app/ui.css), da brza strana
 * ne bi zatreptala.
 */
export function Shimmer({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div role="status" className={cn("ui-shimmer", className)}>
      <span className="sr-only">{label}</span>
      <div aria-hidden>{children}</div>
    </div>
  );
}

/** Jedan sivi oblik; mera i zaobljenje idu kroz className. */
export function Bone({ className }: { className?: string }) {
  return <span className={cn("ui-bone", className)} />;
}

/* Različite dužine, da redovi liče na prave nazive. */
const WIDTHS = ["w-[62%]", "w-[44%]", "w-[74%]", "w-[53%]", "w-[67%]", "w-[38%]", "w-[58%]"];

export const boneWidth = (index: number) => WIDTHS[index % WIDTHS.length];

export function BoneRows({
  count,
  className,
  children,
}: {
  count: number;
  className?: string;
  children: (index: number) => ReactNode;
}) {
  return Array.from({ length: count }, (_, index) => (
    <div key={index} className={className}>
      {children(index)}
    </div>
  ));
}
