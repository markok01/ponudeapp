"use client";

import { useTheme } from "next-themes";
import { useGlassKit } from "@/components/glass/use-glass-kit";
import { cn } from "@/lib/utils";

/** Prekidač; dodirna površina je 44px, kao i ostala dugmad. */
export function Switch({
  id,
  checked,
  onChange,
  disabled,
  label,
}: {
  id?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  label: string;
}) {
  const kit = useGlassKit();
  const { resolvedTheme } = useTheme();
  if (kit) {
    return (
      <span className="glass-switch grid h-11 w-fit shrink-0 place-items-center">
        <kit.GlassSwitch
          id={id}
          label=""
          aria-label={label}
          checked={checked}
          onChange={onChange}
          disabled={disabled}
          color={resolvedTheme === "dark" ? "#7d8697" : "#18181b"}
        />
      </span>
    );
  }

  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="group grid h-11 w-12 shrink-0 place-items-center rounded-xl outline-none disabled:opacity-50"
    >
      <span
        className={cn(
          "flex h-[26px] w-11 items-center rounded-full p-[3px] transition-colors duration-200 group-focus-visible:ring-2 group-focus-visible:ring-ring group-focus-visible:ring-offset-2 group-focus-visible:ring-offset-card",
          checked ? "bg-primary" : "bg-foreground/20",
        )}
      >
        <span
          className={cn(
            "h-5 w-5 rounded-md transition-transform duration-200 ease-out motion-reduce:transition-none",
            checked ? "translate-x-[18px] bg-primary-foreground" : "bg-white",
          )}
        />
      </span>
    </button>
  );
}
