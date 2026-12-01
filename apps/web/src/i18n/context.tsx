'use client';

import * as React from 'react';
import { enMessages } from './en';
import { kmMessages } from './km';
import type { Locale, WebMessages } from './types';

const LOCALE_STORAGE_KEY = 'cvb_locale';

interface I18nContextValue {
  locale: Locale;
  messages: WebMessages;
  setLocale: (next: Locale) => void;
}

const I18nContext = React.createContext<I18nContextValue>({
  locale: 'en',
  messages: enMessages,
  setLocale: () => undefined,
});

const dictionaries: Record<Locale, WebMessages> = {
  en: enMessages,
  km: kmMessages,
};

/** Provides persisted English/Khmer UI dictionary and syncs document lang attributes. */
export function I18nProvider({ children }: { children: React.ReactNode }): React.JSX.Element {
  const [locale, setLocaleState] = React.useState<Locale>('en');

  React.useEffect(() => {
    const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (saved === 'en' || saved === 'km') {
      setLocaleState(saved);
    }
  }, []);

  React.useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dataset.locale = locale;
  }, [locale]);

  const setLocale = React.useCallback((next: Locale) => {
    setLocaleState(next);
    window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
  }, []);

  const value = React.useMemo<I18nContextValue>(
    () => ({
      locale,
      messages: dictionaries[locale],
      setLocale,
    }),
    [locale, setLocale],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

/** Returns current locale, dictionary, and locale switcher callback. */
export function useI18n(): I18nContextValue {
  return React.useContext(I18nContext);
}
