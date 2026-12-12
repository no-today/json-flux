import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_LOCALE,
  LEGACY_LOCALE_STORAGE_KEYS,
  LOCALE_STORAGE_KEY,
  normalizeLocale,
  TRANSLATIONS,
  type Locale,
  type TranslationDictionary,
} from './translations';

interface I18nContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  t: TranslationDictionary;
}

const I18nContext = createContext<I18nContextValue>({
  locale: DEFAULT_LOCALE,
  setLocale: () => {},
  t: TRANSLATIONS[DEFAULT_LOCALE],
});

function loadStoredLocale(): Locale {
  try {
    const saved =
      window.localStorage.getItem(LOCALE_STORAGE_KEY) ??
      LEGACY_LOCALE_STORAGE_KEYS.map((k) => window.localStorage.getItem(k)).find(Boolean);
    if (saved) {
      return normalizeLocale(saved);
    }
  } catch {
    // Fall back to default English
  }
  return DEFAULT_LOCALE;
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string) {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(() => loadStoredLocale());

  const setLocale = useCallback((next: Locale) => {
    const normalized = normalizeLocale(next);
    setLocaleState(normalized);
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, normalized);
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    const dict = TRANSLATIONS[locale];
    const canonicalUrl = 'https://jsonflux.notoday.dev/';

    document.documentElement.lang = locale === 'zh' ? 'zh-CN' : 'en';
    document.title = dict.docTitle;

    upsertCanonical(canonicalUrl);
    upsertMeta('name', 'description', dict.docDescription);
    upsertMeta('property', 'og:title', dict.docTitle);
    upsertMeta('property', 'og:description', dict.docDescription);
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('property', 'og:locale', locale === 'zh' ? 'zh_CN' : 'en_US');
    upsertMeta('name', 'twitter:title', dict.docTitle);
    upsertMeta('name', 'twitter:description', dict.docDescription);
  }, [locale]);

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      setLocale,
      t: TRANSLATIONS[locale],
    }),
    [locale, setLocale]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
