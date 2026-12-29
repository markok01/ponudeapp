"use client";

import { motion, type Transition } from "motion/react";
import { Settings } from "lucide-react";

/** Linijske ikone (24px) koje se jednom odigraju dok je `playing` uključen. */
export type NavIconProps = { playing?: boolean };

const ease = [0.22, 1, 0.36, 1] as const;
const play: Transition = { duration: 0.5, ease };
const rest: Transition = { duration: 0.2, ease };

function Svg({ children }: { children: React.ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={18}
      height={18}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      overflow="visible"
      aria-hidden
    >
      {children}
    </svg>
  );
}

function Draw({ d, playing, delay = 0 }: { d: string; playing?: boolean; delay?: number }) {
  return (
    <motion.path
      d={d}
      initial={false}
      animate={{ pathLength: playing ? [0, 1] : 1 }}
      transition={playing ? { ...play, delay } : { duration: 0 }}
    />
  );
}

function Shift({
  children,
  playing,
  x = 0,
  y = 0,
}: {
  children: React.ReactNode;
  playing?: boolean;
  x?: number;
  y?: number;
}) {
  return (
    <motion.g
      initial={false}
      animate={playing ? { x: [0, x, 0], y: [0, y, 0] } : { x: 0, y: 0 }}
      transition={playing ? play : rest}
    >
      {children}
    </motion.g>
  );
}

function Turn({ children, playing, angle }: { children: React.ReactNode; playing?: boolean; angle: number }) {
  return (
    <motion.span
      className="flex"
      initial={false}
      animate={{ rotate: playing ? angle : 0 }}
      transition={{ duration: 0.5, ease }}
    >
      {children}
    </motion.span>
  );
}

export function HomeIcon({ playing }: NavIconProps) {
  return (
    <Svg>
      <path d="m3 10 9-7 9 7v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      <Draw d="M9 21v-7h6v7" playing={playing} />
    </Svg>
  );
}

export function ProductsIcon({ playing }: NavIconProps) {
  return (
    <Svg>
      <path d="M4.5 9v10a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5V9" />
      <path d="M10 13h4" />
      <Shift playing={playing} y={-3}>
        <rect x="3" y="4" width="18" height="5" rx="1.25" />
      </Shift>
    </Svg>
  );
}

export function UploadIcon({ playing }: NavIconProps) {
  return (
    <Svg>
      <path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4" />
      <Shift playing={playing} y={-3}>
        <path d="M12 15.5V4M7.5 8.5 12 4l4.5 4.5" />
      </Shift>
    </Svg>
  );
}

export function CustomersIcon({ playing }: NavIconProps) {
  return (
    <Svg>
      <circle cx="9" cy="8" r="3.75" />
      <path d="M2.5 20.5a6.5 6.5 0 0 1 13 0" />
      <Shift playing={playing} x={2.5}>
        <path d="M15.75 4.5a3.75 3.75 0 0 1 0 7M18 14.6a6.5 6.5 0 0 1 3.5 5.9" />
      </Shift>
    </Svg>
  );
}

export function QuotesIcon({ playing }: NavIconProps) {
  return (
    <Svg>
      <rect x="4.5" y="3" width="15" height="18" rx="2.25" />
      <Draw d="M8.5 8h7" playing={playing} />
      <Draw d="M8.5 12h7" playing={playing} delay={0.08} />
      <Draw d="M8.5 16h4" playing={playing} delay={0.16} />
    </Svg>
  );
}

export function NewQuoteIcon({ playing }: NavIconProps) {
  return (
    <Turn playing={playing} angle={90}>
      <Svg>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 8v8M8 12h8" />
      </Svg>
    </Turn>
  );
}

export function SettingsIcon({ playing }: NavIconProps) {
  return (
    <Turn playing={playing} angle={90}>
      <Settings size={18} strokeWidth={1.75} aria-hidden />
    </Turn>
  );
}

export function LogoutIcon({ playing }: NavIconProps) {
  return (
    <Svg>
      <path d="M10 21H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <Shift playing={playing} x={3}>
        <path d="M9.5 12H20M15.5 7.5 20 12l-4.5 4.5" />
      </Shift>
    </Svg>
  );
}
