import { Suspense } from "react";
import VerifyEmailClient from "./verify-email-client";
import { StatusMark } from "@/components/ui/status-mark";

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[100dvh] items-center justify-center">
          <StatusMark status="running" size={24} className="text-muted-foreground" />
        </div>
      }
    >
      <VerifyEmailClient />
    </Suspense>
  );
}
