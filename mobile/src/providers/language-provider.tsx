import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { secureStorageAdapter } from "@/lib/supabase";
import {
  TRANSLATIONS,
  type AppLanguage,
  type TranslationKey,
} from "@/lib/i18n";

const LANG_STORAGE_KEY = "spendflow-language";

interface LanguageContextValue {
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  t: (key: TranslationKey) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<AppLanguage>("en");

  useEffect(() => {
    let active = true;
    void secureStorageAdapter.getItem(LANG_STORAGE_KEY).then((saved) => {
      if (!active) return;
      if (saved === "en" || saved === "hi" || saved === "mr") {
        setLanguageState(saved);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const setLanguage = useCallback((lang: AppLanguage) => {
    setLanguageState(lang);
    void secureStorageAdapter.setItem(LANG_STORAGE_KEY, lang);
  }, []);

  const t = useCallback(
    (key: TranslationKey): string =>
      TRANSLATIONS[language]?.[key] ?? TRANSLATIONS.en[key],
    [language]
  );

  const value = useMemo(
    () => ({ language, setLanguage, t }),
    [language, setLanguage, t]
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error("useLanguage must be used inside LanguageProvider");
  }
  return ctx;
}
