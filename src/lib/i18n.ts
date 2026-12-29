import { baseURL } from "@/lib/url";

/** In the order the language switch shows them. */
export const LOCALES = ["en", "ko"] as const;
export type Locale = (typeof LOCALES)[number];

/** English pages have no prefix. Korean pages live under /ko. */
export const DEFAULT_LOCALE: Locale = "en";

export const LOCALE_NAMES: Record<Locale, string> = {
  ko: "한국어",
  en: "English",
};

/** Language names in English, for text the interface shows in English. */
export const LOCALE_ENGLISH_NAMES: Record<Locale, string> = {
  ko: "Korean",
  en: "English",
};

/** URLs of one page in each language it exists in. */
export type Alternates = Partial<Record<Locale, string>>;

/** Turns a site path such as "/blog" into the URL of that page in the given language. */
export function localizePath(path: string, locale: Locale): string {
  const prefix = locale === DEFAULT_LOCALE ? "" : `/${locale}`;
  if (path === "/") return `${baseURL}${prefix || "/"}`;
  return `${baseURL}${prefix}${path}`;
}

/** For a page that exists at the same path in every language. */
export function alternatesFor(path: string): Alternates {
  return Object.fromEntries(
    LOCALES.map((locale) => [locale, localizePath(path, locale)])
  );
}
