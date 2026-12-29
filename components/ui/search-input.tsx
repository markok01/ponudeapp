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
    <div className={cn("search-field relative min-w-0", wrapperClassName)}>
      <span
        aria-hidden
        className={cn(
          "search-field__icon pointer-events-none absolute inset-y-0 left-0 flex items-center justify-center",
          compact ? "w-10" : "w-11",
        )}
      >
        <Search className="h-4.5 w-4.5" strokeWidth={2.5} />
      </span>
      <Input
        ref={ref}
        type="search"
        placeholder={placeholder}
        aria-label={placeholder}
        className={cn(
          "search-field__input font-medium",
          compact ? "h-10 pl-13" : "h-11 pl-14",
          className,
        )}
        {...props}
      />
    </div>
  ),
);
SearchInput.displayName = "SearchInput";

export { SearchInput };
