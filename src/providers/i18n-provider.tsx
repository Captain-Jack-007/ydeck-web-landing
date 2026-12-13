"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { DEFAULT_LOCALE, isLocale, type Locale } from "@/src/i18n/locales";
import { translator, type Translate, type TranslateMessage, type TranslatePlural } from "@/src/i18n/translate";
import { useAccount } from "@/src/providers/account-provider";

/**
 * The console's language.
 *
 * It follows the person's `preferredLanguage` on their profile, so it is the
 * same on every device they sign in on. Choosing a language in the account menu
 * saves it there. Until the profile has loaded, and for a visitor who is not
 * signed in, the last choice made in this browser is used, so the page does not
 * flash from English to Russian on every load.
 *
 * A profile language the console is not written in (Chinese) leaves it in
 * English rather than guessing.
 */

const STORAGE_KEY = "ydeck.console.locale";

type I18nValue = { locale: Locale; t: Translate; tn: TranslatePlural; tm: TranslateMessage; setLocale: (locale: Locale) => void };

const fallback = translator(DEFAULT_LOCALE);
const I18nContext = createContext<I18nValue>({ ...fallback, setLocale: () => {} });

function storedLocale(): Locale | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return isLocale(value) ? value : null;
  } catch {
    return null;
  }
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const { profile, saveProfile } = useAccount();
  // English on the server and on the first client render, so the two agree;
  // the stored choice is applied right after, before the profile arrives.
  const [locale, setLocaleState] = useState<Locale>(DEFAULT_LOCALE);

  useEffect(() => {
    const stored = storedLocale();
    if (stored) setLocaleState(stored);
  }, []);

  useEffect(() => {
    if (!isLocale(profile?.preferredLanguage)) return;
    setLocaleState(profile.preferredLanguage);
    try { window.localStorage.setItem(STORAGE_KEY, profile.preferredLanguage); } catch { /* private mode */ }
  }, [profile?.preferredLanguage]);

  useEffect(() => { document.documentElement.lang = locale; }, [locale]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    try { window.localStorage.setItem(STORAGE_KEY, next); } catch { /* private mode */ }
    // Saved to the profile so the choice follows the person. If that fails the
    // console still changed language here; it will ask again next time.
    void saveProfile({ preferredLanguage: next }).catch(() => {});
  }, [saveProfile]);

  const value = useMemo<I18nValue>(() => ({ ...translator(locale), setLocale }), [locale, setLocale]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  return useContext(I18nContext);
}
