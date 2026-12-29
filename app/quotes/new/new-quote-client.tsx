"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { QuoteBuilder, type SavedQuoteView } from "@/components/quotes/quote-builder";

export default function NewQuotePageClient() {
  const searchParams = useSearchParams();
  const duplicateParam = searchParams.get("duplicate");
  const duplicateFromId = duplicateParam ? Number(duplicateParam) : undefined;
  const [saved, setSaved] = useState<{ id: number; View: SavedQuoteView } | null>(null);

  if (saved) return <saved.View id={String(saved.id)} />;

  return (
    <DashboardShell variant="workspace">
      <QuoteBuilder
        duplicateFromId={duplicateFromId}
        onOpenSaved={(id, View) => setSaved({ id, View })}
      />
    </DashboardShell>
  );
}
