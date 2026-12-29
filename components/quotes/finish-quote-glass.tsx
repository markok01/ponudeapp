"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowUp } from "lucide-react";
import { drawDom } from "@/components/liquid-glass/dom-snapshot";
import { GlassActionButton } from "@/components/liquid-glass/glass-action-button";
import { warmSweep } from "@/components/liquid-glass/glass-sweep";
import { FINISH_LOOK } from "@/components/quotes/finish-quote-look";
import { useTranslations } from "@/lib/i18n/locale-provider";
import { cn } from "@/lib/utils";

/** Boje talasa, od začelja ka čelu: tamna, jaka, svetla, bleda. */
const WAVE = ["#009646", "#35ba00", "#8ceb5a", "#c4ff78"];

/** Koliko dugme stoji zeleno pre talasa, u ms. */
const GREEN_FOR = 380;

/**
 * Talas crta sliku cele strane, a ikonica se u njoj vidi tek kad je drugi put zatražena.
 * Zato se sve zatraže unapred; inače bi na početku talasa na trenutak nestale.
 */
function readyIcons() {
  const ctx = document.createElement("canvas").getContext("2d");
  if (!ctx) return;
  drawDom(ctx, document.body, {
    origin: { left: 0, top: 0 },
    region: { left: 0, top: 0, right: innerWidth, bottom: innerHeight },
    skip: (element) => element.hasAttribute("data-glass-skip"),
  });
}

/** Dugme se stopi i pozeleni, a talas ispod njega otvori stranu gotove ponude. */
export default function FinishQuoteGlass({
  onFinish,
  onOpen,
  className,
}: {
  /** Čuva ponudu; odbijen promise vraća dugme na početak. */
  onFinish: () => Promise<void>;
  /** Pokazuje sačuvanu ponudu, iza talasa. */
  onOpen: () => void;
  className?: string;
}) {
  const t = useTranslations();
  const ref = useRef<HTMLButtonElement>(null);
  const [saved, setSaved] = useState(false);
  const stop = useRef<(() => void) | null>(null);

  /** Talas se pripremi dok strana miruje, da prvi pritisak ne zastane. */
  const warm = useCallback(() => {
    // Na strani su dva dugmeta (računar i telefon), a vidi se jedno.
    if (!ref.current?.offsetParent) return;
    stop.current?.();
    readyIcons();
    stop.current = warmSweep(ref.current, "center");
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(warm, 600);
    return () => {
      window.clearTimeout(timer);
      stop.current?.();
    };
  }, [warm]);

  return (
    <GlassActionButton
      ref={ref}
      material="tinted"
      className={cn(
        FINISH_LOOK,
        "transition-colors duration-300 [&>[data-glass-drop]]:size-11",
        saved && "bg-[#30d158] text-neutral-950 dark:bg-[#30d158] dark:text-neutral-950",
        className,
      )}
      icon={<ArrowUp strokeWidth={2} />}
      pendingLabel={t(saved ? "buttons.finished" : "buttons.finishing")}
      successLabel={t("buttons.finished")}
      onPointerEnter={warm}
      onFocus={warm}
      onAction={async () => {
        stop.current?.();
        await onFinish();
        setSaved(true);
        await new Promise((done) => setTimeout(done, GREEN_FOR));
      }}
      sweep={{ from: "center", colors: WAVE, change: onOpen }}
    >
      {t("buttons.finishQuote")}
    </GlassActionButton>
  );
}
