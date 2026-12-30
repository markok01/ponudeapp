"use client";

import dynamic from "next/dynamic";
import { useEffect } from "react";
import { glassCover, useGlass } from "@/lib/glass";
import "./glass-effect.css";

const GlassHosts = dynamic(() => import("./glass-hosts"), { ssr: false });

/** Stakleni efekat za celu aplikaciju. Dok je ugašen, ništa se ne učitava i ne crta. */
// Biblioteka staklenih spiskova ova dva svojstva prijavi tek kad strana miruje, a pregledač
// tada iznova računa celu stranu: sa 1600 proizvoda to je vidljiv zastoj. Prijavljena odmah,
// dok je strana još prazna, ne koštaju ništa.
if (typeof window !== "undefined" && "registerProperty" in CSS) {
  for (const name of ["--available-height", "--available-width"]) {
    try {
      CSS.registerProperty({ name, syntax: "*", inherits: false });
    } catch {
      // Već je prijavljeno.
    }
  }
}

export function GlassEffect() {
  const { on, clarity } = useGlass();

  useEffect(() => {
    const root = document.documentElement;
    if (!on) return;
    root.dataset.uiGlassOn = "";
    return () => {
      delete root.dataset.uiGlassOn;
    };
  }, [on]);

  useEffect(() => {
    const { style } = document.documentElement;
    style.setProperty("--glass-cover", `${glassCover(clarity, false) * 100}%`);
    style.setProperty(
      "--glass-cover-dark",
      `${glassCover(clarity, true) * 100}%`,
    );
  }, [clarity]);

  return on ? <GlassHosts clarity={clarity} /> : null;
}
