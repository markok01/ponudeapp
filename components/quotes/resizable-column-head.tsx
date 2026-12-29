"use client";

import { usePointerDrag } from "@/hooks/use-pointer-drag";
import { useTranslations } from "@/lib/i18n/locale-provider";
import { cn } from "@/lib/utils";

/** Zaglavlje kolone; ivica između dve kolone se hvata i vuče. */
export function ResizableColumnHead({
  children,
  align = "left",
  onResize,
}: {
  children: React.ReactNode;
  align?: "left" | "center" | "right";
  onResize?: (deltaPx: number) => void;
}) {
  const t = useTranslations();
  const { onPointerDown } = usePointerDrag("x", (d) => onResize?.(d), Boolean(onResize));

  return (
    <div
      role="columnheader"
      className={cn(
        "relative flex h-full min-w-0 items-center gap-1",
        align === "center" && "justify-center",
        align === "right" && "justify-end",
      )}
    >
      {children}
      {onResize ? (
        <span
          role="separator"
          aria-orientation="vertical"
          aria-label={t("quotes.resizeColumn")}
          title={t("quotes.resizeColumn")}
          className="qw-col-handle"
          onPointerDown={onPointerDown}
        />
      ) : null}
    </div>
  );
}
