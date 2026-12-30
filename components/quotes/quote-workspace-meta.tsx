"use client";

import { MenuButton } from "@/components/layout/menu-button";
import { CustomerTitleField } from "@/components/quotes/customer-title-field";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import type { Customer } from "@/types";

type QuoteWorkspaceMetaProps = {
  /** „Ponuda za“ ili broj ponude koja se menja. */
  prefix: React.ReactNode;
  customerName: string;
  setCustomerName: (v: string) => void;
  customerId: number | null;
  setCustomerId: (v: number | null) => void;
  customers: Customer[];
};

export function QuoteWorkspaceMeta({
  prefix,
  customerName,
  setCustomerName,
  customerId,
  setCustomerId,
  customers,
}: QuoteWorkspaceMetaProps) {
  return (
    <div className="relative z-30 shrink-0">
      <div className="flex items-center gap-2.5 lg:h-13 lg:pl-2">
        <MenuButton className="lg:hidden" />
        <div className="flex min-w-0 flex-1 flex-col lg:flex-row lg:items-center lg:gap-2.5 lg:text-[30px] lg:leading-10 lg:tracking-[-0.03em]">
          <span className="shrink-0 text-[12px] font-medium leading-4 text-muted-foreground lg:text-[length:inherit] lg:leading-[inherit]">
            {prefix}
          </span>
          <div className="min-w-0 text-[20px] font-semibold leading-7 tracking-[-0.02em] lg:text-[length:inherit] lg:leading-[inherit] lg:tracking-[inherit]">
            <CustomerTitleField
              customers={customers}
              customerId={customerId}
              name={customerName}
              onChange={(nextName, nextId) => {
                setCustomerName(nextName);
                setCustomerId(nextId);
              }}
            />
          </div>
        </div>
        <ThemeToggle />
      </div>
    </div>
  );
}
