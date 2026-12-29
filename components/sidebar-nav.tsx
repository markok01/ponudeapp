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
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentType,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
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
  /** Ikona u donjoj traci na telefonu; bez nje se koristi ikona grupe. */
  icon?: ComponentType<NavIconProps>;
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
  /** true = donja traka, false = bočni meni, bez vrednosti = prema širini ekrana. */
  mobile?: boolean;
  brand?: string;
  logo?: ReactNode;
  account?: SidebarNavAccount;
  labels?: Partial<SidebarNavLabels>;
  className?: string;
};

const OPEN_WIDTH = 256;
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

const FOCUS_RING =
  "outline-none focus-visible:shadow-[inset_0_0_0_2px_var(--nav-ring)]";

const PHONE_QUERY = "(max-width: 639.98px)";

function subscribePhone(onChange: () => void) {
  const mq = window.matchMedia(PHONE_QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

export function SidebarNav(props: SidebarNavProps) {
  const isPhone = useSyncExternalStore(
    subscribePhone,
    () => window.matchMedia(PHONE_QUERY).matches,
    () => false,
  );
  const bar = props.mobile ?? isPhone;

  return (
    <MotionConfig reducedMotion="user">
      {bar ? (
        <BottomBar {...props} />
      ) : (
        <Rail
          {...props}
          // Pre hidratacije širina ekrana nije poznata, pa telefon ne sme da vidi bočni meni.
          className={cn(props.mobile === undefined && "max-sm:hidden", props.className)}
        />
      )}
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
  onSelect: () => void;
  children: ReactNode;
  className?: string;
  "aria-current"?: "page";
  "aria-expanded"?: boolean;
  "aria-controls"?: string;
  "aria-label"?: string;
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

function moveFocus(event: KeyboardEvent<HTMLElement>, horizontal: boolean) {
  const next = event.key === "ArrowDown" || (horizontal && event.key === "ArrowRight");
  const prev = event.key === "ArrowUp" || (horizontal && event.key === "ArrowLeft");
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
  defaultOpen = [],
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
  const [openGroups, setOpenGroups] = useState<string[]>(defaultOpen);
  const [hovered, setHovered] = useState<string | null>(null);
  const [tip, setTip] = useState<{ id: string; y: number } | null>(null);
  const [gearHovered, setGearHovered] = useState(false);
  const [entered, setEntered] = useState(false);

  const glide = reduced ? INSTANT : GLIDE;
  const tipItem =
    folded && tip
      ? sections.flatMap((s) => s.items).find((item) => item.id === tip.id)
      : undefined;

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
      setOpenGroups((open) => (open.includes(id) ? open : [...open, id]));
      return;
    }
    setOpenGroups((open) =>
      open.includes(id) ? open.filter((g) => g !== id) : [...open, id],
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
      animate={{ width: folded ? FOLDED_WIDTH : OPEN_WIDTH }}
      transition={glide}
      className={cn("relative h-full text-[var(--nav-text)] dark:[color-scheme:dark]", className)}
      data-folded={folded}
    >
      <motion.div
        // `animate`, ne `whileInView`: i redovi dodati kasnije (nalog, odjava) nasleđuju "shown".
        initial="hidden"
        animate={entered ? "shown" : "hidden"}
        onViewportEnter={() => setEntered(true)}
        viewport={{ once: true }}
        variants={{
          hidden: { opacity: 0 },
          shown: {
            opacity: 1,
            transition: { duration: 0.25, staggerChildren: 0.05, delayChildren: 0.05 },
          },
        }}
        className="absolute inset-0 flex flex-col overflow-hidden rounded-[20px] bg-[var(--nav-bg)] p-3 shadow-[var(--nav-shadow)]"
      >
        {/* Zaglavlje */}
        <motion.div variants={rise} className="relative z-10 shrink-0">
          <motion.div
            className="flex h-10 items-center"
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
              className="ml-2 truncate pr-11 text-[15px] font-semibold tracking-tight text-[var(--nav-strong)]"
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
          animate={folded ? { x: 0, y: 44 } : { x: OPEN_WIDTH - 24 - 40, y: 0 }}
          transition={glide}
          onClick={() => setFolded(!folded)}
          aria-label={folded ? labels.expand : labels.fold}
          aria-expanded={!folded}
          className={cn(
            "absolute left-3 top-3 z-20 flex h-10 w-10 items-center justify-center rounded-xl text-[var(--nav-soft-3)] transition-colors hover:bg-[var(--nav-hover)] hover:text-[var(--nav-strong)]",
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
            onKeyDown={(event) => moveFocus(event, false)}
            onPointerLeave={leave}
            onBlur={leave}
            onScroll={() => setTip(null)}
            className="-mx-3 mt-2 min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-3 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {sections.map((section, sectionIndex) => (
              <div key={section.id} role="group" aria-label={section.title}>
                {section.title ? (
                  <motion.div variants={rise} className="relative flex h-9 items-end pb-1.5">
                    <motion.span
                      {...label(firstOrder[sectionIndex])}
                      className="whitespace-nowrap pl-3 text-[11px] font-medium text-[var(--nav-soft-4)]"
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
                    const childIndex = children?.findIndex((c) => c.id === value) ?? -1;
                    const active = item.id === value || childIndex !== -1;
                    const expanded = !folded && openGroups.includes(item.id);
                    const order = firstOrder[sectionIndex] + itemIndex + 1;
                    const panelId = `${uid}-${item.id}`;
                    const Icon = item.icon;

                    return (
                      <motion.li key={item.id} variants={rise}>
                        <div
                          className="relative h-10"
                          onPointerEnter={(event: PointerEvent<HTMLDivElement>) => {
                            if (event.pointerType !== "touch") pointAt(item.id, event.currentTarget);
                          }}
                          onFocus={(event) => {
                            if (event.target.matches(":focus-visible")) {
                              pointAt(item.id, event.currentTarget);
                            }
                          }}
                        >
                          <AnimatePresence>
                            {hovered === item.id && !active ? (
                              <motion.span
                                layoutId="hover"
                                className="absolute inset-0 bg-[var(--nav-glide)]"
                                style={{ borderRadius: 12 }}
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                transition={PILL}
                              />
                            ) : null}
                          </AnimatePresence>
                          {active ? (
                            <motion.span
                              layoutId="active"
                              className="absolute inset-0 bg-[var(--nav-active)]"
                              style={{ borderRadius: 12 }}
                              transition={PILL}
                            />
                          ) : null}
                          <RowAction
                            href={children ? undefined : item.href}
                            onSelect={() =>
                              children ? selectGroup(item.id) : onNavigate?.(item.id)
                            }
                            aria-current={item.id === value ? "page" : undefined}
                            aria-expanded={children ? expanded : undefined}
                            aria-controls={children ? panelId : undefined}
                            className={cn(
                              "relative flex h-10 w-full items-center overflow-hidden rounded-xl text-left text-[13px] font-medium transition-colors",
                              active ? "text-[var(--nav-strong)]" : "text-[var(--nav-soft-1)] hover:text-[var(--nav-strong)]",
                              FOCUS_RING,
                            )}
                          >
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
                                  animate={{ y: childIndex * 34 }}
                                  transition={reduced ? INSTANT : PILL}
                                  className="absolute left-[19px] top-[13px] h-4 w-[3px] rounded-full bg-[var(--nav-ink)]"
                                  aria-hidden
                                />
                              ) : null}
                              {children.map((child) => (
                                <li key={child.id} className="h-[34px]">
                                  <RowAction
                                    href={child.href}
                                    onSelect={() => onNavigate?.(child.id)}
                                    aria-current={child.id === value ? "page" : undefined}
                                    className={cn(
                                      "flex h-[34px] w-full items-center truncate whitespace-nowrap rounded-[10px] px-2 text-left text-[13px] transition-colors hover:text-[var(--nav-strong)]",
                                      child.id === value
                                        ? "font-medium text-[var(--nav-strong)]"
                                        : "text-[var(--nav-soft-2)]",
                                      FOCUS_RING,
                                    )}
                                  >
                                    {child.label}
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
                <span className="block truncate text-[13px] font-medium text-[var(--nav-strong)]">
                  {account.name}
                </span>
                {account.email ? (
                  <span className="block truncate text-[11px] text-[var(--nav-soft-3)]" title={account.email}>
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
                    "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[var(--nav-soft-3)] transition-colors hover:bg-[var(--nav-hover)] hover:text-[var(--nav-strong)]",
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
            <div className="-translate-y-1/2 whitespace-nowrap rounded-[10px] bg-[var(--nav-ink)] px-3 py-2 shadow-[0_8px_20px_-8px_rgba(20,23,31,0.5)]">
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

/* ─── Donja traka (telefon) ─── */

function BottomBar({ sections, value, onNavigate, labels: labelsProp, className }: SidebarNavProps) {
  const labels = { ...DEFAULT_LABELS, ...labelsProp };
  const reduced = useReducedMotion() ?? false;
  const uid = useId();
  const scrollRef = useRef<HTMLElement>(null);
  const [edges, setEdges] = useState({ start: false, end: false });

  const pages = sections.flatMap((section) =>
    section.items.flatMap((item) =>
      item.children
        ? item.children.map((child) => ({
            ...child,
            icon: child.icon ?? item.icon,
            count: undefined as number | undefined,
          }))
        : [{ id: item.id, label: item.label, href: item.href, icon: item.icon, count: item.count }],
    ),
  );

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const measure = () => {
      const start = el.scrollLeft > 4;
      const end = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
      setEdges((prev) => (prev.start === start && prev.end === end ? prev : { start, end }));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    el.addEventListener("scroll", measure, { passive: true });
    return () => {
      observer.disconnect();
      el.removeEventListener("scroll", measure);
    };
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    const current = el?.querySelector<HTMLElement>("[aria-current=page]");
    if (!el || !current) return;
    const box = el.getBoundingClientRect();
    const item = current.getBoundingClientRect();
    el.scrollBy({
      left: item.left + item.width / 2 - (box.left + box.width / 2),
      behavior: reduced ? "auto" : "smooth",
    });
  }, [value, reduced]);

  return (
    <motion.div
      layoutRoot
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.35, ease: EASE }}
      className={cn(
        "relative w-full bg-[var(--nav-bg)] pb-[env(safe-area-inset-bottom)] shadow-[var(--nav-bar-shadow)] dark:[color-scheme:dark]",
        className,
      )}
    >
      <LayoutGroup id={uid}>
        <motion.nav
          ref={scrollRef}
          layoutScroll
          aria-label={labels.nav}
          onKeyDown={(event) => moveFocus(event, true)}
          className="overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          <ul className="flex w-max min-w-full justify-between gap-0.5 px-2 py-1.5">
            {pages.map((page) => {
              const active = page.id === value;
              const Icon = page.icon;
              return (
                <li key={page.id} className="relative">
                  {active ? (
                    <motion.span
                      layoutId="active"
                      className="absolute inset-0 bg-[var(--nav-active)]"
                      style={{ borderRadius: 14 }}
                      transition={PILL}
                    />
                  ) : null}
                  <RowAction
                    href={page.href}
                    onSelect={() => onNavigate?.(page.id)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "relative flex h-[52px] min-w-[68px] flex-col items-center justify-center gap-1 whitespace-nowrap rounded-[14px] px-2.5 text-[11px] font-medium transition-colors",
                      active ? "text-[var(--nav-strong)]" : "text-[var(--nav-soft-2)]",
                      FOCUS_RING,
                    )}
                  >
                    <span className="relative flex">
                      <Icon playing={active && !reduced} />
                      {page.count ? (
                        <span className="absolute -right-2.5 -top-1.5 min-w-4 rounded-full bg-[var(--nav-ink)] px-1 text-center text-[9px] font-semibold leading-4 tabular-nums text-[var(--nav-ink-fg)]">
                          {page.count > 99 ? "99+" : page.count}
                        </span>
                      ) : null}
                    </span>
                    {page.label}
                  </RowAction>
                </li>
              );
            })}
          </ul>
        </motion.nav>
      </LayoutGroup>
      {(["start", "end"] as const).map((side) => (
        <span
          key={side}
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-y-0 w-9 from-[var(--nav-bg)] to-transparent transition-opacity duration-200",
            side === "start" ? "left-0 bg-gradient-to-r" : "right-0 bg-gradient-to-l",
            edges[side] ? "opacity-100" : "opacity-0",
          )}
        />
      ))}
    </motion.div>
  );
}
