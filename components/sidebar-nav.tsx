"use client";

import Link from "next/link";
import {
  AnimatePresence,
  LayoutGroup,
  MotionConfig,
  motion,
  useReducedMotion,
  type Transition,
} from "motion/react";
import {
  useId,
  useRef,
  useState,
  type ComponentType,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useEffect,
  type MouseEvent,
} from "react";
import { useGlassKit } from "@/components/glass/use-glass-kit";
import { ChevronDown, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { SettingsIcon, type NavIconProps } from "@/components/sidebar-nav-icons";
import { cn } from "@/lib/utils";

/*
 * Boje menija su --nav-* u globals.css: svetle ostaju iste, a tamna tema ima svoje.
 * Ivice su senke jer globals.css svim elementima nameće boju ivice iz teme.
 */

export type SidebarNavChild = {
  id: string;
  label: string;
  href?: string;
};

export type SidebarNavItem = SidebarNavChild & {
  icon: ComponentType<NavIconProps>;
  /** Kratak opis u oblačiću na uskom meniju. */
  note?: string;
  count?: number;
  isNew?: boolean;
  children?: SidebarNavChild[];
};

export type SidebarNavSection = {
  id: string;
  title?: string;
  items: SidebarNavItem[];
};

export type SidebarNavAccount = {
  name: string;
  email?: string;
  avatarUrl?: string;
  settingsHref?: string;
};

export type SidebarNavLabels = {
  nav: string;
  fold: string;
  expand: string;
  isNew: string;
  settings: string;
};

export type SidebarNavProps = {
  sections: SidebarNavSection[];
  value: string;
  onNavigate?: (id: string) => void;
  /** Grupe otvorene na početku. */
  defaultOpen?: string[];
  folded?: boolean;
  defaultFolded?: boolean;
  onFoldedChange?: (folded: boolean) => void;
  /** Telefon: isti meni sa većim redovima i slovima, a grupe su odmah otvorene. */
  touch?: boolean;
  brand?: string;
  logo?: ReactNode;
  account?: SidebarNavAccount;
  labels?: Partial<SidebarNavLabels>;
  className?: string;
};

const OPEN_WIDTH = 256;
const TOUCH_WIDTH = 284;
const FOLDED_WIDTH = 64;
const EASE = [0.22, 1, 0.36, 1] as const;
const GLIDE: Transition = { type: "spring", stiffness: 380, damping: 38, mass: 0.9 };
const PILL: Transition = { type: "spring", stiffness: 480, damping: 40 };
const INSTANT: Transition = { duration: 0 };

const DEFAULT_LABELS: SidebarNavLabels = {
  nav: "Main navigation",
  fold: "Fold menu",
  expand: "Open menu",
  isNew: "New",
  settings: "Settings",
};

const FOCUS_RING = "outline-none focus-visible:shadow-[inset_0_0_0_2px_var(--nav-ring)]";

export function SidebarNav(props: SidebarNavProps) {
  return (
    <MotionConfig reducedMotion="user">
      <Rail {...props} />
    </MotionConfig>
  );
}

/* ─── Zajednički delovi ─── */

function RowAction({
  href,
  onSelect,
  children,
  ...rest
}: {
  href?: string;
  onSelect: (event: MouseEvent<HTMLElement>) => void;
  children: ReactNode;
  className?: string;
  "aria-current"?: "page";
  "aria-expanded"?: boolean;
  "aria-controls"?: string;
  "aria-label"?: string;
  "data-glass-option"?: "";
}) {
  return href ? (
    <Link href={href} onClick={onSelect} data-nav-row draggable={false} {...rest}>
      {children}
    </Link>
  ) : (
    <button type="button" onClick={onSelect} data-nav-row {...rest}>
      {children}
    </button>
  );
}

function NavMark() {
  return <span aria-hidden data-glass-highlight="" className="nav-mark" />;
}

/** Okvir u kom sočivo klizi i prevlači se od reda do reda (components/liquid-glass/glass-lens.tsx). */
function LensTrack({ on, value, children }: { on: boolean; value: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const kit = useGlassKit();

  // Kad meni ne staje na ekran, prst mora da ga skroluje, pa oznaka ide samo na dodir.
  useEffect(() => {
    const track = ref.current;
    const nav = track?.parentElement;
    if (!on || !track || !nav) return;
    const measure = () =>
      track.toggleAttribute("data-scrolls", track.offsetHeight > nav.clientHeight);
    const size = new ResizeObserver(measure);
    size.observe(track);
    size.observe(nav);
    return () => size.disconnect();
  }, [on]);

  return (
    <div
      ref={ref}
      data-glass-host={on ? "" : undefined}
      className={on ? "nav-track relative isolate" : undefined}
    >
      {on && kit ? <kit.GlassLens value={value} orientation="vertical" surface="hybrid" /> : null}
      {children}
    </div>
  );
}

function moveFocus(event: KeyboardEvent<HTMLElement>) {
  const next = event.key === "ArrowDown";
  const prev = event.key === "ArrowUp";
  if (!next && !prev && event.key !== "Home" && event.key !== "End") return;

  const rows = Array.from(
    event.currentTarget.querySelectorAll<HTMLElement>("[data-nav-row]"),
  ).filter((row) => !row.closest("[inert]"));
  const index = rows.indexOf(document.activeElement as HTMLElement);
  if (index === -1) return;

  event.preventDefault();
  const target =
    event.key === "Home"
      ? 0
      : event.key === "End"
        ? rows.length - 1
        : (index + (next ? 1 : -1) + rows.length) % rows.length;
  rows[target].focus();
}

/** Dvobojna vetrenjača — podrazumevani znak kada `logo` nije prosleđen. */
function Pinwheel() {
  return (
    <svg viewBox="0 0 32 32" width={28} height={28} aria-hidden>
      {[0, 90, 180, 270].map((angle) => (
        <g key={angle} transform={`rotate(${angle} 16 16)`}>
          <path d="M16 16V3a9 9 0 0 1 9 9z" fill="#1f3a5f" />
          <path d="M16 16 25 12a9 9 0 0 1-3 4z" fill="#8fa9cc" />
        </g>
      ))}
    </svg>
  );
}

function Avatar({ account }: { account: SidebarNavAccount }) {
  return (
    <span className="relative flex h-8 w-8 items-center justify-center rounded-full bg-[var(--nav-avatar)] text-[12px] font-semibold uppercase text-[var(--nav-avatar-fg)]">
      {account.avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={account.avatarUrl} alt="" className="h-8 w-8 rounded-full object-cover" />
      ) : (
        account.name.trim().charAt(0)
      )}
      <span
        className="absolute -bottom-px -right-px h-2.5 w-2.5 rounded-full bg-emerald-500 shadow-[0_0_0_2px_var(--nav-bg)]"
        aria-hidden
      />
    </span>
  );
}

/* ─── Bočni meni ─── */

function Rail({
  sections,
  value,
  onNavigate,
  defaultOpen,
  touch = false,
  folded: foldedProp,
  defaultFolded = false,
  onFoldedChange,
  brand = "",
  logo,
  account,
  labels: labelsProp,
  className,
}: SidebarNavProps) {
  const labels = { ...DEFAULT_LABELS, ...labelsProp };
  const reduced = useReducedMotion() ?? false;
  const uid = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [foldedState, setFoldedState] = useState(defaultFolded);
  const folded = foldedProp ?? foldedState;
  const [toggledGroups, setOpenGroups] = useState<string[] | null>(null);
  const openGroups =
    toggledGroups ??
    (touch
      ? sections.flatMap((s) => s.items.filter((item) => item.children).map((item) => item.id))
      : (defaultOpen ?? []));
  const openWidth = touch ? TOUCH_WIDTH : OPEN_WIDTH;
  const size = touch ? 44 : 40;
  const childHeight = touch ? 44 : 34;
  const [hovered, setHovered] = useState<string | null>(null);
  const [tip, setTip] = useState<{ id: string; y: number } | null>(null);
  const [gearHovered, setGearHovered] = useState(false);
  const [entered, setEntered] = useState(false);

  const glide = reduced ? INSTANT : GLIDE;
  const tipItem =
    folded && tip ? sections.flatMap((s) => s.items).find((item) => item.id === tip.id) : undefined;

  // Uz stakleni efekat oznaka je sočivo koje može da se prevuče na drugu stranicu.
  const lens = useGlassKit() !== null;
  /** Oznaka ide na izabrano odmah, a ne tek kad se strana učita. */
  const [picked, setPicked] = useState<{ id: string; from: string } | null>(null);
  const shown = lens && picked?.from === value ? picked.id : value;
  useEffect(() => {
    if (!picked) return;
    const timer = window.setTimeout(() => setPicked(null), 8000);
    return () => window.clearTimeout(timer);
  }, [picked]);

  function pick(id: string, event: MouseEvent<HTMLElement>) {
    // Otvaranje u novoj kartici ne menja ovu stranu.
    if (!event.metaKey && !event.ctrlKey && !event.shiftKey) setPicked({ id, from: value });
    onNavigate?.(id);
  }

  function setFolded(next: boolean) {
    setTip(null);
    if (foldedProp === undefined) setFoldedState(next);
    onFoldedChange?.(next);
  }

  function pointAt(id: string, element: HTMLElement) {
    setHovered(id);
    const root = rootRef.current?.getBoundingClientRect();
    if (!root) return;
    const row = element.getBoundingClientRect();
    setTip({ id, y: row.top - root.top + row.height / 2 });
  }

  function leave() {
    setHovered(null);
    setTip(null);
  }

  function selectGroup(id: string) {
    if (folded) {
      setFolded(false);
      setOpenGroups(openGroups.includes(id) ? openGroups : [...openGroups, id]);
      return;
    }
    setOpenGroups(
      openGroups.includes(id) ? openGroups.filter((g) => g !== id) : [...openGroups, id],
    );
  }

  const label = (order: number) => ({
    initial: false as const,
    animate: folded
      ? { opacity: 0, x: -8, filter: "blur(4px)" }
      : { opacity: 1, x: 0, filter: "blur(0px)" },
    transition: reduced
      ? INSTANT
      : folded
        ? { duration: 0.12, ease: EASE }
        : { duration: 0.28, ease: EASE, delay: 0.08 + order * 0.022 },
  });

  const rise = {
    hidden: { opacity: 0, y: 10 },
    shown: { opacity: 1, y: 0, transition: { duration: 0.4, ease: EASE } },
  };

  // Redni broj reda kroz sve sekcije, za postepeno pojavljivanje natpisa.
  const firstOrder = sections.map((_, index) =>
    sections.slice(0, index).reduce((sum, s) => sum + s.items.length + 1, 1),
  );
  const lastOrder = sections.reduce((sum, s) => sum + s.items.length + 1, 1);

  return (
    <motion.div
      ref={rootRef}
      layoutRoot
      initial={false}
      animate={{ width: folded ? FOLDED_WIDTH : openWidth }}
      transition={glide}
      className={cn("relative h-full text-[var(--nav-text)] dark:[color-scheme:dark]", className)}
      data-folded={folded}
    >
      <motion.div
        // `animate`, ne `whileInView`: i redovi dodati kasnije (nalog, odjava) nasleđuju "shown".
        // Na telefonu ga izvlači prst, pa mora odmah da bude cela.
        initial="hidden"
        animate={touch || entered ? "shown" : "hidden"}
        onViewportEnter={() => setEntered(true)}
        viewport={{ once: true }}
        variants={{
          hidden: { opacity: 0 },
          shown: {
            opacity: 1,
            transition: { duration: 0.25, staggerChildren: 0.05, delayChildren: 0.05 },
          },
        }}
        className="app-sidebar__panel absolute inset-0 flex flex-col overflow-hidden rounded-xl bg-[var(--nav-bg)] p-3 shadow-[var(--nav-shadow)]"
      >
        {/* Zaglavlje */}
        <motion.div variants={rise} className="relative z-10 shrink-0">
          <motion.div
            className={cn("flex items-center", touch ? "h-11" : "h-10")}
            initial="rest"
            animate="rest"
            whileHover="turn"
          >
            <motion.span
              className="flex h-10 w-10 shrink-0 items-center justify-center"
              variants={{ rest: { rotate: 0 }, turn: { rotate: logo ? 0 : 90 } }}
              transition={{ duration: 0.5, ease: EASE }}
            >
              {logo ?? <Pinwheel />}
            </motion.span>
            <motion.span
              {...label(0)}
              className={cn(
                "ml-2 truncate pr-11 font-semibold tracking-tight text-[var(--nav-strong)]",
                touch ? "text-[17px]" : "text-[15px]",
              )}
            >
              {brand}
            </motion.span>
          </motion.div>
          <motion.div
            initial={false}
            animate={{ height: folded ? 44 : 0 }}
            transition={glide}
            aria-hidden
          />
        </motion.div>

        <motion.button
          type="button"
          initial={false}
          animate={folded ? { x: 0, y: 44 } : { x: openWidth - 24 - size, y: 0 }}
          transition={glide}
          onClick={() => setFolded(!folded)}
          aria-label={folded ? labels.expand : labels.fold}
          aria-expanded={!folded}
          className={cn(
            "absolute left-3 top-3 z-20 flex items-center justify-center rounded-xl text-[var(--nav-soft-3)] transition-colors hover:bg-[var(--nav-hover)] hover:text-[var(--nav-strong)]",
            touch ? "h-11 w-11" : "h-10 w-10",
            FOCUS_RING,
          )}
        >
          {[
            { Icon: PanelLeftClose, visible: !folded },
            { Icon: PanelLeftOpen, visible: folded },
          ].map(({ Icon, visible }, index) => (
            <motion.span
              key={index}
              className="absolute"
              initial={false}
              animate={{ opacity: visible ? 1 : 0 }}
              transition={reduced ? INSTANT : { duration: 0.2 }}
            >
              <Icon size={18} strokeWidth={1.75} aria-hidden />
            </motion.span>
          ))}
        </motion.button>

        {/* Stranice */}
        <LayoutGroup id={uid}>
          <motion.nav
            layoutScroll
            aria-label={labels.nav}
            onKeyDown={moveFocus}
            onPointerLeave={leave}
            onBlur={leave}
            onScroll={() => setTip(null)}
            className="-mx-3 mt-2 min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-3 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            <LensTrack on={lens} value={`${shown} ${openGroups.join()}`}>
              {sections.map((section, sectionIndex) => (
                <div key={section.id} role="group" aria-label={section.title}>
                  {section.title ? (
                    <motion.div variants={rise} className="relative flex h-9 items-end pb-1.5">
                      <motion.span
                        {...label(firstOrder[sectionIndex])}
                        className={cn(
                          "whitespace-nowrap pl-3 font-medium text-[var(--nav-soft-4)]",
                          touch ? "text-[12px]" : "text-[11px]",
                        )}
                        aria-hidden
                      >
                        {section.title}
                      </motion.span>
                      <motion.span
                        initial={false}
                        animate={{ scaleX: folded ? 1 : 0, opacity: folded ? 1 : 0 }}
                        transition={reduced ? INSTANT : { duration: 0.25, ease: EASE }}
                        className="absolute left-3 top-1/2 h-px w-4 bg-[var(--nav-dash)]"
                        aria-hidden
                      />
                    </motion.div>
                  ) : null}
                  <ul className="flex flex-col gap-0.5">
                    {section.items.map((item, itemIndex) => {
                      const children = item.children;
                      const childIndex = children?.findIndex((c) => c.id === shown) ?? -1;
                      const active = item.id === shown || childIndex !== -1;
                      const expanded = !folded && openGroups.includes(item.id);
                      const marked = lens && active && !(childIndex !== -1 && expanded);
                      const order = firstOrder[sectionIndex] + itemIndex + 1;
                      const panelId = `${uid}-${item.id}`;
                      const Icon = item.icon;

                      return (
                        <motion.li key={item.id} variants={rise}>
                          <div
                            className={cn("relative", touch ? "h-11" : "h-10")}
                            onPointerEnter={(event: PointerEvent<HTMLDivElement>) => {
                              if (event.pointerType !== "touch")
                                pointAt(item.id, event.currentTarget);
                            }}
                            onFocus={(event) => {
                              if (event.target.matches(":focus-visible")) {
                                pointAt(item.id, event.currentTarget);
                              }
                            }}
                          >
                            <AnimatePresence>
                              {hovered === item.id && !active && !lens ? (
                                <motion.span
                                  layoutId="hover"
                                  className="absolute inset-0 bg-[var(--nav-glide)]"
                                  style={{ borderRadius: 20 }}
                                  initial={{ opacity: 0 }}
                                  animate={{ opacity: 1 }}
                                  exit={{ opacity: 0 }}
                                  transition={PILL}
                                />
                              ) : null}
                            </AnimatePresence>
                            {active && !lens ? (
                              <motion.span
                                layoutId="active"
                                className="absolute inset-0 bg-[var(--nav-active)]"
                                style={{ borderRadius: 20 }}
                                transition={PILL}
                              />
                            ) : null}
                            <RowAction
                              href={children ? undefined : item.href}
                              onSelect={(event) => {
                                if (children) selectGroup(item.id);
                                else if (item.href) pick(item.id, event);
                                else onNavigate?.(item.id);
                              }}
                              // Odjava nije stranica: na nju oznaka ne može da se prevuče.
                              data-glass-option={lens && (children || item.href) ? "" : undefined}
                              aria-current={item.id === value ? "page" : undefined}
                              aria-expanded={children ? expanded : undefined}
                              aria-controls={children ? panelId : undefined}
                              className={cn(
                                "relative flex w-full items-center overflow-hidden rounded-xl text-left font-medium transition-colors",
                                touch ? "h-11 text-[15px]" : "h-10 text-[13px]",
                                active
                                  ? "text-[var(--nav-strong)]"
                                  : "text-[var(--nav-soft-1)] hover:text-[var(--nav-strong)]",
                                FOCUS_RING,
                              )}
                            >
                              {marked ? <NavMark /> : null}
                              <span className="relative flex h-10 w-10 shrink-0 items-center justify-center">
                                <Icon playing={hovered === item.id && !reduced} />
                                {item.count ? (
                                  <motion.span
                                    initial={false}
                                    animate={{ scale: folded ? 1 : 0, opacity: folded ? 1 : 0 }}
                                    transition={reduced ? INSTANT : PILL}
                                    className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-[var(--nav-ink)] shadow-[0_0_0_2px_var(--nav-bg)]"
                                    aria-hidden
                                  />
                                ) : null}
                              </span>
                              <motion.span
                                {...label(order)}
                                className="flex min-w-0 flex-1 items-center gap-2 pl-1 pr-3"
                              >
                                <span className="flex-1 truncate">{item.label}</span>
                                {item.isNew ? (
                                  <span className="rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                                    {labels.isNew}
                                  </span>
                                ) : null}
                                {item.count ? (
                                  <span className="rounded-full bg-[var(--nav-chip)] px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-[var(--nav-text)]">
                                    {item.count}
                                  </span>
                                ) : null}
                                {children ? (
                                  <motion.span
                                    initial={false}
                                    animate={{ rotate: expanded ? 180 : 0 }}
                                    transition={reduced ? INSTANT : { duration: 0.3, ease: EASE }}
                                  >
                                    <ChevronDown size={15} strokeWidth={2} aria-hidden />
                                  </motion.span>
                                ) : null}
                              </motion.span>
                            </RowAction>
                          </div>

                          {children ? (
                            <motion.div
                              id={panelId}
                              inert={!expanded}
                              initial={false}
                              animate={{ height: expanded ? "auto" : 0, opacity: expanded ? 1 : 0 }}
                              transition={reduced ? INSTANT : { duration: 0.3, ease: EASE }}
                              className="overflow-hidden"
                            >
                              <ul className="relative py-1 pl-11">
                                <motion.span
                                  initial={false}
                                  animate={{ scaleY: expanded ? 1 : 0 }}
                                  transition={reduced ? INSTANT : { duration: 0.4, ease: EASE }}
                                  className="absolute bottom-2 left-5 top-1 w-px origin-top bg-[var(--nav-dot)]"
                                  aria-hidden
                                />
                                {childIndex !== -1 ? (
                                  <motion.span
                                    initial={false}
                                    animate={{ y: childIndex * childHeight }}
                                    transition={reduced ? INSTANT : PILL}
                                    className={cn(
                                      "absolute left-[19px] h-4 w-[3px] rounded-full bg-[var(--nav-ink)]",
                                      touch ? "top-[18px]" : "top-[13px]",
                                    )}
                                    aria-hidden
                                  />
                                ) : null}
                                {children.map((child) => (
                                  <li key={child.id} style={{ height: childHeight }}>
                                    <RowAction
                                      href={child.href}
                                      onSelect={(event) => pick(child.id, event)}
                                      data-glass-option={lens && expanded ? "" : undefined}
                                      aria-current={child.id === value ? "page" : undefined}
                                      className={cn(
                                        "relative flex h-full w-full items-center truncate whitespace-nowrap rounded-xl px-2 text-left transition-colors hover:text-[var(--nav-strong)]",
                                        touch ? "text-[15px]" : "text-[13px]",
                                        child.id === shown
                                          ? "font-medium text-[var(--nav-strong)]"
                                          : "text-[var(--nav-soft-2)]",
                                        FOCUS_RING,
                                      )}
                                    >
                                      {lens && expanded && child.id === shown ? <NavMark /> : null}
                                      <span className="relative truncate">{child.label}</span>
                                    </RowAction>
                                  </li>
                                ))}
                              </ul>
                            </motion.div>
                          ) : null}
                        </motion.li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </LensTrack>
          </motion.nav>
        </LayoutGroup>

        {/* Nalog */}
        {account ? (
          <motion.div
            variants={rise}
            className="relative flex h-14 shrink-0 items-end before:absolute before:inset-x-1 before:top-1.5 before:h-px before:bg-[var(--nav-branch)]"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center">
              <Avatar account={account} />
            </span>
            <motion.div
              {...label(lastOrder)}
              inert={folded}
              className="flex h-10 min-w-0 flex-1 items-center gap-1 pl-1"
            >
              <span className="min-w-0 flex-1 leading-tight">
                <span
                  className={cn(
                    "block truncate font-medium text-[var(--nav-strong)]",
                    touch ? "text-[14px]" : "text-[13px]",
                  )}
                >
                  {account.name}
                </span>
                {account.email ? (
                  <span
                    className={cn(
                      "block truncate text-[var(--nav-soft-3)]",
                      touch ? "text-[12px]" : "text-[11px]",
                    )}
                    title={account.email}
                  >
                    {account.email}
                  </span>
                ) : null}
              </span>
              {account.settingsHref ? (
                <Link
                  href={account.settingsHref}
                  onClick={() => onNavigate?.("settings")}
                  onPointerEnter={() => setGearHovered(true)}
                  onPointerLeave={() => setGearHovered(false)}
                  aria-label={labels.settings}
                  className={cn(
                    "flex shrink-0 items-center justify-center rounded-xl text-[var(--nav-soft-3)] transition-colors hover:bg-[var(--nav-hover)] hover:text-[var(--nav-strong)]",
                    touch ? "h-11 w-11" : "h-9 w-9",
                    FOCUS_RING,
                  )}
                >
                  <SettingsIcon playing={gearHovered && !reduced} />
                </Link>
              ) : null}
            </motion.div>
          </motion.div>
        ) : null}
      </motion.div>

      {/* Jedan oblačić koji prati red pod pokazivačem */}
      <AnimatePresence>
        {tipItem && tip ? (
          <motion.div
            key="tip"
            aria-hidden
            initial={{ opacity: 0, x: -6, y: tip.y }}
            animate={{ opacity: 1, x: 0, y: tip.y }}
            exit={{ opacity: 0, x: -6 }}
            transition={reduced ? INSTANT : { type: "spring", stiffness: 520, damping: 34 }}
            className="pointer-events-none absolute left-full top-0 z-10 ml-2.5"
          >
            <div className="-translate-y-1/2 whitespace-nowrap rounded-xl bg-[var(--nav-ink)] px-3 py-2 shadow-[0_8px_20px_-8px_rgba(20,23,31,0.5)]">
              <p className="text-[12px] font-medium text-[var(--nav-ink-fg)]">{tipItem.label}</p>
              {tipItem.note ? (
                <p className="mt-0.5 text-[11px] text-[var(--nav-ink-soft)]">{tipItem.note}</p>
              ) : null}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </motion.div>
  );
}
