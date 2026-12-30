"use client";

import { memo, useEffect, useLayoutEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  gatherPage,
  canGather,
  warmGather,
} from "@/components/liquid-glass/glass-gather";
import {
  GlassLayer,
  type GlassOptics,
} from "@/components/liquid-glass/glass-layer";
import { MenuGlass } from "./menu-glass";
import { glassCover } from "@/lib/glass";

/** Šta je od stakla: ono što stoji iznad strane. Spiskovi, cenovnik i polja za unos nisu. */
const PANELS = "[data-ui-glass], .app-toast";
/** Dugmad; ona u redovima tabela i spiskova ostaju obična, jer ih ima na stotine. */
const BUTTONS =
  ":is([data-ui-glass-btn], .start-button, .fold-send__surface, .qd-send, .qd-tool, .qd-pill, .qw-pill, .dp-key, .dp-chip):not([data-glass-unfold], [data-glass-anchor]):not(:is(tr, li, [data-glide-row]) *)";
const MENU = ".app-sidebar__panel, .set-rail__panel";
const FIELDS = ".ui-search, [data-ui-glass-field]";
const HOSTS = `${PANELS}, ${MENU}, ${FIELDS}, ${BUTTONS}`;
/** Mutnoća onoga iza stakla, u px. */
const BLUR = 9;
/** Slika strane je veća od stakla, pa se pri skrolovanju ne pravi iznova za svaki pomeraj. */
const ROOM = { y: 160, fixedWidth: true };

/** Mirnije senčenje od podrazumevanog: na svetlo sivim dugmadima natpis mora da se čita. */
const BUTTON_OPTICS: GlassOptics = { inner: 0.35, bevel: 0.75, shadow: 0.5 };

/** Krevet kod prekidača teme je sitan: jača ivica i odsjaj, da se vidi da je od stakla. */
const BED_OPTICS: GlassOptics = { inner: 0.6, bevel: 0.6, rim: 1.2, shadow: 0.25 };

/** Staklo polja za unos iz paketa (glass-input.tsx): tanka crta i svetlo na ivici. */
const FIELD_OPTICS: GlassOptics = {
  outlineColor: "#000000",
  outlineAlpha: 0.13,
  outlineWidth: 0.85,
  inner: 0.25,
  reflection: 0.25,
  caustic: 0.25,
  rim: 0.75,
  mirror: 0.25,
  saturation: 2,
  // Ista senka kao na dugmadima; iz paketa je tri puta jača.
  shadow: BUTTON_OPTICS.shadow,
};

const wavesMove = () =>
  window.matchMedia("(hover: hover) and (min-width: 640px) and (prefers-reduced-motion: no-preference)")
    .matches;

let ids = 0;
const idOf = new WeakMap<Element, number>();
const keyOf = (host: Element) => {
  let id = idOf.get(host);
  if (id === undefined) idOf.set(host, (id = ++ids));
  return id;
};

/** Obaveštenje stiže: strana se oko njega na tren skupi, pa se talas raširi. */
function greet(toast: HTMLElement) {
  if (!canGather()) return;
  const box = toast.getBoundingClientRect();
  const list = toast.closest("[data-sonner-toaster]");
  const top = list?.getBoundingClientRect().top ?? 0;
  gatherPage(
    { x: box.left + box.width / 2, y: Math.max(0, top) + box.height / 2 },
    { skip: (el) => el === list },
  );
}

/** Dugme zadržava svoju boju, a staklo mu daje ivicu, svetlo, bubrenje pod mišem i pritisak. */
const ButtonGlass = memo(function ButtonGlass({ host }: { host: HTMLElement }) {
  // Oznaka u meniju stoji mirno; samo ivica i svetlo prate miša.
  const bed = host.dataset.uiGlassBtn === "bed";
  const still = bed || host.dataset.uiGlassBtn === "mark";
  return (
    <GlassLayer
      material="tinted"
      // Staklo je samo deo dugmeta (površina za slanje, strelica uz naziv), a pritiska se celo.
      trigger={
        host.matches(".fold-send__surface")
          ? ".fold-send"
          : bed || host.dataset.uiGlassBtn === "tile"
            ? "button"
            : undefined
      }
      optics={bed ? BED_OPTICS : BUTTON_OPTICS}
      // Dugmad stoje na 8px jedno od drugog: narastu tek malo i ne idu za prstom, da se ne dodirnu.
      pull={false}
      most={1}
      swell={!still}
    />
  );
});

/** Redovi tabela i spiskova nemaju stakla, a cenovnik ih dodaje na stotine: zbog njih se ne traži ponovo. */
const isElement = (node: Node) =>
  node instanceof Element && !(node instanceof HTMLCanvasElement) && !node.matches("tr, li:not(.app-toast)");

/** Pronalazi staklene delove na strani i u svaki ubacuje sloj stakla. */
export default function GlassHosts({ clarity }: { clarity: number }) {
  const [hosts, setHosts] = useState<HTMLElement[]>([]);

  // Pre nego što React skloni slojeve, posmatrač mora da stane; zato useLayoutEffect.
  useLayoutEffect(() => {
    let known: HTMLElement[] = [];
    const find = (arriving: boolean) => {
      const next = Array.from(document.querySelectorAll<HTMLElement>(HOSTS));
      if (
        next.length === known.length &&
        next.every((el, i) => el === known[i])
      )
        return;
      const fresh = next.filter((el) => !known.includes(el));
      for (const el of fresh) el.setAttribute("data-glass-host", "");
      known = next;
      setHosts(next);
      const toast =
        arriving && fresh.find((el) => el.classList.contains("app-toast"));
      if (toast) greet(toast);
    };
    find(false);
    const watch = new MutationObserver((records) => {
      let changed = false;
      for (const { target, addedNodes, removedNodes } of records) {
        changed ||=
          Array.from(addedNodes).some(isElement) ||
          Array.from(removedNodes).some(isElement);
        // Kad dugme promeni natpis, React upiše tekst preko svega u njemu; sloj stakla se vraća.
        for (const node of removedNodes) {
          if (
            node instanceof HTMLCanvasElement &&
            !node.isConnected &&
            known.includes(target as HTMLElement)
          ) {
            target.appendChild(node);
          }
        }
      }
      if (changed) find(true);
    });
    watch.observe(document.body, { childList: true, subtree: true });
    // Nova tema boji stranu iza stakla, pa se staklo osveži kad se talas i boje smire.
    let settle: number | undefined;
    const theme = new MutationObserver(() => {
      window.clearTimeout(settle);
      settle = window.setTimeout(() => {
        for (const el of known) el.dispatchEvent(new Event("glass-measure"));
      }, 350);
    });
    theme.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "data-theme-wave"],
    });
    const stopWarm = warmGather();
    return () => {
      watch.disconnect();
      theme.disconnect();
      window.clearTimeout(settle);
      stopWarm();
      for (const el of known) el.removeAttribute("data-glass-host");
    };
  }, []);

  // Providnost menja i boju dugmadi, a nju staklo čita samo kad mu se kaže.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      for (const el of document.querySelectorAll(BUTTONS))
        el.dispatchEvent(new Event("glass-measure"));
    });
    return () => cancelAnimationFrame(frame);
  }, [clarity]);

  const optics = useMemo<GlassOptics>(
    () => ({
      frame: true,
      frostMix: 0.94,
      frostEdge: 1.15,
      saturation: 1.5,
      bendDepth: 0.7,
      bendCurve: 12,
      // Senku i dalje crta CSS, da bude ista kao na ostalim poljima.
      shadow: 0,
      dark: { tint: glassCover(clarity, true) },
    }),
    [clarity],
  );

  const fieldOptics = useMemo<GlassOptics>(
    () => ({ ...FIELD_OPTICS, dark: { tint: glassCover(clarity, true) } }),
    [clarity],
  );

  // Senka iz paketa raste sa visinom; na visokom polju je crta CSS.
  const cardOptics = useMemo<GlassOptics>(() => ({ ...fieldOptics, shadow: 0 }), [fieldOptics]);

  return hosts.map((host) =>
    host.matches(MENU) ? (
      <MenuGlass key={keyOf(host)} host={host} clarity={clarity} />
    ) : (
      createPortal(
        host.matches(PANELS) ? (
          <GlassLayer
            surface="liquid"
            tint={glassCover(clarity, false)}
            blur={BLUR}
            swell={false}
            slack={ROOM}
            optics={optics}
          />
        ) : host.matches(FIELDS) ? (
          <GlassLayer
            surface="liquid"
            tint={glassCover(clarity, false)}
            blur={3.5}
            // Spisak je ispod polja, nikad iza njega.
            except="[data-page-list]"
            swell={false}
            // Iza polja na početnoj se kreću talasi, ali samo na računaru.
            live={host.dataset.uiGlassField === "live" && wavesMove()}
            slack={host.dataset.uiGlassField === "live" ? 0 : ROOM}
            optics={host.dataset.uiGlassField === "live" ? cardOptics : fieldOptics}
          />
        ) : (
          <ButtonGlass host={host} />
        ),
        host,
        keyOf(host),
      )
    ),
  );
}
