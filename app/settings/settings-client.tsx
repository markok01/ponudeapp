"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useSearchParams } from "next/navigation";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { AppSection } from "@/components/settings/app-section";
import { CompanySection, pickCompany, type Company } from "@/components/settings/company-section";
import { DataSection } from "@/components/settings/data-section";
import { LookSection, type CatalogTheme } from "@/components/settings/look-section";
import { PeopleSection } from "@/components/settings/people-section";
import { QuotePreview, type PreviewSpot } from "@/components/settings/quote-preview";
import { useTeam } from "@/components/settings/use-team";
import { StatusMark } from "@/components/ui/status-mark";
import { useIsAdmin } from "@/hooks/use-is-admin";
import { sharedGet } from "@/lib/client-api";
import { fetchAppSettings } from "@/lib/app-settings";
import { normalizeCatalogColors, resolveCatalogTheme } from "@/lib/catalog-theme";
import { normalizeCurrency, type Currency } from "@/lib/currency";
import { useLocale } from "@/lib/i18n/locale-provider";
import type { AppSettings } from "@/types";
import { cn } from "@/lib/utils";

const PRESET_LABELS = {
  default: "settings.catalogThemeDefault",
  silbo: "settings.catalogThemeSilbo",
  custom: "settings.catalogThemeCustom",
} as const;

export default function SettingsClient() {
  const { t } = useLocale();
  const access = useIsAdmin();
  const [settings, setSettings] = useState<AppSettings | null>(null);

  useEffect(() => {
    void fetchAppSettings().then(setSettings);
  }, []);

  if (!settings || access === "loading") {
    return (
      <DashboardShell title={t("settings.title")}>
        <div className="flex justify-center py-20 text-muted-foreground">
          <StatusMark status="running" size={20} label={t("common.loading")} />
        </div>
      </DashboardShell>
    );
  }
  return <SettingsView initial={settings} isAdmin={access === "admin"} />;
}

function SettingsView({ initial, isAdmin }: { initial: AppSettings; isAdmin: boolean }) {
  const { locale, t } = useLocale();
  const params = useSearchParams();
  const navRef = useRef<HTMLElement>(null);

  // Nesačuvane izmene stoje ovde, da prelazak u drugu celinu ne bi obrisao upisano.
  const [company, setCompany] = useState<Company>(() => pickCompany(initial));
  const [savedCompany, setSavedCompany] = useState(company);
  const [logo, setLogo] = useState(initial.logoDataUrl);
  const [stamp, setStamp] = useState(initial.stampDataUrl);
  const [theme, setTheme] = useState<CatalogTheme>(() => ({
    preset: initial.catalogThemePreset,
    colors: normalizeCatalogColors(initial.catalogColors),
  }));
  const [savedTheme, setSavedTheme] = useState(theme);
  const [currency, setCurrency] = useState<Currency>(() => normalizeCurrency(initial.currency));
  const [membersCanLock, setMembersCanLock] = useState(initial.membersCanLockQuotes);
  const [mark, setMark] = useState<{ on: string; spot: PreviewSpot | null } | null>(null);
  const team = useTeam(isAdmin);
  const plan = usePlanLabel();

  const sections = [
    ...(isAdmin
      ? [{ id: "firma", label: t("settings.sectionCompany"), note: savedCompany.companyName }]
      : []),
    {
      id: "izgled",
      label: t("settings.sectionLook"),
      note: `${t(PRESET_LABELS[savedTheme.preset])}, ${currency}`,
    },
    ...(isAdmin
      ? [
          {
            id: "korisnici",
            label: t("settings.sectionPeople"),
            note: team.loading
              ? ""
              : [
                  t("settings.peopleCount", { count: team.users.length }),
                  team.invites.length
                    ? t("settings.peopleInvites", { count: team.invites.length })
                    : null,
                ]
                  .filter(Boolean)
                  .join(", "),
          },
        ]
      : []),
    {
      id: "aplikacija",
      label: t("settings.sectionApp"),
      note: t(locale === "en" ? "settings.languageEn" : "settings.languageSr"),
    },
    { id: "podaci", label: t("settings.sectionData"), note: plan ?? "" },
  ];
  const wanted = params.get("deo");
  const at = Math.max(
    0,
    sections.findIndex((section) => section.id === wanted),
  );
  const active = sections[at].id;
  const markSpot = (spot: PreviewSpot | null) => setMark({ on: active, spot });
  const hasPreview = active === "firma" || active === "izgled";

  useEffect(() => {
    // Na uskom ekranu izabrano dugme mora ceo da stane u red.
    const nav = navRef.current;
    const item = nav?.querySelector<HTMLElement>("[aria-current]");
    if (!nav || !item || nav.scrollWidth <= nav.clientWidth) return;
    nav.scrollTo({ left: item.offsetLeft - (nav.clientWidth - item.offsetWidth) / 2 });
  }, [active]);

  return (
    <DashboardShell title={t("settings.title")}>
      <div
        className={cn(
          "flex flex-col gap-3",
          hasPreview &&
            "xl:grid xl:grid-cols-[minmax(0,1fr)_340px] min-[87.5rem]:grid-cols-[minmax(0,1fr)_452px]",
        )}
      >
        <div className="contents xl:flex xl:min-h-[660px] xl:rounded-[20px] xl:border xl:border-border xl:bg-card xl:shadow-[var(--shadow-card)]">
          <nav
            ref={navRef}
            aria-label={t("settings.sectionsLabel")}
            className="set-nav order-1"
            style={{ "--at": at } as CSSProperties}
          >
            <span aria-hidden className="set-nav__mark" />
            {sections.map((section, index) => (
              <button
                key={section.id}
                type="button"
                className="set-nav__item"
                aria-current={index === at ? "page" : undefined}
                onClick={() => {
                  if (index !== at) window.history.pushState(null, "", `?deo=${section.id}`);
                }}
              >
                {section.label}
                <span className="set-nav__note">{section.note || "\u00a0"}</span>
              </button>
            ))}
          </nav>
          <div className="@container order-3 flex min-w-0 flex-1 flex-col rounded-[20px] border border-border bg-card p-4 shadow-[var(--shadow-card)] sm:px-6 sm:py-5 xl:rounded-none xl:border-0 xl:bg-transparent xl:shadow-none">
            <div key={active} className="set-body flex flex-1 flex-col">
              {active === "firma" ? (
                <CompanySection
                  company={company}
                  onCompanyChange={setCompany}
                  saved={savedCompany}
                  onSaved={setSavedCompany}
                  logo={logo}
                  onLogoChange={setLogo}
                  stamp={stamp}
                  onStampChange={setStamp}
                  onMark={markSpot}
                />
              ) : active === "izgled" ? (
                <LookSection
                  theme={theme}
                  onThemeChange={setTheme}
                  saved={savedTheme}
                  onSaved={setSavedTheme}
                  currency={currency}
                  onCurrencyChange={setCurrency}
                  onMark={markSpot}
                />
              ) : active === "korisnici" ? (
                <PeopleSection
                  team={team}
                  membersCanLock={membersCanLock}
                  onMembersCanLockChange={setMembersCanLock}
                />
              ) : active === "aplikacija" ? (
                <AppSection />
              ) : (
                <DataSection plan={plan} />
              )}
            </div>
          </div>
        </div>
        {hasPreview ? (
          <div className="order-2 min-w-0">
            <QuotePreview
              {...company}
              logo={logo}
              stamp={stamp}
              colors={resolveCatalogTheme(theme.preset, theme.colors)}
              currency={currency}
              mark={mark?.on === active ? mark.spot : null}
              rest={active === "firma" ? "top" : "table"}
            />
          </div>
        ) : null}
      </div>
    </DashboardShell>
  );
}

/** „Trial, Još 9 dana trial-a“; null dok se ne zna ili ako pretplata ne odgovara. */
function usePlanLabel(): string | null {
  const { t } = useLocale();
  const [status, setStatus] = useState<{ plan: string; trialDaysLeft: number | null } | null>(null);

  useEffect(() => {
    sharedGet<{ plan: string; trialDaysLeft: number | null }>("/api/billing/status")
      .then(({ ok, data }) => {
        if (ok && data?.plan) setStatus(data);
      })
      .catch(() => undefined);
  }, []);

  if (!status) return null;
  return status.plan === "trial" && status.trialDaysLeft != null
    ? t("billing.trialDaysLeft", { count: status.trialDaysLeft })
    : t(`billing.plan.${status.plan}`);
}
