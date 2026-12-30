"use client";

import { EtherWaves } from "@/components/ui/ether-waves";
import { AuthLanguageSwitcher } from "@/components/auth/auth-language-switcher";

export function AuthPageChrome({ children }: { children: React.ReactNode }) {
  return (
    <div className="dashboard-bg relative isolate flex min-h-[100dvh] flex-col">
      <EtherWaves className="inset-x-0 top-0 h-52 sm:h-full" />
      <div className="flex justify-end p-3">
        <AuthLanguageSwitcher />
      </div>
      {children}
    </div>
  );
}
