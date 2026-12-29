"use client";

import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18nContext";

export default function HomeSearch() {
  const [query, setQuery] = useState("");
  const router = useRouter();
  const { t } = useI18n();

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (trimmed) {
      router.push(`/documents?search=${encodeURIComponent(trimmed)}`);
    } else {
      router.push("/documents");
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="w-full max-w-2xl mx-auto relative"
    >
      <div className="flex items-center gap-2 p-1.5 sm:p-2 bg-white/95 rounded-2xl border border-slate-200/90 shadow-sm hover:border-slate-300 transition-all focus-within:border-blue-600 focus-within:ring-4 focus-within:ring-blue-600/10">
        <input
          id="hero-search-input"
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("hero.search_placeholder", "Ex: Algèbre, Droit, FEGN...")}
          aria-label={t("hero.search_placeholder", "Ex: Algèbre, Droit, FEGN...")}
          className="flex-1 px-3 sm:px-4 py-2.5 text-sm sm:text-base text-slate-900 placeholder-slate-400 bg-transparent outline-none"
        />

        <button
          type="submit"
          className="px-5 sm:px-6 py-2.5 sm:py-3 bg-slate-900 hover:bg-slate-800 active:bg-slate-950 text-white text-xs sm:text-sm font-semibold rounded-xl transition-all active:scale-[0.98] cursor-pointer shrink-0 select-none"
        >
          {t("hero.search_btn", "بحث")}
        </button>
      </div>

      {/* Minimal Quick Filter Tags */}
      <div className="mt-3.5 flex items-center justify-center flex-wrap gap-2 text-xs text-slate-500">
        <span className="font-medium text-slate-400">
          {t("hero.suggestions", "اقتراحات:")}
        </span>
        {[
          { label: "Algèbre", href: "/documents?search=Alg%C3%A8bre" },
          { label: "Droit", href: "/documents?search=Droit" },
          { label: "Microéconomie", href: "/documents?search=Micro%C3%A9conomie" },
          { label: "FEGN", href: "/documents?faculty=FEGN" },
          { label: "FLLAN", href: "/documents?faculty=FLLAN" },
          { label: "FSAN", href: "/documents?faculty=FSAN" },
          { label: "FSJPN", href: "/documents?faculty=FSJPN" },
        ].map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => router.push(item.href)}
            className="px-3 py-1 rounded-full bg-white/90 border border-slate-200/90 text-slate-600 hover:text-slate-900 hover:border-slate-400 transition cursor-pointer text-[11px] font-semibold active:scale-95 select-none"
          >
            {item.label}
          </button>
        ))}
      </div>
    </form>
  );
}
