"use client";

import { useParams } from "next/navigation";
import { QuoteDetailView } from "@/components/quotes/quote-detail-view";

export default function QuoteDetailPage() {
  const { id } = useParams<{ id: string }>();
  return <QuoteDetailView id={id} />;
}
