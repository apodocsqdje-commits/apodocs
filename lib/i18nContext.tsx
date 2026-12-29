"use client";

import React, { createContext, useContext, useEffect, useSyncExternalStore } from "react";
import { Language, dictionaries, getNestedTranslation } from "@/locales";

interface I18nContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string, fallback?: string) => string;
  dir: "rtl" | "ltr";
  isRTL: boolean;
}

const I18nContext = createContext<I18nContextType | undefined>(undefined);

const STORAGE_KEY = "apodocs_lang";
const LANG_CHANGE_EVENT = "apodocs-lang-change";

function applyDocumentAttributes(lang: Language) {
  if (typeof document !== "undefined") {
    const dir = lang === "ar" ? "rtl" : "ltr";
    document.documentElement.setAttribute("lang", lang);
    document.documentElement.setAttribute("dir", dir);
  }
}

function subscribeLanguage(onStoreChange: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(LANG_CHANGE_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(LANG_CHANGE_EVENT, onStoreChange);
  };
}

function getClientLanguageSnapshot(): Language {
  try {
    const saved = localStorage.getItem(STORAGE_KEY) as Language | null;
    if (saved === "ar" || saved === "fr" || saved === "en") {
      return saved;
    }
  } catch {
    // Ignore storage errors
  }
  return "ar";
}

function getServerLanguageSnapshot(): Language {
  return "ar";
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const language = useSyncExternalStore(
    subscribeLanguage,
    getClientLanguageSnapshot,
    getServerLanguageSnapshot
  );

  useEffect(() => {
    applyDocumentAttributes(language);
  }, [language]);

  const setLanguage = (newLang: Language) => {
    try {
      localStorage.setItem(STORAGE_KEY, newLang);
    } catch {
      // Ignore storage errors
    }
    applyDocumentAttributes(newLang);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event(LANG_CHANGE_EVENT));
    }
  };

  const t = (key: string, fallback?: string): string => {
    const dict = dictionaries[language] || dictionaries.ar;
    return getNestedTranslation(dict, key, fallback);
  };

  const dir: "rtl" | "ltr" = language === "ar" ? "rtl" : "ltr";
  const isRTL = language === "ar";

  return (
    <I18nContext.Provider
      value={{
        language,
        setLanguage,
        t,
        dir,
        isRTL,
      }}
    >
      <div dir={dir} className={isRTL ? "font-arabic" : ""}>
        {children}
      </div>
    </I18nContext.Provider>
  );
}

export function useI18n(): I18nContextType {
  const context = useContext(I18nContext);
  if (!context) {
    return {
      language: "ar",
      setLanguage: () => {},
      t: (key: string, fallback?: string) => getNestedTranslation(dictionaries.ar, key, fallback),
      dir: "rtl",
      isRTL: true,
    };
  }
  return context;
}
