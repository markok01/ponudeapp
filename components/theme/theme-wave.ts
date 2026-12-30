import { flushSync } from "react-dom";

export type Theme = "light" | "dark";

/** Providni sloj ispred talasa: koliko prednjači, koliko se njiše i koje je boje. */
type Layer = { lead: number; swing: number; phase: number; dark: string; light: string };

const FRONT: Layer = { lead: 0, swing: 1, phase: 0, dark: "", light: "" };
/** Od najdaljeg i najprovidnijeg do tanke sjajne linije na samoj ivici. */
const LAYERS: Layer[] = [
  { lead: 104, swing: 1.5, phase: 1.1, dark: "rgba(16, 24, 40, 0.16)", light: "rgba(255, 255, 255, 0.12)" },
  { lead: 66, swing: 1.3, phase: 0.7, dark: "rgba(16, 24, 40, 0.24)", light: "rgba(255, 255, 255, 0.18)" },
  { lead: 32, swing: 1.15, phase: 0.3, dark: "rgba(16, 24, 40, 0.36)", light: "rgba(255, 255, 255, 0.3)" },
  { lead: 3, swing: 1, phase: 0, dark: "rgba(160, 188, 240, 0.8)", light: "rgba(150, 178, 230, 0.75)" },
];

const DURATION = 1150;
const POINTS = 240;
const STEPS = 30;

/** Kreće mirno, ubrza i smiri se na kraju. */
const ease = (t: number) => (t < 0.5 ? 2.4 * t * t : 1 - Math.pow(2 - 2 * t, 2.1) / 2.5);

/** Tačke talasaste ivice kruga oko prekidača u trenutku `t` (0 do 1). */
function edge(x: number, y: number, reach: number, t: number, { lead, swing, phase }: Layer) {
  const radius = Math.max(0, reach * ease(t) + lead * Math.min(1, t * 5));
  const height = Math.min(radius * 0.055, 36) * swing;
  return Array.from({ length: POINTS + 1 }, (_, i) => {
    const angle = (i / POINTS) * Math.PI * 2;
    const r =
      radius +
      height * Math.sin(angle * 9 + t * 5 + phase) +
      height * 0.4 * Math.sin(angle * 16 - t * 7 + 1 + phase);
    return `${(x + Math.cos(angle) * r).toFixed(1)}px ${(y + Math.sin(angle) * r).toFixed(1)}px`;
  });
}

/**
 * Menja temu odmah, u istom koraku u kom pregledač slika novu stranu. Oznaka prelaza ide u istom
 * koraku: postavljena ranije, zbog nje bi pregledač celu stranu računao dva puta.
 */
export function paintTheme(theme: Theme, kind: "wave" | "glass", apply: () => void) {
  const root = document.documentElement;
  root.setAttribute("data-theme-wave", kind);
  flushSync(apply);
  // next-themes menja klasu u efektu; slika nove teme mora da je zatekne.
  root.classList.remove("light", "dark");
  root.classList.add(theme);
  root.style.colorScheme = theme;
}

let running = 0;

/**
 * Nova tema se razliva kao talas iz prekidača. Pregledač bez View Transitions
 * i korisnik koji ne želi pokrete dobijaju običnu promenu.
 */
export function waveTheme(from: HTMLElement, theme: Theme, apply: () => void) {
  const root = document.documentElement;
  if (
    typeof document.startViewTransition !== "function" ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    apply();
    return;
  }

  const box = from.getBoundingClientRect();
  const x = box.left + box.width * (theme === "dark" ? 0.72 : 0.28);
  const y = box.top + box.height / 2;
  const reach =
    Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 60;
  const times = Array.from({ length: STEPS + 1 }, (_, i) => i / STEPS);
  const run = ++running;
  const crests: HTMLElement[] = [];

  const transition = document.startViewTransition(() => {
    paintTheme(theme, "wave", apply);

    LAYERS.forEach((layer, index) => {
      const crest = document.createElement("div");
      crest.className = "theme-wave";
      crest.setAttribute("aria-hidden", "true");
      crest.style.setProperty("view-transition-name", `theme-wave-${index}`);
      crest.style.background = layer[theme];
      document.body.append(crest);
      crests.push(crest);
    });
  });

  transition.ready
    .then(() => {
      const startTime = document.timeline.currentTime;
      const spill = (name: string, clipPath: string[]) => {
        const animation = root.animate(
          { clipPath },
          {
            duration: DURATION,
            easing: "linear",
            fill: "both",
            pseudoElement: `::view-transition-new(${name})`,
          },
        );
        // Svi slojevi kreću u istom trenutku, da između njih nema praznine.
        animation.startTime = startTime;
      };
      const front = times.map((t) => edge(x, y, reach, t, FRONT));
      const inner = front.map((points) => [...points].reverse());
      spill("root", front.map((points) => `polygon(${points.join(",")})`));
      LAYERS.forEach((layer, index) =>
        spill(
          `theme-wave-${index}`,
          times.map((t, i) => `polygon(${[...edge(x, y, reach, t, layer), ...inner[i]].join(",")})`),
        ),
      );
    })
    .catch(() => undefined);

  void transition.finished
    .catch(() => undefined)
    .then(() => {
      crests.forEach((crest) => crest.remove());
      if (run === running) root.removeAttribute("data-theme-wave");
    });
}
