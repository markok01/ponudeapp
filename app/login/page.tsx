import { Suspense } from "react";
import LoginPageClient from "./login-client";
import { StatusMark } from "@/components/ui/status-mark";

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[100dvh] items-center justify-center">
          <StatusMark status="running" size={24} className="text-muted-foreground" />
        </div>
      }
    >
      <LoginPageClient />
    </Suspense>
  );
}
