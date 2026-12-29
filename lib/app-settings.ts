import { defaultCurrencyForLocale, normalizeCurrency } from "@/lib/currency";
import {
  CATALOG_THEME_DEFAULT,
  isCatalogThemePreset,
  normalizeCatalogColors,
} from "@/lib/catalog-theme";
import { forgetShared, sharedGet } from "@/lib/client-api";
import { normalizeLocale } from "@/lib/i18n/types";
import type { AppSettings, CatalogColorPalette, CatalogThemePreset } from "@/types";

const STORAGE_KEY = "ponudeapp-settings";

const DEFAULTS: AppSettings = {
  logoDataUrl: null,
  companyName: "",
  taxId: "",
  address: "",
  phone: "",
  bankAccount: "",
  stampDataUrl: null,
  membersCanLockQuotes: false,
  locale: "sr",
  currency: defaultCurrencyForLocale("sr"),
  catalogThemePreset: "default",
  catalogColors: { ...CATALOG_THEME_DEFAULT },
};

function canUseStorage(): boolean {
  return typeof window !== "undefined" && typeof localStorage !== "undefined";
}

function parseCatalogTheme(parsed: Partial<AppSettings>): {
  catalogThemePreset: CatalogThemePreset;
  catalogColors: CatalogColorPalette;
} {
  const preset = isCatalogThemePreset(parsed.catalogThemePreset)
    ? parsed.catalogThemePreset
    : "default";
  return {
    catalogThemePreset: preset,
    catalogColors: normalizeCatalogColors(
      parsed.catalogColors,
      CATALOG_THEME_DEFAULT,
    ),
  };
}

export function getAppSettingsLocal(): AppSettings {
  if (!canUseStorage()) return { ...DEFAULTS, catalogColors: { ...CATALOG_THEME_DEFAULT } };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULTS, catalogColors: { ...CATALOG_THEME_DEFAULT } };
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    const locale = normalizeLocale(parsed.locale);
    const theme = parseCatalogTheme(parsed);
    return {
      logoDataUrl:
        typeof parsed.logoDataUrl === "string" ? parsed.logoDataUrl : null,
      companyName:
        typeof parsed.companyName === "string" ? parsed.companyName : "",
      taxId: typeof parsed.taxId === "string" ? parsed.taxId : "",
      address: typeof parsed.address === "string" ? parsed.address : "",
      phone: typeof parsed.phone === "string" ? parsed.phone : "",
      bankAccount: typeof parsed.bankAccount === "string" ? parsed.bankAccount : "",
      stampDataUrl:
        typeof parsed.stampDataUrl === "string" ? parsed.stampDataUrl : null,
      membersCanLockQuotes: parsed.membersCanLockQuotes === true,
      locale,
      currency:
        parsed.currency !== undefined
          ? normalizeCurrency(parsed.currency)
          : defaultCurrencyForLocale(locale),
      ...theme,
    };
  } catch {
    return { ...DEFAULTS, catalogColors: { ...CATALOG_THEME_DEFAULT } };
  }
}

export function saveAppSettingsLocal(patch: Partial<AppSettings>): AppSettings {
  const current = getAppSettingsLocal();
  const next: AppSettings = {
    ...current,
    ...patch,
    catalogColors: normalizeCatalogColors(
      patch.catalogColors ?? current.catalogColors,
      CATALOG_THEME_DEFAULT,
    ),
    catalogThemePreset: isCatalogThemePreset(patch.catalogThemePreset)
      ? patch.catalogThemePreset
      : current.catalogThemePreset,
  };
  if (canUseStorage()) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* puna memorija pregledača: važi ono što vrati server */
    }
  }
  return next;
}

export function clearAppLogoLocal(): AppSettings {
  return saveAppSettingsLocal({ logoDataUrl: null });
}

/** Učitava iz API-ja, kešira u localStorage. */
export async function fetchAppSettings(): Promise<AppSettings> {
  try {
    const { ok, data } = await sharedGet<AppSettings>("/api/settings");
    if (!ok || !data) return getAppSettingsLocal();
    saveAppSettingsLocal(data);
    return data;
  } catch {
    return getAppSettingsLocal();
  }
}

/** Čuva u API i localStorage. Ako server ne sačuva, vraća staro i javlja grešku. */
export async function persistAppSettings(
  patch: Partial<AppSettings>,
): Promise<AppSettings> {
  const before = getAppSettingsLocal();
  const local = saveAppSettingsLocal(patch);
  forgetShared("/api/settings");

  try {
    const res = await fetch("/api/settings", {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(local),
    });
    forgetShared("/api/settings");
    const data = (await res.json()) as AppSettings & { error?: string };
    if (!res.ok) throw new Error(data.error ?? "");
    saveAppSettingsLocal(data);
    return data;
  } catch (error) {
    saveAppSettingsLocal(before);
    throw error;
  }
}

// Backward-compatible aliases
export const getAppSettings = getAppSettingsLocal;
export const saveAppSettings = saveAppSettingsLocal;
export const clearAppLogo = clearAppLogoLocal;
