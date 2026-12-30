"use client";

import {
  Children,
  createContext,
  forwardRef,
  Fragment,
  isValidElement,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";
import * as Kit from "@ui-sdk/react/select";
import { getGlassEngine } from "@/components/liquid-glass/engine";
import {
  GlassPopupAnchor,
  GlassPopupSurface,
  useGlassPopup,
  type GlassPopup,
} from "@/components/liquid-glass/glass-popup";
import { cn } from "@/lib/utils";

export { GlassLens } from "@/components/liquid-glass/glass-lens";
export { Switch as GlassSwitch } from "@/components/liquid-glass/controls/Switch";

export const glassWorks = () => getGlassEngine() !== null;

/** Panel iz `ui/popover.tsx` koji se izlije iz svog dugmeta. */
export function UnfoldGlass({
  trigger,
  panel,
}: {
  trigger: Element | null;
  panel: Element | null;
}) {
  const popup = useGlassPopup({ surface: "liquid" });
  return (
    <>
      {trigger
        ? createPortal(<GlassPopupAnchor popup={popup} />, trigger)
        : null}
      {panel ? createPortal(<GlassPopupSurface popup={popup} />, panel) : null}
    </>
  );
}

type SelectParts = {
  popup: GlassPopup;
  labels: Map<string, ReactNode>;
  /** Spisak otvoren u prozoru mora da stoji u njemu, inače ga prozor smatra klikom sa strane. */
  home: HTMLElement | null;
  setHome: (home: HTMLElement | null) => void;
};
const SelectContext = createContext<SelectParts | null>(null);

function useParts() {
  const parts = useContext(SelectContext);
  if (!parts) throw new Error("Deo spiska mora da stoji u <Select>.");
  return parts;
}

/** Natpis izabranog se vidi i pre prvog otvaranja, pa se čita iz stavki. */
function readLabels(children: ReactNode, into: Map<string, ReactNode>) {
  Children.forEach(children, (child) => {
    if (!isValidElement<{ value?: unknown; children?: ReactNode }>(child))
      return;
    const { value, children: inner } = child.props;
    if (typeof value === "string" && child.type !== Fragment)
      into.set(value, inner);
    else readLabels(inner, into);
  });
  return into;
}

export function UnfoldSelect({
  value,
  onValueChange,
  disabled,
  children,
}: {
  value?: string;
  onValueChange?: (value: string) => void;
  disabled?: boolean;
  children?: ReactNode;
}) {
  const popup = useGlassPopup({ surface: "liquid" });
  const [home, setHome] = useState<HTMLElement | null>(null);
  const labels = useMemo(() => readLabels(children, new Map()), [children]);
  const parts = useMemo(
    () => ({ popup, labels, home, setHome }),
    [popup, labels, home],
  );

  return (
    <SelectContext.Provider value={parts}>
      <Kit.Select<string>
        value={value || null}
        onValueChange={(next) => {
          if (next !== null) onValueChange?.(next);
        }}
        disabled={disabled}
      >
        {children}
      </Kit.Select>
    </SelectContext.Provider>
  );
}

export const UnfoldSelectTrigger = forwardRef<
  HTMLButtonElement,
  ComponentPropsWithoutRef<"button">
>(function UnfoldSelectTrigger({ children, disabled, ...props }, ref) {
  const { popup, setHome } = useParts();
  const place = useCallback(
    (el: HTMLButtonElement | null) => {
      if (typeof ref === "function") ref(el);
      else if (ref) ref.current = el;
      if (!el) return;
      setHome(el.closest<HTMLElement>('[role="dialog"]'));
      // U staklenom panelu dugme ostaje puno; inače bi se kroz njega videla strana ispod panela.
      if (el.closest("[data-glass-popup]")) el.dataset.glassFill = "";
    },
    [ref, setHome],
  );
  return (
    <Kit.SelectTrigger
      ref={place}
      {...(props as object)}
      disabled={disabled}
      data-glass-host=""
      data-glass-unfold=""
    >
      <GlassPopupAnchor popup={popup} />
      {children}
      <ChevronDown className="h-4 w-4 shrink-0 opacity-50" aria-hidden />
    </Kit.SelectTrigger>
  );
});

export function UnfoldSelectValue({
  placeholder,
}: {
  placeholder?: ReactNode;
}) {
  const { labels } = useParts();
  return (
    <Kit.SelectValue>
      {(state) =>
        state.value == null
          ? placeholder
          : (labels.get(String(state.value)) ?? placeholder)
      }
    </Kit.SelectValue>
  );
}

export function UnfoldSelectContent({
  children,
  className,
  align = "start",
}: {
  children?: ReactNode;
  className?: string;
  align?: "start" | "center" | "end";
}) {
  const { popup, home } = useParts();
  return (
    <Kit.SelectContent
      data-glass-popup=""
      data-glass-skip=""
      data-unfold-list=""
      align={align}
      sideOffset={8}
      container={home ?? undefined}
      className={cn(
        "glass-unfold min-w-[max(8rem,var(--anchor-width))] p-2 outline-none",
        className,
      )}
    >
      <GlassPopupSurface popup={popup} />
      <Kit.SelectList className="max-h-[min(20rem,60dvh)] overflow-y-auto overscroll-contain rounded-xl outline-none">
        {children}
      </Kit.SelectList>
    </Kit.SelectContent>
  );
}

export function UnfoldSelectItem({
  value,
  disabled,
  className,
  children,
}: {
  value: string;
  disabled?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <Kit.SelectItem
      value={value}
      label={typeof children === "string" ? children : undefined}
      disabled={disabled}
      className={cn(
        "relative flex w-full cursor-default select-none items-center rounded-xl py-2.5 pl-8 pr-3 text-sm font-medium outline-none data-[highlighted]:bg-foreground/8 data-[disabled]:pointer-events-none",
        className,
      )}
    >
      <Kit.SelectItemIndicator className="absolute left-2 flex h-4 w-4 items-center justify-center">
        <Check className="h-4 w-4" aria-hidden />
      </Kit.SelectItemIndicator>
      <span>{children}</span>
    </Kit.SelectItem>
  );
}
