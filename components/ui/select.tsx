"use client";

import * as React from "react";
import * as SelectPrimitive from "@radix-ui/react-select";
import { Check, ChevronDown } from "lucide-react";
import { useGlassKit } from "@/components/glass/use-glass-kit";
import { cn } from "@/lib/utils";

/** Dok je stakleni efekat upaljen, spisak se izliva iz dugmeta (components/glass/glass-kit.tsx). */
const GlassParts = React.createContext<ReturnType<typeof useGlassKit>>(null);

type SelectProps = {
  value?: string;
  onValueChange?: (value: string) => void;
  disabled?: boolean;
  children?: React.ReactNode;
};

function Select(props: SelectProps) {
  const kit = useGlassKit();
  return (
    <GlassParts.Provider value={kit}>
      {kit ? (
        <kit.UnfoldSelect {...props} />
      ) : (
        <SelectPrimitive.Root {...props} />
      )}
    </GlassParts.Provider>
  );
}

function SelectValue({ placeholder }: { placeholder?: React.ReactNode }) {
  const kit = React.useContext(GlassParts);
  return kit ? (
    <kit.UnfoldSelectValue placeholder={placeholder} />
  ) : (
    <SelectPrimitive.Value placeholder={placeholder} />
  );
}

const SelectTrigger = React.forwardRef<
  React.ElementRef<typeof SelectPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Trigger>
>(({ className, children, ...props }, ref) => {
  const kit = React.useContext(GlassParts);
  const look = cn(
    "flex h-11 w-full items-center justify-between gap-2 rounded-xl border border-input bg-card px-3.5 py-2 text-base text-left transition-[border-color] duration-150 focus:border-ring focus:outline-none [&>span]:truncate disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm",
    className,
  );
  if (kit) {
    return (
      <kit.UnfoldSelectTrigger ref={ref} className={look} {...props}>
        {children}
      </kit.UnfoldSelectTrigger>
    );
  }
  return (
    <SelectPrimitive.Trigger ref={ref} className={look} {...props}>
      {children}
      <SelectPrimitive.Icon asChild>
        <ChevronDown className="h-4 w-4 shrink-0 opacity-50" />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  );
});
SelectTrigger.displayName = SelectPrimitive.Trigger.displayName;

const SelectContent = React.forwardRef<
  React.ElementRef<typeof SelectPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Content>
>(({ className, children, position = "popper", ...props }, ref) => {
  const kit = React.useContext(GlassParts);
  if (kit) {
    return (
      <kit.UnfoldSelectContent className={className} align={props.align}>
        {children}
      </kit.UnfoldSelectContent>
    );
  }
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Content
        ref={ref}
        className={cn(
          "relative z-50 max-h-96 min-w-[8rem] ui-pop overflow-hidden",
          position === "popper" && "data-[side=bottom]:translate-y-1",
          className,
        )}
        position={position}
        data-ui-glass=""
        {...props}
      >
        <SelectPrimitive.Viewport className="p-2">
          {children}
        </SelectPrimitive.Viewport>
      </SelectPrimitive.Content>
    </SelectPrimitive.Portal>
  );
});
SelectContent.displayName = SelectPrimitive.Content.displayName;

const SelectItem = React.forwardRef<
  React.ElementRef<typeof SelectPrimitive.Item>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Item>
>(({ className, children, ...props }, ref) => {
  const kit = React.useContext(GlassParts);
  if (kit) {
    return (
      <kit.UnfoldSelectItem
        value={props.value}
        disabled={props.disabled}
        className={className}
      >
        {children}
      </kit.UnfoldSelectItem>
    );
  }
  return (
    <SelectPrimitive.Item
      ref={ref}
      className={cn(
        "relative flex w-full cursor-default select-none items-center rounded-xl py-2.5 pl-8 pr-3 text-sm font-medium outline-none focus:bg-[var(--ui-fill)] data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
        className,
      )}
      {...props}
    >
      <span className="absolute left-2 flex h-3.5 w-3.5 items-center justify-center">
        <SelectPrimitive.ItemIndicator>
          <Check className="h-4 w-4" />
        </SelectPrimitive.ItemIndicator>
      </span>
      <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
    </SelectPrimitive.Item>
  );
});
SelectItem.displayName = SelectPrimitive.Item.displayName;

export { Select, SelectValue, SelectTrigger, SelectContent, SelectItem };
