import { Suspense } from "react";
import NewQuotePageClient from "./new-quote-client";
import { StatusMark } from "@/components/ui/status-mark";

export default function NewQuotePage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center py-24 text-muted-foreground">
          <StatusMark status="running" size={20} />
        </div>
      }
    >
      <NewQuotePageClient />
    </Suspense>
  );
}
