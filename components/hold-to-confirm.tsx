"use client";

import { useEffect, useRef, useState } from "react";
import {
  animate,
  motion,
  motionValue,
  useReducedMotion,
  useTransform,
  type AnimationPlaybackControls,
  type MotionValue,
} from "motion/react";
import { Trash2 } from "lucide-react";
import { StatusMark } from "@/components/ui/status-mark";
import { cn } from "@/lib/utils";

type Phase = "idle" | "holding" | "working" | "done";

export interface HoldToConfirmProps {
  children?: React.ReactNode;
  icon?: React.ReactNode;
  confirmedLabel?: string;
  /** Koliko se drži, u ms. */
  duration?: number;
  resetAfter?: number;
  /** Pušteno pre vremena, a prst nije otišao sa dugmeta. */
  onShortPress?: () => void;
  /** Poziva se jednom, kad se dugme napuni. Odbijen promise ga vraća nazad. */
  onConfirm?: () => unknown;
  /** Potvrda je prikazana do kraja. */
  onSettled?: () => void;
  fillClassName?: string;
  /** Samo ikona, za brisanje u redu tabele. Tada je obavezan `label`. */
  iconOnly?: boolean;
  label?: string;
  disabled?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

const EASE = [0.22, 1, 0.36, 1] as const;

/** Radnja koja ne može slučajno: drži se dok se dugme ne napuni. */
export function HoldToConfirm({
  children = "Hold to delete",
  icon = <Trash2 className="h-4 w-4" />,
  confirmedLabel = "Deleted",
  duration = 1200,
  resetAfter = 1600,
  onShortPress,
  onConfirm,
  onSettled,
  fillClassName = "bg-red-600",
  iconOnly = false,
  label,
  disabled = false,
  className,
  style,
}: HoldToConfirmProps) {
  const reduce = useReducedMotion();
  const [phase, setPhase] = useState<Phase>("idle");
  /** Crveno punjenje se crta od prvog pritiska: u spisku ima na stotine ovih dugmadi. */
  const [touched, setTouched] = useState(false);
  const [fill] = useState(() => motionValue(0));
  const motionRef = useRef<AnimationPlaybackControls | null>(null);
  const run = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  // Najnovija radnja, jer se izvršava tek kad potvrda prođe.
  const settledRef = useRef(onSettled);
  useEffect(() => {
    settledRef.current = onSettled;
  });

  useEffect(
    () => () => {
      run.current += 1;
      motionRef.current?.stop();
      window.clearTimeout(timer.current);
    },
    [],
  );

  function springBack() {
    run.current += 1;
    motionRef.current?.stop();
    setPhase("idle");
    motionRef.current = animate(
      fill,
      0,
      reduce ? { duration: 0 } : { type: "spring", stiffness: 260, damping: 30 },
    );
  }

  async function hold() {
    if (disabled || phase !== "idle") return;
    const token = ++run.current;
    const alive = () => run.current === token;
    motionRef.current?.stop();
    setTouched(true);
    setPhase("holding");
    motionRef.current = animate(fill, 1, {
      duration: ((1 - fill.get()) * duration) / 1000,
      ease: "linear",
    });
    await motionRef.current;
    if (!alive()) return;
    setPhase("working");
    try {
      await onConfirm?.();
    } catch {
      if (alive()) springBack();
      return;
    }
    if (!alive()) return;
    setPhase("done");
    timer.current = window.setTimeout(() => {
      if (!alive()) return;
      settledRef.current?.();
      setPhase("idle");
      animate(fill, 0, { duration: reduce ? 0 : 0.3, ease: EASE });
    }, resetAfter);
  }

  function release() {
    if (phase === "holding") springBack();
  }

  const done = phase === "done";
  const working = phase === "working";
  const face = (inked: boolean) => (
    <span
      aria-hidden={inked || undefined}
      className="flex items-center justify-center gap-2 [grid-area:1/1]"
      style={
        touched
          ? {
              opacity: done ? 0 : 1,
              transform: done && !reduce ? "translateY(-10px)" : "none",
              transition: reduce
                ? "none"
                : `opacity 0.22s cubic-bezier(${EASE}), transform 0.22s cubic-bezier(${EASE})`,
            }
          : undefined
      }
    >
      {working && inked ? <StatusMark status="running" size={16} /> : icon}
      {iconOnly ? null : children}
    </span>
  );
  const pad = iconOnly ? "" : "px-4";

  return (
    <button
      type="button"
      data-phase={phase}
      aria-label={label}
      title={iconOnly ? label : undefined}
      disabled={disabled}
      aria-busy={working}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.stopPropagation();
        void hold();
      }}
      onPointerUp={() => {
        if (phase === "holding") onShortPress?.();
        release();
      }}
      onPointerLeave={release}
      onPointerCancel={release}
      onBlur={release}
      onContextMenu={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        if (event.key !== " " && event.key !== "Enter") return;
        event.preventDefault();
        if (!event.repeat) void hold();
      }}
      onKeyUp={(event) => {
        if (event.key !== " " && event.key !== "Enter") return;
        event.preventDefault();
        release();
      }}
      onClick={(event) => {
        event.stopPropagation();
        // Čitači ekrana ne mogu da drže dugme: njihov klik ga puni do kraja.
        const pointer = (event.nativeEvent as PointerEvent).pointerType;
        if (event.detail === 0 && !pointer) void hold();
      }}
      style={style}
      data-ui-glass-btn="hold"
      className={cn(
        "relative inline-grid shrink-0 touch-manipulation select-none place-items-stretch overflow-hidden whitespace-nowrap bg-zinc-100 font-medium tracking-tight text-zinc-900 outline-none ring-1 ring-inset ring-zinc-900/10 [-webkit-touch-callout:none] focus-visible:ring-2 focus-visible:ring-zinc-500 dark:bg-white/10 dark:text-zinc-100 dark:ring-white/10 disabled:pointer-events-none disabled:opacity-50",
        iconOnly ? "h-11 w-11 rounded-xl" : "h-11 rounded-xl text-sm",
        className,
      )}
    >
      <span className={cn("grid h-full items-center [grid-area:1/1]", pad)}>{face(false)}</span>
      {touched ? (
        <HoldFill
          fill={fill}
          className={fillClassName}
          pad={pad}
          done={done}
          confirmedLabel={iconOnly ? null : confirmedLabel}
        >
          {face(true)}
        </HoldFill>
      ) : null}
      {/* Čuva širinu i za duži od dva natpisa. */}
      {iconOnly ? null : (
        <span aria-hidden className={cn("invisible flex h-0 gap-2 overflow-hidden [grid-area:1/1]", pad)}>
          <span className="w-4" />
          {confirmedLabel}
        </span>
      )}
      <span role="status" className="sr-only">
        {done ? confirmedLabel : null}
      </span>
    </button>
  );
}

/** Crveno punjenje i potvrda; boja se razliva preko dugmeta, a natpis ostaje na mestu. */
function HoldFill({
  fill,
  className,
  pad,
  done,
  confirmedLabel,
  children,
}: {
  fill: MotionValue<number>;
  className: string;
  pad: string;
  done: boolean;
  confirmedLabel: string | null;
  children: React.ReactNode;
}) {
  const reduce = useReducedMotion();
  const fillX = useTransform(fill, (v) => `${(v - 1) * 100}%`);
  const counterX = useTransform(fill, (v) => `${(1 - v) * 100}%`);
  return (
      <motion.span
        aria-hidden
        className={cn("absolute inset-0 overflow-hidden", className)}
        style={{ x: fillX }}
      >
        <motion.span
          className={cn("absolute inset-0 grid items-center text-white", pad)}
          style={{ x: counterX }}
        >
          {children}
          <span className="flex items-center justify-center gap-2 [grid-area:1/1]">
            <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none">
              <motion.path
                d="M3 8.5 L6.5 12 L13 4.5"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={false}
                animate={{ pathLength: done ? 1 : 0, opacity: done ? 1 : 0 }}
                transition={{ duration: reduce ? 0 : 0.32, delay: done && !reduce ? 0.08 : 0 }}
              />
            </svg>
            {confirmedLabel === null ? null : (
              <span className="flex">
                {Array.from(confirmedLabel).map((letter, i) => (
                  <motion.span
                    key={i}
                    className="inline-block whitespace-pre"
                    initial={false}
                    animate={{ opacity: done ? 1 : 0, y: done || reduce ? 0 : 10 }}
                    transition={{
                      duration: reduce ? 0 : 0.24,
                      ease: EASE,
                      delay: done && !reduce ? 0.12 + i * 0.022 : 0,
                    }}
                  >
                    {letter}
                  </motion.span>
                ))}
              </span>
            )}
          </span>
        </motion.span>
      </motion.span>
  );
}
