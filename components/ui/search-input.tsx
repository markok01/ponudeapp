import * as React from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface SearchInputProps extends Omit<React.ComponentProps<typeof Input>, "type"> {
  /** Niže polje za uske panele (nova ponuda). */
  compact?: boolean;
  /** Klase za omotač (širina, raspored). */
  wrapperClassName?: string;
}

/** Istaknuto polje za pretragu — isto na cenovniku, novoj ponudi i kupcima. */
const SearchInput = React.forwardRef<HTMLInputElement, SearchInputProps>(
  ({ className, wrapperClassName, compact = false, placeholder, ...props }, ref) => (
    <div className={cn("relative min-w-0", wrapperClassName)}>
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute left-1.5 top-1/2 flex -translate-y-1/2 items-center justify-center rounded-[var(--radius-sm)] bg-primary text-primary-foreground",
          compact ? "h-7 w-7" : "h-8 w-8",
        )}
      >
        <Search className="h-4 w-4" strokeWidth={2.25} />
      </span>
      <Input
        ref={ref}
        type="search"
        placeholder={placeholder}
        aria-label={placeholder}
        className={cn(
          // "!" jer globalno `* { border-color }` inače pregazi boju okvira
          "border-primary/45! bg-accent font-medium shadow-[var(--shadow-soft)]",
          "placeholder:font-normal placeholder:text-muted-foreground",
          "hover:border-primary/70! focus-visible:border-primary! focus-visible:bg-card",
          compact ? "h-10 pl-11" : "h-11 pl-12",
          className,
        )}
        {...props}
      />
    </div>
  ),
);
SearchInput.displayName = "SearchInput";

export { SearchInput };
