"use client";

import * as React from "react";
import {
  getTranslations,
  SUPPORTED_LANGUAGES,
  type SupportedLocale,
  type TranslationDictionary
} from "@/config/i18n";

interface LanguageContextValue {
  uiLanguage: SupportedLocale;
  outputLanguage: string;
  t: TranslationDictionary;
  setUiLanguage: (locale: SupportedLocale) => void;
  setOutputLanguage: (lang: string) => void;
}

const LanguageContext = React.createContext<LanguageContextValue>({
  uiLanguage: "en",
  outputLanguage: "English",
  t: getTranslations("en"),
  setUiLanguage: () => {},
  setOutputLanguage: () => {}
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [uiLanguage, setUiLanguageState] = React.useState<SupportedLocale>("en");
  const [outputLanguage, setOutputLanguageState] = React.useState<string>("English");

  React.useEffect(() => {
    const savedUi = sessionStorage.getItem("promptx_ui_lang") as SupportedLocale | null;
    const savedOut = sessionStorage.getItem("promptx_output_lang");
    if (savedUi && SUPPORTED_LANGUAGES.some((l) => l.code === savedUi)) {
      setUiLanguageState(savedUi);
    }
    if (savedOut) {
      setOutputLanguageState(savedOut);
    }
  }, []);

  const setUiLanguage = React.useCallback((locale: SupportedLocale) => {
    setUiLanguageState(locale);
    sessionStorage.setItem("promptx_ui_lang", locale);
  }, []);

  const setOutputLanguage = React.useCallback((lang: string) => {
    setOutputLanguageState(lang);
    sessionStorage.setItem("promptx_output_lang", lang);
  }, []);

  const t = React.useMemo(() => getTranslations(uiLanguage), [uiLanguage]);

  return (
    <LanguageContext.Provider
      value={{ uiLanguage, outputLanguage, t, setUiLanguage, setOutputLanguage }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return React.useContext(LanguageContext);
}
