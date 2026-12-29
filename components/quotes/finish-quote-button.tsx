"use client";

import dynamic from "next/dynamic";
import { FINISH_LOOK } from "@/components/quotes/finish-quote-look";

/** Završava novu ponudu. Staklo i talas su veliki, pa se učitavaju samo na toj strani. */
export const FinishQuoteButton = dynamic(() => import("@/components/quotes/finish-quote-glass"), {
  ssr: false,
  loading: () => <div aria-hidden className={FINISH_LOOK} />,
});
