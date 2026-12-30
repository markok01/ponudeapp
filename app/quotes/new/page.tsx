import { Suspense } from "react";
import NewQuotePageClient from "./new-quote-client";
import { WorkspaceSkeleton } from "@/components/ui/page-skeletons";

export default function NewQuotePage() {
  return (
    <Suspense
      fallback={
        <WorkspaceSkeleton />
      }
    >
      <NewQuotePageClient />
    </Suspense>
  );
}
