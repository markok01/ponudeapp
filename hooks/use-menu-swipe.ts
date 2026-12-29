import { useEffect, useRef, type RefObject } from "react";
import { flushSync } from "react-dom";

/** Koliko prst mora da pređe da bi se znalo da ne skroluje. */
const SLOP = 10;
/** Toliko pomeraja menja stanje menija i bez zamaha. */
const FAR = 90;
/** px/ms; kratak, brz potez. */
const FLICK = 0.35;

type Drag = { id: number; x: number; y: number; moved: number; active: boolean; lastX: number; lastTime: number; speed: number };

/** Polje, traka ili tabela koja se sama pomera u stranu ima prednost nad menijem. */
function ownsSwipe(target: Element, root: Element): boolean {
  // Dok se kuca, potez po polju pomera kursor. Spisak proizvoda je pun polja, pa ostala ne smetaju.
  const field = target.closest("input, textarea, select, [contenteditable=true]");
  if (field && (field === document.activeElement || field.matches("[type=range]"))) return true;
  for (let el: Element | null = target; el && el !== root; el = el.parentElement) {
    const style = getComputedStyle(el);
    if (style.touchAction === "none") return true;
    if (el.scrollWidth > el.clientWidth + 1 && /auto|scroll/.test(style.overflowX)) return true;
  }
  return false;
}

/**
 * Meni na prevlačenje: potez udesno bilo gde na strani izvlači ga, potez ulevo ga
 * sklanja. Meni sve vreme prati prst. Uspravno skrolovanje ostaje pregledaču
 * (touch-action: pan-y), pa ovde ništa ne koči listanje.
 */
export function useMenuSwipe({
  enabled,
  open,
  panel,
  shade,
  onOpen,
  onClose,
}: {
  enabled: boolean;
  open: boolean;
  panel: RefObject<HTMLElement | null>;
  shade: RefObject<HTMLElement | null>;
  onOpen: () => void;
  onClose: () => void;
}) {
  const latest = useRef({ open, onOpen, onClose });
  useEffect(() => {
    latest.current = { open, onOpen, onClose };
  });

  useEffect(() => {
    if (!enabled) return;
    let drag: Drag | null = null;
    let swallowClick = false;

    const follow = (moved: number) => {
      const menu = panel.current;
      if (!menu) return;
      const { open: isOpen } = latest.current;
      // Zatvoren meni stoji van ekrana za svoju širinu i još 2rem.
      const reach = menu.offsetWidth + 32;
      const x = isOpen ? Math.max(-reach, Math.min(0, moved)) : Math.min(0, moved - reach);
      menu.style.transition = "none";
      menu.style.visibility = "visible";
      menu.style.transform = `translate3d(${x}px, 0, 0)`;
      if (shade.current) {
        shade.current.style.transition = "none";
        shade.current.style.opacity = String(1 + x / reach);
      }
    };

    const release = () => {
      for (const el of [panel.current, shade.current]) {
        if (!el) continue;
        el.style.transition = "";
        el.style.visibility = "";
        el.style.transform = "";
        el.style.opacity = "";
      }
    };

    const down = (event: PointerEvent) => {
      swallowClick = false;
      if (event.pointerType !== "touch") return;
      if (!event.isPrimary) {
        // Drugi prst: zumiranje, ne meni.
        if (drag?.active) release();
        drag = null;
        return;
      }
      const target = event.target as Element;
      const root = target.closest(".app-sidebar, .app-overlay, .dashboard-bg");
      const inPage = root?.classList.contains("dashboard-bg");
      if (!root || (inPage && (latest.current.open || ownsSwipe(target, root)))) return;
      drag = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        moved: 0,
        active: false,
        lastX: event.clientX,
        lastTime: event.timeStamp,
        speed: 0,
      };
    };

    const move = (event: PointerEvent) => {
      if (!drag || drag.id !== event.pointerId) return;
      const dx = event.clientX - drag.x;
      if (!drag.active) {
        const dy = Math.abs(event.clientY - drag.y);
        if (Math.max(Math.abs(dx), dy) < SLOP) return;
        const wanted = latest.current.open ? dx < 0 : dx > 0;
        if (!wanted || Math.abs(dx) < dy * 1.4) {
          drag = null;
          return;
        }
        drag.active = true;
        swallowClick = true;
      }
      const time = event.timeStamp - drag.lastTime;
      if (time > 0) drag.speed = (event.clientX - drag.lastX) / time;
      drag.lastX = event.clientX;
      drag.lastTime = event.timeStamp;
      drag.moved = dx;
      follow(dx);
    };

    const end = (event: PointerEvent) => {
      if (!drag || drag.id !== event.pointerId) return;
      const { active, moved, lastTime, speed } = drag;
      drag = null;
      if (!active) return;
      const { open: isOpen, onOpen: show, onClose: hide } = latest.current;
      const sign = isOpen ? -1 : 1;
      // Prst koji je zastao pre puštanja više nema zamah.
      const flick = event.timeStamp - lastTime < 80 && speed * sign > FLICK && moved * sign > 24;
      const back = event.timeStamp - lastTime < 80 && speed * sign < -FLICK;
      if (event.type === "pointerup" && !back && (moved * sign > FAR || flick)) {
        // Novo stanje mora da bude u strani pre nego što se prst pusti, da meni ne poskoči.
        flushSync(isOpen ? hide : show);
      }
      release();
    };

    /** Puštanje posle prevlačenja ne sme da dodirne ono ispod prsta. */
    const click = (event: MouseEvent) => {
      if (!swallowClick) return;
      swallowClick = false;
      event.preventDefault();
      event.stopPropagation();
    };

    document.addEventListener("pointerdown", down, true);
    document.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerup", end);
    document.addEventListener("pointercancel", end);
    document.addEventListener("click", click, true);
    return () => {
      release();
      document.removeEventListener("pointerdown", down, true);
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerup", end);
      document.removeEventListener("pointercancel", end);
      document.removeEventListener("click", click, true);
    };
  }, [enabled, panel, shade]);
}
