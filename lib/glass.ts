import { useSyncExternalStore } from "react";

/** Stakleni efekat je izbor na ovom uređaju; dok se ne upali, sve izgleda kao i bez njega. */
export type GlassSetting = {
  on: boolean;
  /** 0 = skoro puna površina, 100 = najprovidnije. */
  clarity: number;
};

const KEY = "ponudeapp-glass";
const EVENT = "ponudeapp-glass-change";
const OFF: GlassSetting = { on: false, clarity: 50 };

let raw: string | null = null;
let current = OFF;

function read(): GlassSetting {
  let next: string | null = null;
  try {
    next = localStorage.getItem(KEY);
  } catch {
    /* privatni režim: važi samo do osvežavanja */
    return current;
  }
  if (next === raw) return current;
  raw = next;
  try {
    const saved = JSON.parse(next ?? "null") as Partial<GlassSetting> | null;
    const clarity = Number(saved?.clarity ?? OFF.clarity);
    current = {
      on: saved?.on === true,
      clarity: Number.isFinite(clarity) ? Math.min(100, Math.max(0, clarity)) : OFF.clarity,
    };
  } catch {
    current = OFF;
  }
  return current;
}

export function setGlass(change: Partial<GlassSetting>) {
  const next = { ...read(), ...change };
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    current = next;
  }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function useGlass(): GlassSetting {
  return useSyncExternalStore(subscribe, read, () => OFF);
}

/** Koliko boja površine pokriva ono iza nje. Ispod ovoga se tekst na staklu više ne čita sigurno. */
export function glassCover(clarity: number, dark: boolean): number {
  const least = dark ? 0.6 : 0.5;
  return 0.95 - (0.95 - least) * (clarity / 100);
}
