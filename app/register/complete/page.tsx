import { Suspense } from "react";
import { redirect } from "next/navigation";
import GoogleCompleteClient from "./complete-client";
import { StatusMark } from "@/components/ui/status-mark";
import { SIGNUP_OPEN } from "@/lib/signup";

export default function GoogleCompletePage() {
  if (!SIGNUP_OPEN) redirect("/login");

  return (
    <Suspense
      fallback={
        <div className="flex min-h-[100dvh] items-center justify-center">
          <StatusMark status="running" size={24} className="text-muted-foreground" />
        </div>
      }
    >
      <GoogleCompleteClient />
    </Suspense>
  );
}
