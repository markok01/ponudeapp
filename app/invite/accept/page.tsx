import { Suspense } from "react";
import InviteAcceptClient from "./accept-client";
import { StatusMark } from "@/components/ui/status-mark";

export default function InviteAcceptPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[100dvh] items-center justify-center">
          <StatusMark status="running" size={24} className="text-muted-foreground" />
        </div>
      }
    >
      <InviteAcceptClient />
    </Suspense>
  );
}
