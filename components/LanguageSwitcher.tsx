"use client";

import { useState, useRef, useEffect } from "react";
import { useI18n } from "@/lib/i18nContext";
import { Language } from "@/locales";

const languages: { code: Language; short: string; nativeName: string }[] = [
  { code: "ar", short: "AR", nativeName: "العربية" },
  { code: "fr", short: "FR", nativeName: "Français" },
  { code: "en", short: "EN", nativeName: "English" },
];

export default function LanguageSwitcher() {
  const { language, setLanguage, isRTL } = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent | TouchEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("touchstart", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
    };
  }, []);

  const currentLang = languages.find((l) => l.code === language) || languages[0];

  return (
    <div className="relative inline-block text-start" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-700 hover:text-slate-900 border border-slate-200 text-xs font-bold transition cursor-pointer select-none"
        title="Changer de langue / تغيير اللغة / Change language"
        aria-expanded={isOpen}
      >
        <span className="uppercase text-[11px] tracking-wider">{currentLang.short}</span>
      </button>

      {isOpen && (
        <div
          className={`absolute ${
            isRTL ? "left-0" : "right-0"
          } mt-2 w-40 max-w-[calc(100vw-1.5rem)] rounded-xl bg-white border border-slate-200 shadow-lg py-1.5 z-50 focus:outline-none`}
        >
          <div className="px-3 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100 text-start">
            {language === "ar" ? "اللغة" : language === "fr" ? "Langue" : "Language"}
          </div>
          {languages.map((lang) => {
            const isSelected = language === lang.code;
            return (
              <button
                key={lang.code}
                type="button"
                onClick={() => {
                  setLanguage(lang.code);
                  setIsOpen(false);
                }}
                className={`w-full text-start flex items-center justify-between px-3 py-2 text-xs transition cursor-pointer ${
                  isSelected
                    ? "bg-slate-100 text-slate-900 font-bold"
                    : "text-slate-700 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                <span>{lang.nativeName}</span>
                <span className="text-[10px] font-bold text-slate-400 uppercase">{lang.short}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
