"use client";

import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import "./start-button.css";

interface StartButtonProps {
  children: string;
  /** Ima od čega da se krene: strelica se jednom pomeri. */
  ready?: boolean;
  /** Krenulo je: pločica ostaje raširena dok se ne otvori sledeća strana. */
  going?: boolean;
  className?: string;
}

/** Pločica sa strelicom se raširi preko celog dugmeta, a natpis pod njom promeni boju. */
export function StartButton({ children, ready, going, className }: StartButtonProps) {
  return (
    <button
      type="submit"
      data-ready={ready || undefined}
      data-going={going || undefined}
      className={cn("start-button", className)}
    >
      <span className="start-button__text">{children}</span>
      <span aria-hidden className="start-button__tile">
        <span className="start-button__text">{children}</span>
        <span className="start-button__arrows">
          <ArrowRight strokeWidth={2.2} />
          <ArrowRight strokeWidth={2.2} />
        </span>
      </span>
    </button>
  );
}
