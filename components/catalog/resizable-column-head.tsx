"use client";

import { cn } from "@/lib/utils";
import { usePointerDrag } from "@/hooks/use-pointer-drag";

type ResizableColumnHeadProps = {
  children: React.ReactNode;
  align?: "left" | "center" | "right";
  onResize?: (delta: number) => void;
  headerFontPx: number;
  className?: string;
  resizable?: boolean;
};

export function ResizableColumnHead({
  children,
  align = "left",
  onResize,
  headerFontPx,
  className,
  resizable = true,
}: ResizableColumnHeadProps) {
  const { onPointerDown } = usePointerDrag("x", (d) => onResize?.(d), Boolean(onResize && resizable));

  return (
    <th
      className={cn(
        "catalog-cell first:pl-2 sticky top-0 z-10 bg-card font-normal text-muted-foreground",
        align === "center" && "text-center",
        align === "right" && "text-right",
        align === "left" && "text-left",
        className,
      )}
      style={{
        height: 30,
        fontSize: headerFontPx,
        paddingTop: 0,
        paddingBottom: 0,
      }}
    >
      <span className="block truncate px-1 first-letter:uppercase">{children}</span>
      {onResize && resizable ? (
        <span
          role="separator"
          aria-orientation="vertical"
          aria-label="Promeni širinu kolone"
          title="Prevucite za širinu kolone"
          className="catalog-col-resize-handle absolute right-0 top-0 z-20 h-full w-2 cursor-col-resize touch-none md:w-2"
          onPointerDown={onPointerDown}
        />
      ) : null}
    </th>
  );
}
