"use client";
/* Talasi po uzoru na „Ether Waves“, (c) Lightswind Labs. */

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

const RIBBONS = [
  { lane: 0.3, phase: 0, tempo: 0.75, dir: 1 },
  { lane: 0.68, phase: 3.88, tempo: 0.94, dir: -1 },
];
const THREADS = 42;
const STEP = 6;

/**
 * Svilene niti iza sadržaja. Boja je `color` platna, a ivice omekšava maska u
 * app/ui.css. Kreću se samo na računaru; na telefonu i uz smanjeno kretanje
 * nacrtaju se jednom, da ne troše bateriju.
 */
export function EtherWaves({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const lively = window.matchMedia(
      "(hover: hover) and (pointer: fine) and (min-width: 640px) and (prefers-reduced-motion: no-preference)",
    );
    const pointer = { x: 0, y: 0, tx: 0, ty: 0, force: 0, goal: 0 };
    let wave = new Float32Array(0);
    let turn = new Float32Array(0);
    let width = 0;
    let height = 0;
    let clock = 2;
    let last = 0;
    let raf = 0;
    let onScreen = true;

    function draw() {
      if (!ctx || !width || !height) return;
      ctx.clearRect(0, 0, width, height);
      const cols = Math.ceil(width / STEP) + 1;
      if (wave.length < cols) {
        wave = new Float32Array(cols);
        turn = new Float32Array(cols);
      }
      const radius = Math.max(80, height * 0.2);
      const push = pointer.force * radius * 0.45;

      for (const ribbon of RIBBONS) {
        const time = clock * ribbon.tempo;
        for (let i = 0; i < cols; i++) {
          const x = (i * STEP) / height;
          wave[i] =
            height *
            0.11 *
            (0.62 * Math.sin(x * 2 + time * 0.8 * ribbon.dir + ribbon.phase) +
              0.28 * Math.sin(x * 3.9 - time * 0.55 + ribbon.phase * 1.7) +
              0.35 * Math.sin(x * 0.8 + time * 0.3));
          turn[i] = Math.cos(x * 1.15 + time * 0.4 + ribbon.phase * 0.5);
        }
        for (let j = 0; j < THREADS; j++) {
          const across = (j / (THREADS - 1)) * 2 - 1;
          ctx.globalAlpha = 0.22 + 0.78 * across * across;
          ctx.beginPath();
          for (let i = 0; i < cols; i++) {
            const x = i * STEP;
            let y =
              height * ribbon.lane +
              wave[i] +
              across * height * 0.14 * turn[i] +
              Math.sin((x / height) * 6 + clock * 0.9 + j * 0.37 + ribbon.phase) * height * 0.0035;
            if (push > 0.5) {
              const dx = x - pointer.x;
              const dy = y - pointer.y;
              const far = dx * dx + dy * dy;
              if (far < radius * radius * 4) {
                y += (dy / (Math.abs(dy) + 14)) * push * Math.exp(-far / (radius * radius));
              }
            }
            if (i) ctx.lineTo(x, y);
            else ctx.moveTo(x, y);
          }
          ctx.stroke();
        }
      }
    }

    function frame(now: number) {
      raf = 0;
      const passed = Math.min(0.05, (now - last) / 1000);
      last = now;
      clock += passed * 0.6;
      const ease = 1 - Math.exp(-passed * 7);
      pointer.x += (pointer.tx - pointer.x) * ease;
      pointer.y += (pointer.ty - pointer.y) * ease;
      pointer.force += (pointer.goal - pointer.force) * (1 - Math.exp(-passed * 4));
      draw();
      play();
    }

    function play() {
      if (raf || !lively.matches || !onScreen || document.hidden) return;
      if (!last || performance.now() - last > 100) last = performance.now();
      raf = requestAnimationFrame(frame);
    }

    function paint() {
      if (!canvas || !ctx) return;
      ctx.strokeStyle = getComputedStyle(canvas).color;
      draw();
    }

    function resize() {
      if (!canvas || !ctx) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.lineJoin = "round";
      paint();
    }

    const onMove = (event: PointerEvent) => {
      if (!lively.matches || event.pointerType !== "mouse") return;
      const box = canvas.getBoundingClientRect();
      pointer.tx = event.clientX - box.left;
      pointer.ty = event.clientY - box.top;
      if (pointer.force < 0.01) {
        pointer.x = pointer.tx;
        pointer.y = pointer.ty;
      }
      pointer.goal = 1;
    };
    const onLeave = () => {
      pointer.goal = 0;
    };
    const onLively = () => {
      if (!lively.matches) {
        cancelAnimationFrame(raf);
        raf = 0;
        pointer.force = 0;
        draw();
      }
      play();
    };

    const size = new ResizeObserver(resize);
    size.observe(canvas);
    const sight = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      if (!onScreen) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
      play();
    });
    sight.observe(canvas);
    /* Tema se menja klasom na <html>. */
    const theme = new MutationObserver(paint);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    document.addEventListener("visibilitychange", play);
    lively.addEventListener("change", onLively);

    return () => {
      cancelAnimationFrame(raf);
      size.disconnect();
      sight.disconnect();
      theme.disconnect();
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("visibilitychange", play);
      lively.removeEventListener("change", onLively);
    };
  }, []);

  return (
    <div aria-hidden className={cn("ui-waves no-print", className)}>
      <canvas ref={ref} />
    </div>
  );
}
