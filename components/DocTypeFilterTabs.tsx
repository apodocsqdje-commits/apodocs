"use client";

import { ALL_DOC_TYPES, DOC_TYPE_META, type CanonicalDocType } from "@/lib/docTypes";
import { useI18n } from "@/lib/i18nContext";

interface DocTypeFilterTabsProps {
  activeType: string;
  onSelectType: (nextType: string) => void;
  className?: string;
}

export default function DocTypeFilterTabs({
  activeType,
  onSelectType,
  className = "",
}: DocTypeFilterTabsProps) {
  const { t } = useI18n();

  const tabs: Array<{ value: string; label: string }> = [
    { value: "", label: t("type.all", "الكل (Tous)") },
    ...ALL_DOC_TYPES.map((code: CanonicalDocType) => ({
      value: code,
      label: t(DOC_TYPE_META[code].labelKey, DOC_TYPE_META[code].labelFr),
    })),
  ];

  return (
    <div
      role="tablist"
      aria-label={t("filter.type", "Type de document")}
      className={`inline-flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-white/95 border border-slate-200/90 shadow-2xs ${className}`.trim()}
    >
      {tabs.map((tab) => {
        const isActive = activeType === tab.value;
        return (
          <button
            key={tab.value || "ALL"}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onSelectType(tab.value)}
            className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-[13px] font-semibold transition-all duration-150 cursor-pointer select-none whitespace-nowrap ${
              isActive
                ? "bg-slate-900 text-white shadow-2xs"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-100/80"
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
