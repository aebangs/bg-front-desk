import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  getLanguageDirection,
  isSupportedLanguage,
  LanguageCode,
  SUPPORTED_LANGUAGES,
  translate,
  translateStatusLabel,
  TranslationKey,
} from './translations';

export const LANG_STORAGE_KEY = 'bg_front_desk_lang_v1';

export function loadInitialLanguage(): LanguageCode {
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (isSupportedLanguage(saved)) return saved;
    const browserLang = navigator.language?.slice(0, 2).toLowerCase();
    if (isSupportedLanguage(browserLang)) return browserLang;
  } catch {
    // Ignore storage/navigator access errors
  }
  return 'en';
}

interface I18nContextValue {
  language: LanguageCode;
  dir: 'ltr' | 'rtl';
  isRtl: boolean;
  setLanguage: (code: LanguageCode) => void;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
  tStatus: (status: string, autoCheckedOut?: boolean) => string;
  languages: typeof SUPPORTED_LANGUAGES;
}

const I18nContext = createContext<I18nContextValue | null>(null);

interface I18nProviderProps {
  children: ReactNode;
  language?: LanguageCode;
  onLanguageChange?: (code: LanguageCode) => void;
}

export function I18nProvider({ children, language: controlledLang, onLanguageChange }: I18nProviderProps) {
  const [internalLang, setInternalLang] = useState<LanguageCode>(loadInitialLanguage);
  const language = controlledLang ?? internalLang;
  const dir = getLanguageDirection(language);

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = dir;
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, language);
    } catch {
      // Ignore storage errors
    }
  }, [language, dir]);

  const setLanguage = useCallback(
    (code: LanguageCode) => {
      if (controlledLang === undefined) {
        setInternalLang(code);
      }
      onLanguageChange?.(code);
    },
    [controlledLang, onLanguageChange]
  );

  const t = useCallback(
    (key: TranslationKey, vars?: Record<string, string | number>) => translate(language, key, vars),
    [language]
  );

  const tStatus = useCallback(
    (status: string, autoCheckedOut?: boolean) =>
      translateStatusLabel(language, status, autoCheckedOut),
    [language]
  );

  const value = useMemo<I18nContextValue>(
    () => ({
      language,
      dir,
      isRtl: dir === 'rtl',
      setLanguage,
      t,
      tStatus,
      languages: SUPPORTED_LANGUAGES,
    }),
    [language, dir, setLanguage, t, tStatus]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within an I18nProvider');
  }
  return ctx;
}
