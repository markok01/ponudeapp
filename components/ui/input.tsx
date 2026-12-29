import * as React from "react";
import { cn } from "@/lib/utils";

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => (
    <input
      type={type}
      className={cn(
        "flex h-11 w-full rounded-xl border border-input bg-card px-3.5 py-2 text-base text-foreground transition-[border-color,box-shadow,background-color] duration-150 sm:text-sm",
        "placeholder:text-muted-foreground/65",
        "focus-visible:border-ring focus-visible:outline-none",
        "file:mr-3 file:h-8 file:rounded-lg file:border-0 file:bg-muted file:px-3 file:text-[13px] file:font-medium file:text-foreground",
        type === "file" && "cursor-pointer px-[5px] py-[5px] text-muted-foreground",
        "disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      ref={ref}
      {...props}
    />
  ),
);
Input.displayName = "Input";

export { Input };
