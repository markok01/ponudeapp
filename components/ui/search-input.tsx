import * as React from "react";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";

/** Polje za pretragu: sivo, sa crnom pločicom — isto na svim stranama. */
const SearchInput = React.forwardRef<
  HTMLInputElement,
  Omit<React.ComponentProps<"input">, "type">
>(({ className, placeholder, ...props }, ref) => (
  <label className={cn("ui-search", className)}>
    <input
      ref={ref}
      type="search"
      placeholder={placeholder}
      aria-label={placeholder}
      className="h-full min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground md:text-sm"
      {...props}
    />
    <span aria-hidden className="ui-tile h-8 w-8">
      <Search className="h-4 w-4" strokeWidth={2.2} />
    </span>
  </label>
));
SearchInput.displayName = "SearchInput";

export { SearchInput };
