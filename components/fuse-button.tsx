"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
  type AnimationPlaybackControls,
} from "motion/react";
import { Archive } from "lucide-react";
import { formIsReady } from "@/lib/form-ready";
import { cn } from "@/lib/utils";

type Phase = "idle" | "burning" | "done";

export interface FuseButtonProps {
  children?: React.ReactNode;
  /** Ikona ispred natpisa; null je sklanja. */
  icon?: React.ReactNode;
  doneLabel?: React.ReactNode;
  undoLabel?: React.ReactNode;
  radius?: number;
  textColor?: string;
  background?: string;
  fuseColor?: string;
  fuseThickness?: number;
  /** Koliko dugo može da se poništi, u ms. */
  duration?: number;
  crossfade?: number;
  resetAfter?: number;
  /**
   * "press" izvršava odmah, a Poništi vraća staro stanje kroz `onUndo`.
   * "fuse" izvršava tek kad fitilj dogori (ili ako se strana napusti ranije),
   * za izmene koje se posle ne mogu tačno vratiti.
   */
  commitOn?: "press" | "fuse";
  /** Odbijen promise vraća dugme na početak. */
  onCommit?: () => unknown;
  /** Pritisnuto je Poništi (ili Escape) dok je fitilj goreo. */
  onUndo?: () => unknown;
  /** Fitilj je dogoreo i potvrda je prikazana. */
  onSettled?: () => void;
  type?: "button" | "submit";
  disabled?: boolean;
  className?: string;
}

const EASE = [0.22, 1, 0.36, 1] as const;
const EMBERS = 12;

/** Zaobljen okvir koji počinje na sredini gornje ivice, da fitilj gori ukrug. */
function outline(w: number, h: number, radius: number, inset: number) {
  const r = Math.max(0, Math.min(radius, h / 2, w / 2) - inset);
  const [l, t, rt, b] = [inset, inset, w - inset, h - inset];
  return `M${w / 2} ${t}H${rt - r}A${r} ${r} 0 0 1 ${rt} ${t + r}V${b - r}A${r} ${r} 0 0 1 ${rt - r} ${b}H${l + r}A${r} ${r} 0 0 1 ${l} ${b - r}V${t + r}A${r} ${r} 0 0 1 ${l + r} ${t}Z`;
}

/** Akcija koja odmah važi, a poništava se dok ne dogori fitilj oko dugmeta. */
export function FuseButton({
  children = "Archive",
  icon = <Archive className="h-4 w-4" />,
  doneLabel = "Archived",
  undoLabel = "Undo",
  radius = 20,
  textColor = "#18181b",
  background = "#ffffff",
  fuseColor = "#f5a524",
  fuseThickness = 2.5,
  duration = 4000,
  crossfade = 320,
  resetAfter = 1600,
  commitOn = "press",
  onCommit,
  onUndo,
  onSettled,
  type = "button",
  disabled = false,
  className,
}: FuseButtonProps) {
  const reduce = useReducedMotion();
  const [phase, setPhase] = useState<Phase>("idle");
  const [box, setBox] = useState({ w: 0, h: 0 });
  const shellRef = useRef<HTMLDivElement>(null);
  const undoRef = useRef<HTMLButtonElement>(null);
  const actionRef = useRef<HTMLButtonElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const embersRef = useRef<HTMLSpanElement>(null);
  const burn = useRef<AnimationPlaybackControls | null>(null);
  const work = useRef<Promise<unknown>>(Promise.resolve());
  const run = useRef(0);
  /** Još neizvršena akcija kad je `commitOn` "fuse". */
  const waiting = useRef(false);
  // Najnovije radnje, jer se izvršavaju i sekundama posle pritiska.
  const commitRef = useRef(onCommit);
  const settledRef = useRef(onSettled);
  useEffect(() => {
    commitRef.current = onCommit;
    settledRef.current = onSettled;
  });
  const lastEmber = useRef({ at: 0, index: 0 });
  const timer = useRef<number | undefined>(undefined);

  /** 1 je ceo fitilj, 0 je dogoreo. */
  const fuse = useMotionValue(0);
  const dash = useTransform(fuse, (v) => `${v} 2`);
  const fuseOpacity = useTransform(fuse, (v) => (v > 0.002 ? 1 : 0));

  useLayoutEffect(() => {
    const shell = shellRef.current;
    if (!shell) return;
    const observer = new ResizeObserver(() =>
      setBox({ w: shell.offsetWidth, h: shell.offsetHeight }),
    );
    observer.observe(shell);
    return () => observer.disconnect();
  }, []);

  useEffect(
    () => () => {
      run.current += 1;
      burn.current?.stop();
      window.clearTimeout(timer.current);
      if (waiting.current) {
        waiting.current = false;
        void Promise.resolve(commitRef.current?.()).catch(() => undefined);
      }
    },
    [],
  );

  useMotionValueEvent(fuse, "change", (value) => {
    if (reduce || phase !== "burning" || value <= 0.01) return;
    const now = performance.now();
    const path = pathRef.current;
    const pool = embersRef.current;
    if (!path || !pool || now - lastEmber.current.at < 70) return;
    const ember = pool.children[lastEmber.current.index % EMBERS] as HTMLElement;
    lastEmber.current = { at: now, index: lastEmber.current.index + 1 };
    const { x, y } = path.getPointAtLength(path.getTotalLength() * value);
    const driftX = (Math.random() - 0.5) * 22;
    const driftY = -8 - Math.random() * 16;
    ember.animate(
      [
        { transform: `translate(${x}px, ${y}px) scale(1)`, opacity: 1 },
        { transform: `translate(${x + driftX}px, ${y + driftY}px) scale(0.2)`, opacity: 0 },
      ],
      { duration: 520 + Math.random() * 360, easing: "cubic-bezier(0.2,0.7,0.4,1)" },
    );
  });

  const rewind = useCallback(() => {
    run.current += 1;
    burn.current?.stop();
    setPhase("idle");
    animate(fuse, 0, { duration: reduce ? 0 : 0.35, ease: EASE });
  }, [fuse, reduce]);

  const undo = useCallback(() => {
    if (phase !== "burning") return;
    const committed = work.current;
    const untouched = waiting.current;
    waiting.current = false;
    rewind();
    window.setTimeout(() => actionRef.current?.focus({ preventScroll: true }), 0);
    if (untouched) return;
    // Prvo se sačeka da akcija prođe, pa se tek onda vraća staro stanje.
    void committed.then(
      () => onUndo?.(),
      () => undefined,
    );
  }, [phase, rewind, onUndo]);

  // Escape poništava pre nego što ga uhvati prozor u kom je dugme.
  useEffect(() => {
    if (phase !== "burning") return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !shellRef.current?.contains(document.activeElement)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      undo();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [phase, undo]);

  async function press(event: React.MouseEvent<HTMLButtonElement>) {
    if (phase !== "idle" || disabled) {
      event.preventDefault();
      return;
    }
    if (!formIsReady(event)) return;
    const token = ++run.current;
    const alive = () => run.current === token;
    setPhase("burning");
    window.setTimeout(() => undoRef.current?.focus({ preventScroll: true }), 0);
    fuse.set(1);
    burn.current = animate(fuse, 0, { duration: duration / 1000, ease: "linear" });
    const commit = () => {
      waiting.current = false;
      work.current = Promise.resolve().then(() => commitRef.current?.());
      return work.current;
    };
    try {
      if (commitOn === "fuse") {
        waiting.current = true;
        await burn.current;
        if (!alive()) return;
        await commit();
      } else {
        await Promise.all([commit(), burn.current]);
      }
    } catch {
      if (alive()) rewind();
      return;
    }
    if (!alive()) return;
    setPhase("done");
    timer.current = window.setTimeout(() => {
      if (!alive()) return;
      setPhase("idle");
      settledRef.current?.();
    }, resetAfter);
  }

  const swap = { duration: reduce ? 0 : crossfade / 1000, ease: EASE };
  const layer = (own: Phase) => ({
    initial: false as const,
    animate: {
      opacity: phase === own ? 1 : 0,
      y: phase === own || reduce ? 0 : own === "idle" ? -8 : 8,
    },
    transition: swap,
  });
  const face =
    "flex h-full w-full items-center justify-center gap-2 whitespace-nowrap px-[var(--fuse-px)] font-medium [grid-area:1/1] rounded-[inherit]";

  return (
    <div
      ref={shellRef}
      data-phase={phase}
      data-ui-glass-btn=""
      className={cn(
        "relative inline-grid shrink-0 select-none tracking-tight shadow-[0_0_0_1px_rgba(24,24,27,0.12),0_1px_2px_rgba(24,24,27,0.08)] transition-opacity",
        "h-11 text-sm [--fuse-px:1rem]",
        disabled && phase === "idle" && "opacity-50",
        className,
      )}
      style={{ borderRadius: radius, background, color: textColor }}
    >
      <motion.button
        ref={actionRef}
        type={type}
        disabled={disabled && phase === "idle"}
        inert={phase !== "idle"}
        onClick={(event) => void press(event)}
        className={cn(
          face,
          "outline-none transition-colors hover:bg-black/[0.04] focus-visible:ring-2 focus-visible:ring-zinc-400 focus-visible:ring-offset-2 disabled:pointer-events-none",
        )}
        {...layer("idle")}
      >
        {icon}
        {children}
      </motion.button>
      <motion.button
        ref={undoRef}
        type="button"
        inert={phase !== "burning"}
        onClick={undo}
        className={cn(face, "outline-none hover:bg-black/[0.04]")}
        {...layer("burning")}
      >
        {undoLabel}
      </motion.button>
      <motion.span
        aria-hidden
        className={cn(face, "pointer-events-none")}
        {...layer("done")}
      >
        <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none">
          <motion.path
            d="M3 8.5 L6.5 12 L13 4.5"
            stroke="#12805c"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={false}
            animate={{ pathLength: phase === "done" ? 1 : 0 }}
            transition={{ duration: reduce ? 0 : 0.35, delay: phase === "done" ? 0.1 : 0 }}
          />
        </svg>
        {doneLabel}
      </motion.span>

      {box.w ? (
        <svg
          aria-hidden
          className="pointer-events-none absolute inset-0 overflow-visible"
          width={box.w}
          height={box.h}
        >
          <motion.path
            ref={pathRef}
            d={outline(box.w, box.h, radius, 0)}
            pathLength={1}
            fill="none"
            stroke={fuseColor}
            strokeWidth={fuseThickness}
            strokeLinecap="round"
            style={{ strokeDasharray: dash, opacity: fuseOpacity }}
          />
        </svg>
      ) : null}
      <span ref={embersRef} aria-hidden className="pointer-events-none absolute left-0 top-0">
        {Array.from({ length: EMBERS }, (_, i) => (
          <span
            key={i}
            className="absolute -left-[2px] -top-[2px] h-1 w-1 rounded-full opacity-0"
            style={{ background: i % 3 ? fuseColor : "#ffd27a" }}
          />
        ))}
      </span>
      <span role="status" className="sr-only">
        {phase === "done" ? doneLabel : null}
      </span>
    </div>
  );
}
