import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { Language } from '../../shared/types.js';
import type { LocalizedText } from '../../shared/types/common.js';
import { TRANSLATIONS, type TranslationKey } from './translations.js';

interface I18nContextValue {
  lang: Language;
  /** The person on this device picked a language: remember it. */
  chooseLang: (lang: Language) => void;
  /** The room's language, used until this device picks its own. A TV always follows it. */
  suggestLang: (lang: Language, always?: boolean) => void;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
  pick: (item: LocalizedText | undefined | null) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);
const isLang = (v: unknown): v is Language => v === 'zh' || v === 'en';

function savedChoice(): Language | null {
  try {
    const saved = localStorage.getItem('vt_lang');
    return isLang(saved) ? saved : null;
  } catch {
    return null;
  }
}

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [chosen, setChosen] = useState<Language | null>(savedChoice);
  const [suggested, setSuggested] = useState<Language>(() =>
    navigator.language.toLowerCase().startsWith('zh') ? 'zh' : 'en',
  );
  const [follows, setFollows] = useState(false);
  const lang = follows ? suggested : (chosen ?? suggested);

  useEffect(() => {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  }, [lang]);

  const chooseLang = useCallback((next: Language) => {
    setChosen(next);
    try {
      localStorage.setItem('vt_lang', next);
    } catch {
      // Not remembered in private mode
    }
  }, []);

  const suggestLang = useCallback((next: Language, always = false) => {
    setSuggested(next);
    setFollows(always);
  }, []);

  const value = useMemo<I18nContextValue>(
    () => ({
      lang,
      chooseLang,
      suggestLang,
      t: (key, vars) => {
        let text: string = TRANSLATIONS[lang][key];
        for (const [k, v] of Object.entries(vars ?? {})) text = text.replaceAll(`{${k}}`, String(v));
        return text;
      },
      pick: (item) => (item ? item[lang] : ''),
    }),
    [lang, chooseLang, suggestLang],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used within I18nProvider');
  return ctx;
}
