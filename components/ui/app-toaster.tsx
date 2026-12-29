"use client";

import { Toaster } from "sonner";
import { useMaxMdViewport } from "@/hooks/use-max-md-viewport";
import "@/components/ui/app-toaster.css";

function Mark({ d }: { d: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={d} pathLength={1} />
    </svg>
  );
}

const ICONS = {
  success: <Mark d="M5 12.5 10 17.5 19.5 7" />,
  error: <Mark d="M7 7 17 17M17 7 7 17" />,
  warning: <Mark d="M12 6v7.5M12 18v.01" />,
  info: <Mark d="M12 11v7M12 6.5v.01" />,
};

const PHONE_TOP = "max(12px, env(safe-area-inset-top))";

export function AppToaster() {
  const maxMd = useMaxMdViewport();

  return (
    <Toaster
      position={maxMd ? "top-center" : "top-right"}
      offset={maxMd ? { top: PHONE_TOP } : 16}
      mobileOffset={{ top: PHONE_TOP, left: 12, right: 12 }}
      // Na telefonu se obaveštenje skloni prevlačenjem.
      closeButton={!maxMd}
      visibleToasts={maxMd ? 2 : 3}
      duration={3500}
      gap={8}
      expand
      icons={ICONS}
      toastOptions={{ unstyled: true, classNames: { toast: "app-toast" } }}
    />
  );
}
