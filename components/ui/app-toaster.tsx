"use client";

import { Toaster } from "sonner";
import { useMaxMdViewport } from "@/hooks/use-max-md-viewport";

/** Iznad donje trake menija na telefonu. */
const BOTTOM_OFFSET =
  "max(calc(var(--app-bottom-bar) + var(--app-dock, 0px) + 0.75rem), 1rem, env(safe-area-inset-bottom))";

export function AppToaster() {
  const maxMd = useMaxMdViewport();

  return (
    <Toaster
      position={maxMd ? "bottom-center" : "top-right"}
      offset={maxMd ? BOTTOM_OFFSET : undefined}
      mobileOffset={{
        bottom: BOTTOM_OFFSET,
      }}
      toastOptions={{
        classNames: {
          toast:
            "rounded-xl border border-border bg-card text-foreground shadow-[var(--shadow-pop)]",
          title: "font-medium",
          description: "text-muted-foreground text-sm",
          success: "border-success/30",
          error: "border-destructive/30",
          actionButton: "!h-11 !rounded-xl !px-4 !text-sm",
        },
      }}
      closeButton
      richColors
    />
  );
}
