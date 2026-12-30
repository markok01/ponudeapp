"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { formIsReady } from "@/lib/form-ready";
import { cn } from "@/lib/utils";

type Phase = "idle" | "working" | "done";

export interface DownloadButtonProps {
  label?: string;
  workingLabel?: string;
  doneLabel?: string;
  /** Veličina fajla uz „Preuzeto“. Ako posao vrati tekst, prikazuje se on. */
  size?: string;
  /** Koliko traje punjenje, u sekundama. */
  duration?: number;
  /** Kreće na pritisak. Promise zadržava punjenje pri kraju, odbijen vraća na početak. */
  onDownload?: () => unknown;
  /** Pravi napredak od 0 do 1, kad ga posao javlja. Tada punjenje prati njega. */
  progress?: number;
  /** Preuzimanje je prikazano do kraja. */
  onDone?: () => void;
  /** Vrati se u početno stanje posle ovoliko ms; null ostaje zeleno do pritiska. */
  resetAfter?: number | null;
  type?: "button" | "submit";
  /** "soft" je svetlo sivo, kad pored stoji važnije crno dugme. */
  tone?: "solid" | "soft";
  disabled?: boolean;
  title?: string;
  className?: string;
}

const EASE = [0.22, 1, 0.36, 1] as const;
const PAGE = "M6.5 2.75h7.25L19 8v11.5a1.75 1.75 0 0 1-1.75 1.75H6.75A1.75 1.75 0 0 1 5 19.5V4.25a1.5 1.5 0 0 1 1.5-1.5Z";
/** Talas od dve iste polovine: pomeranje za jednu polovinu ne pravi skok. */
const WAVE = "M-24 0q3-1.6 6 0t6 0 6 0 6 0 6 0 6 0 6 0 6 0 6 0 6 0V26H-24Z";
/** Neravnomerno, kao pravo preuzimanje: [dokle, deo ukupnog vremena]. */
const BURSTS = [
  [0.24, 0.16],
  [0.31, 0.13],
  [0.62, 0.22],
  [0.69, 0.14],
  [0.93, 0.23],
] as const;

export function DownloadButton({
  label = "Download",
  workingLabel = "Downloading",
  doneLabel = "Downloaded",
  size,
  duration = 2.6,
  onDownload,
  progress: tracked,
  onDone,
  resetAfter = 5000,
  type = "button",
  tone = "solid",
  disabled = false,
  title,
  className,
}: DownloadButtonProps) {
  const reduce = useReducedMotion();
  const clip = `page-${useId().replace(/[^\w-]/g, "")}`;
  const [phase, setPhase] = useState<Phase>("idle");
  const [result, setResult] = useState<string>();
  const rootRef = useRef<HTMLButtonElement>(null);
  const percentRef = useRef<HTMLSpanElement>(null);
  const timeline = useRef<gsap.core.Timeline | null>(null);
  const loops = useRef<gsap.core.Tween[]>([]);
  const run = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  const progress = useRef({ value: 0 });

  function stop() {
    timeline.current?.kill();
    loops.current.forEach((tween) => tween.kill());
    loops.current = [];
    window.clearTimeout(timer.current);
  }

  useEffect(
    () => () => {
      run.current += 1;
      timeline.current?.kill();
      loops.current.forEach((tween) => tween.kill());
      window.clearTimeout(timer.current);
    },
    [],
  );

  const part = useCallback(
    (name: string) => rootRef.current?.querySelector(`[data-part="${name}"]`) ?? null,
    [],
  );

  const paint = useCallback((value: number) => {
    gsap.set(part("liquid"), { y: 22 - value * 21 });
    gsap.set(part("sweep"), { xPercent: (value - 1) * 100 });
    if (percentRef.current) percentRef.current.textContent = `${Math.round(value * 100)}%`;
  }, [part]);

  useEffect(() => {
    if (tracked === undefined || phase !== "working") return;
    const tween = gsap.to(progress.current, {
      value: Math.max(progress.current.value, Math.min(1, tracked) * 0.93),
      duration: 0.6,
      ease: "power2.out",
      onUpdate: () => paint(progress.current.value),
    });
    return () => {
      tween.kill();
    };
  }, [tracked, phase, paint]);

  function reset() {
    run.current += 1;
    stop();
    setPhase("idle");
    const speed = reduce ? 0 : 0.3;
    gsap.to(part("sweep"), { opacity: 0, duration: speed });
    gsap.to(part("liquid"), { y: 22, duration: speed });
    gsap.to(part("check"), { strokeDashoffset: 1, opacity: 0, duration: speed });
    gsap.to(part("corner"), { scale: 1, duration: speed });
    gsap.to(part("arrow"), { y: 0, scale: 1, opacity: 1, duration: speed });
  }

  function start() {
    const token = ++run.current;
    const alive = () => run.current === token;
    stop();
    setResult(undefined);
    setPhase("working");
    paint(0);
    gsap.set(part("sweep"), { opacity: 1 });

    if (!reduce) {
      loops.current = [
        gsap.to(part("arrow"), { y: -1.6, duration: 0.75, ease: "sine.inOut", yoyo: true, repeat: -1 }),
        gsap.to(part("surface"), { x: 24, duration: 2.2, ease: "none", repeat: -1 }),
        gsap.to(part("edge"), { yPercent: -50, duration: 2.4, ease: "none", repeat: -1 }),
      ];
    }

    progress.current.value = 0;
    const update = () => paint(progress.current.value);
    const filling = gsap.timeline();
    for (const [value, share] of tracked === undefined ? BURSTS : []) {
      filling.to(progress.current, {
        value,
        duration: duration * share,
        ease: "power2.inOut",
        onUpdate: update,
      });
    }
    timeline.current = filling;

    const work = Promise.resolve().then(() => onDownload?.());
    void Promise.all([work, tracked === undefined ? filling.then() : null]).then(
      ([value]) => {
        if (!alive()) return;
        if (typeof value === "string") setResult(value);
        timeline.current?.kill();
        gsap.killTweensOf(progress.current);
        timeline.current = gsap
          .timeline({ onComplete: () => onDone?.() })
          .to(progress.current, {
            value: 1,
            duration: duration * 0.12,
            ease: "power1.out",
            onUpdate: update,
          })
          .add(() => {
            loops.current.forEach((tween) => tween.kill());
            loops.current = [];
          })
          .to(part("arrow"), {
            y: 2,
            scale: 0,
            opacity: 0,
            transformOrigin: "50% 100%",
            duration: reduce ? 0 : 0.24,
            ease: "power2.in",
          })
          .add(() => setPhase("done"))
          .fromTo(
            part("corner"),
            { scale: 0, transformOrigin: "0% 100%" },
            { scale: 1, duration: reduce ? 0 : 0.3, ease: "back.out(2)" },
          )
          .to(part("sweep"), { opacity: 0, duration: 0.2 }, "<")
          .to(
            part("check"),
            { strokeDashoffset: 0, opacity: 1, duration: reduce ? 0 : 0.32, ease: "power2.out" },
            "<0.05",
          );
        if (resetAfter !== null) {
          timer.current = window.setTimeout(() => alive() && reset(), resetAfter);
        }
      },
      () => {
        if (alive()) reset();
      },
    );
  }

  // Natpisi su različite dužine u istom prostoru, pa se ikona i natpis drže na sredini.
  const roomRef = useRef<HTMLSpanElement>(null);
  const [shift, setShift] = useState(0);
  useLayoutEffect(() => {
    const room = roomRef.current;
    if (!room) return;
    const center = () => {
      const own = room.querySelector<HTMLElement>(`[data-room="${phase}"]`);
      if (own) setShift((room.offsetWidth - own.offsetWidth) / 2);
    };
    const observer = new ResizeObserver(center);
    observer.observe(room);
    room.querySelectorAll("[data-room]").forEach((item) => observer.observe(item));
    return () => observer.disconnect();
  }, [phase]);

  const text = phase === "idle" ? label : phase === "working" ? workingLabel : doneLabel;
  const detail = result ?? size;

  return (
    <button
      ref={rootRef}
      type={type}
      data-phase={phase}
      data-ui-glass-btn=""
      disabled={disabled}
      aria-label={text || label}
      title={title}
      aria-disabled={phase === "working" || undefined}
      onClick={(event) => {
        if (phase === "working") event.preventDefault();
        else if (phase === "done") {
          event.preventDefault();
          reset();
        } else if (formIsReady(event)) start();
      }}
      className={cn(
        "group relative inline-flex shrink-0 select-none items-center justify-center gap-2 overflow-hidden whitespace-nowrap rounded-xl font-medium tracking-tight outline-none transition-[background-color,opacity] duration-300 focus-visible:ring-2 focus-visible:ring-zinc-500 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
        tone === "solid" && "shadow-[0_0_0_1px_rgba(255,255,255,0.18)]",
        phase === "done"
          ? "bg-[#12805c] text-white"
          : tone === "soft"
            ? "bg-foreground/6 text-foreground hover:bg-foreground/10"
            : "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900",
        phase === "working" && "cursor-progress",
        "h-11 px-4 text-sm",
        className,
      )}
    >
      <span
        data-part="sweep"
        aria-hidden
        className="absolute inset-y-0 left-0 w-full opacity-0"
      >
        <span className="absolute inset-0 bg-current opacity-[0.17]" />
        <svg
          viewBox="0 0 8 80"
          preserveAspectRatio="none"
          data-part="edge"
          className="absolute left-full top-0 h-[200%] w-2 -translate-x-px opacity-[0.17]"
        >
          <path
            fill="currentColor"
            d="M0 0H3Q7 10 3 20T3 40Q7 50 3 60T3 80H0Z"
          />
        </svg>
      </span>

      <span
        className="relative flex items-center gap-2 transition-transform duration-300 ease-out motion-reduce:transition-none"
        style={{ transform: `translateX(${shift}px)` }}
      >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
        className="h-5 w-5 shrink-0"
      >
        <clipPath id={clip}>
          <path d={PAGE} />
        </clipPath>
        <g clipPath={`url(#${clip})`}>
          <g data-part="liquid" style={{ transform: "translateY(22px)" }}>
            <path data-part="surface" d={WAVE} fill="currentColor" fillOpacity="0.38" stroke="none" />
          </g>
        </g>
        <path d={PAGE} />
        <path data-part="corner" d="M13.75 2.75V8H19" />
        <g className="transition-transform duration-200 ease-out group-hover:translate-y-[1.2px] motion-reduce:transition-none">
          <path data-part="arrow" d="M12 10.5v6.5M9.25 14.4 12 17.1l2.75-2.7" />
        </g>
        <path
          data-part="check"
          d="M8.9 14.4 11.2 16.7 15.3 12"
          pathLength={1}
          strokeDasharray="1 1"
          strokeDashoffset="1"
          opacity="0"
        />
      </svg>

      <span ref={roomRef} data-part="text" className="grid overflow-hidden text-left">
        <AnimatePresence initial={false}>
          <motion.span
            key={phase}
            className="flex w-max items-center gap-2 [grid-area:1/1]"
            initial={reduce ? { opacity: 0 } : { y: "100%", opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={reduce ? { opacity: 0 } : { y: "-100%", opacity: 0 }}
            transition={{ duration: reduce ? 0 : 0.32, ease: EASE }}
          >
            {text}
            {phase === "working" ? (
              <span ref={percentRef} aria-hidden className="tabular-nums opacity-75">
                0%
              </span>
            ) : phase === "done" && detail ? (
              <span className="opacity-75">{detail}</span>
            ) : null}
          </motion.span>
        </AnimatePresence>
        {/* Isti prostor za sva tri natpisa, da dugme ne menja širinu. */}
        <span data-room="idle" aria-hidden className="invisible h-0 w-max [grid-area:1/1]">
          {label}
        </span>
        <span data-room="working" aria-hidden className="invisible flex h-0 w-max gap-2 tabular-nums [grid-area:1/1]">
          {workingLabel} <span>100%</span>
        </span>
        <span data-room="done" aria-hidden className="invisible flex h-0 w-max gap-2 [grid-area:1/1]">
          {doneLabel} <span>{detail}</span>
        </span>
      </span>
      </span>
      <span role="status" className="sr-only">
        {phase === "working" ? workingLabel : phase === "done" ? `${doneLabel} ${detail ?? ""}` : null}
      </span>
    </button>
  );
}
