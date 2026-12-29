import { Suspense } from "react";
import { redirect } from "next/navigation";
import RegisterPageClient from "./register-client";
import { StatusMark } from "@/components/ui/status-mark";
import { SIGNUP_OPEN } from "@/lib/signup";

export default function RegisterPage() {
  if (!SIGNUP_OPEN) redirect("/login");

  return (
    <Suspense
      fallback={
        <div className="flex min-h-[100dvh] items-center justify-center">
          <StatusMark status="running" size={24} className="text-muted-foreground" />
        </div>
      }
    >
      <RegisterPageClient />
    </Suspense>
  );
}
