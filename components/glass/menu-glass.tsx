"use client";

import { memo, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { GlassLayer, type GlassOptics } from "@/components/liquid-glass/glass-layer";
import { glassCover } from "@/lib/glass";

/** Meni pokriva manje od ostalog stakla, da se vidi šta je iza njega; preko strane pune teksta tek malo manje. */
const LESS = 0.24;
const LESS_OVER_PAGE = 0.17;
/** Fioka klizi preko strane: slika strane je dovoljno široka za ceo put. */
const TRAVEL = { x: 360 };

const COLORS = ["#2f6bff", "#8b5cf6", "#0fb5a0", "#2f6bff"];

/** Svilene niti u boji iza menija na računaru: staklo ima šta da prelomi. Crtaju se jednom. */
const MenuSilk = memo(function MenuSilk() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const draw = () => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (!width || !height) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

      const glow = (x: number, y: number, r: number, color: string) => {
        const fill = ctx.createRadialGradient(x, y, 0, x, y, r);
        fill.addColorStop(0, `${color}66`);
        fill.addColorStop(1, `${color}00`);
        ctx.fillStyle = fill;
        ctx.fillRect(0, 0, width, height);
      };
      glow(30, height * 0.14, 230, COLORS[0]);
      glow(width * 0.8, height * 0.46, 240, COLORS[1]);
      glow(40, height * 0.84, 250, COLORS[2]);

      const ink = ctx.createLinearGradient(0, 0, 0, height);
      COLORS.forEach((color, i) => ink.addColorStop(i / (COLORS.length - 1), color));
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.2;
      for (let j = 0; j < 30; j++) {
        const across = (j / 29) * 2 - 1;
        ctx.globalAlpha = 0.2 + 0.6 * across * across;
        ctx.beginPath();
        for (let y = -10; y <= height + 10; y += 6) {
          const x =
            width * 0.46 +
            Math.sin(y / 128) * width * 0.24 +
            across * width * 0.3 * Math.cos(y / 205 + 0.6);
          if (y < 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      canvas.parentElement
        ?.querySelector(".app-sidebar__panel, .set-rail__panel")
        ?.dispatchEvent(new Event("glass-measure"));
    };
    const size = new ResizeObserver(draw);
    size.observe(canvas);
    return () => size.disconnect();
  }, []);

  return <canvas ref={ref} aria-hidden className="menu-silk" />;
});

const PHONE = "(max-width: 639.98px)";
const isPhone = () => window.matchMedia(PHONE).matches;
function watchPhone(tell: () => void) {
  const query = window.matchMedia(PHONE);
  query.addEventListener("change", tell);
  return () => query.removeEventListener("change", tell);
}

/** Meni od istog stakla kao kartica iz paketa: prelama i zamuti ono iza sebe, sa svetlom na ivici. */
export function MenuGlass({ host, clarity }: { host: HTMLElement; clarity: number }) {
  const shell = host.closest<HTMLElement>(".app-sidebar, .set-rail");
  const phone = useSyncExternalStore(watchPhone, isPhone, () => false);
  const drawer = phone || (shell?.classList.contains("app-nav-drawer") ?? false);
  const less = drawer ? LESS_OVER_PAGE : LESS;

  // Fioka ulazi zamućena iz CSS-a, a staklo se slika tek kad stane; inače bi sam ulazak zapeo.
  const [arrived, setArrived] = useState(false);
  useEffect(() => {
    if (!shell || !drawer) return;
    let timer = 0;
    const check = () => {
      window.clearTimeout(timer);
      const open = shell.dataset.open === "true";
      timer = window.setTimeout(() => setArrived(open), 360);
    };
    check();
    const watch = new MutationObserver(check);
    watch.observe(shell, { attributes: true, attributeFilter: ["data-open"] });
    return () => {
      watch.disconnect();
      window.clearTimeout(timer);
    };
  }, [shell, drawer]);

  // Dok fioka klizi ili prati prst, staklo na svakoj sličici meri gde je.
  useEffect(() => {
    if (!shell) return;
    let raf = 0;
    let still = 0;
    let last = "";
    const follow = () => {
      const at = getComputedStyle(shell).transform;
      still = at === last ? still + 1 : 0;
      last = at;
      host.dispatchEvent(new Event("glass-measure"));
      raf = still < 6 ? requestAnimationFrame(follow) : 0;
    };
    const wake = () => {
      still = 0;
      raf ||= requestAnimationFrame(follow);
    };
    const watch = new MutationObserver(wake);
    watch.observe(shell, { attributes: true, attributeFilter: ["style", "data-open", "class"] });
    shell.addEventListener("transitionrun", wake);
    return () => {
      watch.disconnect();
      shell.removeEventListener("transitionrun", wake);
      cancelAnimationFrame(raf);
    };
  }, [host, shell]);

  const optics = useMemo<GlassOptics>(
    () => ({
      frame: true,
      bendMode: "radial",
      frostMix: 0.94,
      frostEdge: 1,
      saturation: 1.5,
      refraction: 1,
      bendDepth: 0.7,
      bendCurve: 12,
      // Senku crta CSS, kao i na ostalim poljima.
      shadow: 0,
      dark: { tint: glassCover(clarity, true) - less },
    }),
    [clarity, less],
  );

  return (
    <>
      {createPortal(
        <GlassLayer
          surface="liquid"
          tint={glassCover(clarity, false) - less}
          blur={drawer ? 8 : 2}
          swell={false}
          disabled={drawer && !arrived}
          slack={drawer ? TRAVEL : 0}
          // Na računaru spiskovi nisu iza menija; fioka na telefonu stoji preko njih.
          except={drawer ? ".app-overlay" : ".app-overlay, [data-page-list]"}
          optics={optics}
        />,
        host,
      )}
      {shell && !drawer ? createPortal(<MenuSilk />, shell) : null}
    </>
  );
}
