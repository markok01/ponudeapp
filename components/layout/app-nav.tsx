"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { toast } from "sonner";
import { EyeTracker } from "@/components/eye-tracker";
import {
  SidebarNav,
  type SidebarNavAccount,
  type SidebarNavSection,
} from "@/components/sidebar-nav";
import {
  CustomersIcon,
  HomeIcon,
  LogoutIcon,
  ProductsIcon,
  QuotesIcon,
  SettingsIcon,
  UploadIcon,
} from "@/components/sidebar-nav-icons";
import { forgetShared, sharedGet } from "@/lib/client-api";
import { useMenuSwipe } from "@/hooks/use-menu-swipe";
import { useTranslations } from "@/lib/i18n/locale-provider";
import { forgetKeptDrafts } from "@/lib/quote-draft";
import { cn } from "@/lib/utils";

const FOLDED_KEY = "ponudeapp-nav-folded";
const FOLDED_EVENT = "ponudeapp-nav-folded-change";
const DESKTOP_QUERY = "(min-width: 1024px)";
const PHONE_QUERY = "(max-width: 639.98px)";
const LOGOUT_ID = "logout";

const APP_ROOTS = [
  "/app",
  "/products",
  "/upload",
  "/customers",
  "/quotes",
  "/settings",
];

type NavMode = "none" | "pinned" | "drawer";

/** Nova/izmena ponude: na računaru uvek sklopljen meni, na manjem ekranu fioka. Na telefonu je fioka svuda. */
function navMode(pathname: string): NavMode {
  if (pathname === "/quotes/new" || /^\/quotes\/[^/]+\/edit$/.test(pathname)) return "drawer";
  return APP_ROOTS.some((root) => pathname === root || pathname.startsWith(`${root}/`))
    ? "pinned"
    : "none";
}

function activePage(pathname: string): string {
  if (pathname === "/quotes/new") return pathname;
  return APP_ROOTS.find((root) => pathname === root || pathname.startsWith(`${root}/`)) ?? "";
}

function subscribeFolded(onChange: () => void) {
  window.addEventListener(FOLDED_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(FOLDED_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function watchQuery(query: string) {
  return (onChange: () => void) => {
    const mq = window.matchMedia(query);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  };
}

const subscribeDesktop = watchQuery(DESKTOP_QUERY);
const subscribePhone = watchQuery(PHONE_QUERY);

function readFolded() {
  try {
    return localStorage.getItem(FOLDED_KEY) === "1";
  } catch {
    return false;
  }
}

type AppNavContextValue = {
  folded: boolean;
  drawerOpen: boolean;
  openDrawer: () => void;
};

const AppNavContext = createContext<AppNavContextValue>({
  folded: false,
  drawerOpen: false,
  openDrawer: () => {},
});

export function useAppNav() {
  return useContext(AppNavContext);
}

/** Drži meni montiran između stranica, da oznaka klizi umesto da se crta iznova. */
export function AppNavProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const mode = navMode(pathname);
  const isDesktop = useSyncExternalStore(
    subscribeDesktop,
    () => window.matchMedia(DESKTOP_QUERY).matches,
    () => true,
  );
  const isPhone = useSyncExternalStore(
    subscribePhone,
    () => window.matchMedia(PHONE_QUERY).matches,
    () => false,
  );
  const folded = useSyncExternalStore(subscribeFolded, readFolded, () => false);
  // Meni otvoren preko sadržaja važi samo za stranicu na kojoj je otvoren.
  const [overlayPath, setOverlayPath] = useState<string | null>(null);
  const overlayOpen = overlayPath === pathname && (mode === "drawer" || !isDesktop);

  const closeOverlay = useCallback(() => setOverlayPath(null), []);
  const openDrawer = useCallback(() => setOverlayPath(pathname), [pathname]);

  const setFolded = useCallback(
    (next: boolean) => {
      if (mode === "drawer" || !isDesktop) {
        setOverlayPath(next ? null : pathname);
        return;
      }
      try {
        localStorage.setItem(FOLDED_KEY, next ? "1" : "0");
      } catch {
        /* privatni režim — izbor se ne pamti */
      }
      window.dispatchEvent(new Event(FOLDED_EVENT));
    },
    [mode, isDesktop, pathname],
  );

  const context = useMemo(
    () => ({ folded, drawerOpen: overlayOpen, openDrawer }),
    [folded, overlayOpen, openDrawer],
  );

  return (
    <AppNavContext.Provider value={context}>
      {mode === "none" ? null : (
        <AppNav
          mode={mode}
          pathname={pathname}
          rail={mode === "drawer" && isDesktop}
          phone={isPhone}
          folded={isPhone ? false : mode === "drawer" ? isDesktop && !overlayOpen : isDesktop ? folded : !overlayOpen}
          overlayOpen={overlayOpen}
          onFoldedChange={setFolded}
          onOpen={openDrawer}
          onClose={closeOverlay}
        />
      )}
      {children}
    </AppNavContext.Provider>
  );
}

function AppNav({
  mode,
  pathname,
  rail,
  phone,
  folded,
  overlayOpen,
  onFoldedChange,
  onOpen,
  onClose,
}: {
  mode: Exclude<NavMode, "none">;
  pathname: string;
  /** Stalno sklopljen; otvara se preko sadržaja i ne pamti se. */
  rail: boolean;
  phone: boolean;
  folded: boolean;
  overlayOpen: boolean;
  onFoldedChange: (folded: boolean) => void;
  onOpen: () => void;
  onClose: () => void;
}) {
  const router = useRouter();
  const t = useTranslations();
  const [authEnabled, setAuthEnabled] = useState(false);
  const [email, setEmail] = useState<string | null>(null);
  const [isStaff, setIsStaff] = useState(true);
  const drawer = phone || (mode === "drawer" && !rail);
  const panelRef = useRef<HTMLDivElement>(null);
  const shadeRef = useRef<HTMLDivElement>(null);
  useMenuSwipe({ enabled: drawer, open: overlayOpen, panel: panelRef, shade: shadeRef, onOpen, onClose });

  useEffect(() => {
    let cancelled = false;
    sharedGet<{ authEnabled?: boolean; user?: { role?: string; email?: string } | null }>(
      "/api/auth/me",
    )
      .then(({ ok, data }) => {
        if (!ok || !data || cancelled) return;
        const role = data.user?.role;
        setAuthEnabled(Boolean(data.authEnabled));
        setEmail(data.user?.email ?? null);
        setIsStaff(!data.authEnabled || role === "admin" || role === "owner");
      })
      .catch(() => {
        /* mreža — zadrži poslednje poznato stanje */
      });
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  useEffect(() => {
    if (!overlayOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [overlayOpen, onClose]);

  const sections = useMemo<SidebarNavSection[]>(
    () => [
      {
        id: "sales",
        title: t("nav.sectionSales"),
        items: [
          { id: "/app", href: "/app", label: t("nav.home"), icon: HomeIcon, note: t("nav.homeNote") },
          {
            id: "quotes-group",
            label: t("nav.quotes"),
            icon: QuotesIcon,
            note: t("nav.quotesNote"),
            children: [
              { id: "/quotes", href: "/quotes", label: t("nav.allQuotes"), },
              { id: "/quotes/new", href: "/quotes/new", label: t("nav.newQuote"), },
            ],
          },
          {
            id: "/customers",
            href: "/customers",
            label: t("nav.customers"),
            icon: CustomersIcon,
            note: t("nav.customersNote"),
          },
        ],
      },
      {
        id: "catalog",
        title: t("common.catalog"),
        items: [
          {
            id: "/products",
            href: "/products",
            label: t("nav.products"),
            icon: ProductsIcon,
            note: t("nav.productsNote"),
          },
          ...(isStaff
            ? [
                {
                  id: "/upload",
                  href: "/upload",
                  label: t("nav.upload"),
                  icon: UploadIcon,
                  note: t("nav.uploadNote"),
                },
              ]
            : []),
        ],
      },
      {
        id: "account",
        title: t("nav.sectionAccount"),
        items: [
          {
            id: "/settings",
            href: "/settings",
            label: t("nav.settings"),
            icon: SettingsIcon,
            note: t("nav.settingsNote"),
          },
          ...(authEnabled ? [{ id: LOGOUT_ID, label: t("nav.logout"), icon: LogoutIcon }] : []),
        ],
      },
    ],
    [t, isStaff, authEnabled],
  );

  const account: SidebarNavAccount | undefined = email
    ? { name: email.split("@")[0], email, settingsHref: "/settings" }
    : undefined;

  async function logout() {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      toast.error(t("common.error"));
      return;
    }
    forgetShared();
    forgetKeptDrafts();
    router.push("/login");
    router.refresh();
  }

  function handleNavigate(id: string) {
    onClose();
    if (id === LOGOUT_ID) void logout();
  }

  return (
    <>
      <div
        ref={shadeRef}
        aria-hidden
        className="app-overlay app-overlay-drawer fixed inset-0 z-30 bg-black/25 dark:bg-black/60"
        data-open={overlayOpen}
        onClick={onClose}
      />
      <div
        ref={panelRef}
        className={cn(
          "app-sidebar fixed z-40",
          rail
            ? "inset-y-3 left-3 max-lg:hidden"
            : mode === "drawer"
              ? "app-nav-drawer"
              : "app-nav-pinned",
        )}
        data-open={overlayOpen}
        inert={drawer && !overlayOpen}
      >
        <SidebarNav
          sections={sections}
          value={activePage(pathname)}
          onNavigate={handleNavigate}
          touch={phone}
          folded={folded}
          onFoldedChange={onFoldedChange}
          brand={t("common.appName")}
          logo={
            <EyeTracker
              size={36}
              eyeScale={1.45}
              // Meni je u uglu, pa oči stalno gledaju ukoso; sa više od ovoga izlaze preko ivice.
              follow={36}
              within="body"
              label={t("common.appName")}
              lines={[1, 2, 3, 4, 5, 6, 7, 8].map((n) => t(`eyes.line${n}`))}
              moodLines={{
                annoyed: [t("eyes.annoyed1"), t("eyes.annoyed2")],
                angry: [t("eyes.angry1"), t("eyes.angry2")],
                crying: [t("eyes.crying1"), t("eyes.crying2")],
                forgiving: [t("eyes.forgiving")],
              }}
            />
          }
          account={account}
          labels={{
            nav: t("nav.mainMenu"),
            fold: t("nav.closeMenu"),
            expand: t("nav.openMenu"),
            isNew: t("nav.isNew"),
            settings: t("nav.settings"),
          }}
        />
      </div>
    </>
  );
}
