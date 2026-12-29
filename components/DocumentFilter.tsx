"use client";

import { useState, ChangeEvent } from "react";
import { useSearchParams } from "next/navigation";
import {
  NADOR_FACULTIES,
  getFacultyFilieres,
  Faculty,
  Filiere,
  Semester,
} from "@/lib/nadorData";
import { ALL_DOC_TYPES, DOC_TYPE_META } from "@/lib/docTypes";
import { useFilterNavigation } from "@/hooks/useFilterNavigation";
import { useI18n } from "@/lib/i18nContext";
import { ChevronDown, X } from "lucide-react";

export default function DocumentFilter() {
  const searchParams = useSearchParams();
  const { updateFilters, resetFilters, isPending, hasPendingUpdate } =
    useFilterNavigation();
  const { t, isRTL } = useI18n();

  const documentTypeOptions = [
    { value: "", label: t("filter.all_types", "الكل (Tous)") },
    ...ALL_DOC_TYPES.map((typeCode) => ({
      value: typeCode,
      label: DOC_TYPE_META[typeCode].labelFr,
    })),
  ];

  // Read current filter values from URL
  const currentSearch = searchParams.get("search") || "";
  const currentFaculty = searchParams.get("faculty") || "";
  const currentFiliere = searchParams.get("filiere") || "";
  const currentSemester = searchParams.get("semester") || "";
  const currentModule = searchParams.get("module") || "";
  const currentType = searchParams.get("type") || "";

  // Local optimistic state for 0ms immediate feedback
  const [searchInput, setSearchInput] = useState(currentSearch);
  const [selectedFaculty, setSelectedFaculty] = useState(currentFaculty);
  const [selectedFiliere, setSelectedFiliere] = useState(currentFiliere);
  const [selectedSemester, setSelectedSemester] = useState(currentSemester);
  const [selectedModule, setSelectedModule] = useState(currentModule);
  const [selectedType, setSelectedType] = useState(currentType);
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  const urlStateKey = [
    currentSearch,
    currentFaculty,
    currentFiliere,
    currentSemester,
    currentModule,
    currentType,
  ].join("\u0000");
  const [syncedUrlStateKey, setSyncedUrlStateKey] = useState(urlStateKey);

  if (syncedUrlStateKey !== urlStateKey) {
    setSyncedUrlStateKey(urlStateKey);
    if (!hasPendingUpdate("search")) setSearchInput(currentSearch);
    if (!hasPendingUpdate("faculty")) setSelectedFaculty(currentFaculty);
    if (!hasPendingUpdate("filiere")) setSelectedFiliere(currentFiliere);
    if (!hasPendingUpdate("semester")) setSelectedSemester(currentSemester);
    if (!hasPendingUpdate("module")) setSelectedModule(currentModule);
    if (!hasPendingUpdate("type")) setSelectedType(currentType);
  }

  const selectedFacultyObj: Faculty | undefined = NADOR_FACULTIES.find(
    (f) => f.id === selectedFaculty
  );
  const availableFilieres: Filiere[] = getFacultyFilieres(selectedFacultyObj, "LICENCE");
  const selectedFiliereObj: Filiere | undefined = availableFilieres.find(
    (fil) => fil.id === selectedFiliere
  );
  const availableSemesters: Semester[] = selectedFiliereObj?.semesters || [];
  const selectedSemesterObj: Semester | undefined = availableSemesters.find(
    (sem) => sem.id === selectedSemester
  );
  const availableModules: string[] = selectedSemesterObj?.modules || [];

  const handleSearchChange = (value: string) => {
    setSearchInput(value);
    updateFilters({ search: value });
  };

  const handleFacultyChange = (newFacultyId: string) => {
    setSelectedFaculty(newFacultyId);
    setSelectedFiliere("");
    setSelectedSemester("");
    setSelectedModule("");
    updateFilters({
      faculty: newFacultyId || null,
      filiere: null,
      semester: null,
      module: null,
    });
  };

  const handleFiliereChange = (newFiliereId: string) => {
    setSelectedFiliere(newFiliereId);
    setSelectedSemester("");
    setSelectedModule("");
    updateFilters({
      filiere: newFiliereId || null,
      semester: null,
      module: null,
    });
  };

  const handleSemesterChange = (newSemesterId: string) => {
    setSelectedSemester(newSemesterId);
    setSelectedModule("");
    updateFilters({
      semester: newSemesterId || null,
      module: null,
    });
  };

  const handleModuleChange = (newModuleName: string) => {
    setSelectedModule(newModuleName);
    updateFilters({
      module: newModuleName || null,
    });
  };

  const handleTypeChange = (newType: string) => {
    setSelectedType(newType);
    updateFilters({
      type: newType || null,
    });
  };

  const handleResetFilters = () => {
    setSearchInput("");
    setSelectedFaculty("");
    setSelectedFiliere("");
    setSelectedSemester("");
    setSelectedModule("");
    setSelectedType("");
    resetFilters();
  };

  const hasActiveFilters = Boolean(
    searchInput ||
      selectedFaculty ||
      selectedFiliere ||
      selectedSemester ||
      selectedModule ||
      selectedType
  );

  return (
    <aside className="w-full lg:w-72 xl:w-80 shrink-0">
      {/* Mobile Toggle Button */}
      <div className="lg:hidden mb-4">
        <button
          type="button"
          onClick={() => setIsMobileOpen((prev) => !prev)}
          className="w-full flex items-center justify-between px-4 py-3 bg-white/95 rounded-xl border border-slate-200 text-sm font-semibold text-slate-800 shadow-2xs transition cursor-pointer select-none"
        >
          <div className="flex items-center gap-2">
            <span>{t("filter.title", "تصفية الوثائق")}</span>
            {hasActiveFilters && (
              <span className="w-2 h-2 rounded-full bg-blue-700" />
            )}
          </div>
          <ChevronDown
            className={`w-4 h-4 text-slate-500 transition-transform ${
              isMobileOpen ? "rotate-180" : ""
            }`}
          />
        </button>
      </div>

      {/* Filter Card Container */}
      <div
        className={`bg-white/95 rounded-2xl border border-slate-200/90 shadow-2xs p-5 lg:sticky lg:top-24 transition-all ${
          isMobileOpen ? "block" : "hidden lg:block"
        }`}
      >
        {/* Header with Reset button (icon-free) */}
        <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-100">
          <span className="text-slate-900 font-bold text-sm">
            {t("filter.title", "تصفية الوثائق")}
          </span>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
            >
              {t("filter.reset", "إعادة ضبط الفلاتر")}
            </button>
          )}
        </div>

        <div className="space-y-4">
          {/* 1. Document Title Search Input */}
          <div>
            <label
              htmlFor="filter-search"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              {t("filter.search_label", "البحث بالعنوان أو الكلمات المفتاحية")}
            </label>
            <div className="relative">
              <input
                id="filter-search"
                type="text"
                value={searchInput}
                onChange={(e: ChangeEvent<HTMLInputElement>) =>
                  handleSearchChange(e.target.value)
                }
                placeholder={t("hero.search_placeholder", "Ex: Algèbre, Droit, FEGN...")}
                className={`w-full ${
                  isRTL ? "pr-3 pl-8" : "pl-3 pr-8"
                } py-2 rounded-lg border border-slate-300 bg-white text-xs text-slate-900 placeholder-slate-400 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20`}
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput("");
                    updateFilters({ search: "" }, { immediate: true });
                  }}
                  className={`absolute ${
                    isRTL ? "left-2.5" : "right-2.5"
                  } top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer`}
                  aria-label="Effacer recherche"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* 2. Document Type */}
          <div>
            <label
              htmlFor="filter-type"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              {t("filter.type", "نوع الوثيقة")}
            </label>
            <div className="relative">
              <select
                id="filter-type"
                value={selectedType}
                onChange={(e) => handleTypeChange(e.target.value)}
                className={`w-full appearance-none ${
                  isRTL ? "pl-8 pr-3" : "pr-8 pl-3"
                } py-2 rounded-lg border border-slate-300 bg-white text-xs text-slate-900 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 cursor-pointer font-medium`}
              >
                {documentTypeOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-400 absolute ${
                  isRTL ? "left-2.5" : "right-2.5"
                } top-3 pointer-events-none`}
              />
            </div>
          </div>

          <div className="border-t border-slate-100 pt-3 space-y-3">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
              {t("filter.academic_hierarchy", "المسار الأكاديمي")}
            </span>

            {/* 3. Faculty Dropdown */}
            <div>
              <label
                htmlFor="filter-faculty"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                {t("filter.faculty", "المؤسسة / الكلية")}
              </label>
              <div className="relative">
                <select
                  id="filter-faculty"
                  value={selectedFaculty}
                  onChange={(e) => handleFacultyChange(e.target.value)}
                  className={`w-full appearance-none ${
                    isRTL ? "pl-8 pr-3" : "pr-8 pl-3"
                  } py-2 rounded-lg border border-slate-300 bg-white text-xs text-slate-900 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 cursor-pointer`}
                >
                  <option value="">{t("filter.all_faculties", "جميع الكليات")}</option>
                  {NADOR_FACULTIES.map((fac) => (
                    <option key={fac.id} value={fac.id}>
                      {fac.name}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-slate-400 absolute ${
                    isRTL ? "left-2.5" : "right-2.5"
                  } top-3 pointer-events-none`}
                />
              </div>
            </div>

            {/* 4. Filière Dropdown */}
            <div>
              <label
                htmlFor="filter-filiere"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                {t("filter.filiere", "الشعبة / المسلك")}
              </label>
              <div className="relative">
                <select
                  id="filter-filiere"
                  value={selectedFiliere}
                  onChange={(e) => handleFiliereChange(e.target.value)}
                  disabled={!selectedFaculty}
                  className={`w-full appearance-none ${
                    isRTL ? "pl-8 pr-3" : "pr-8 pl-3"
                  } py-2 rounded-lg border text-xs outline-none transition ${
                    !selectedFaculty
                      ? "bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed"
                      : "bg-white border-slate-300 text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 cursor-pointer"
                  }`}
                >
                  <option value="">
                    {!selectedFaculty
                      ? t("upload.select_faculty", "اختر الكلية أولاً")
                      : t("filter.all_filieres", "جميع الشعب")}
                  </option>
                  {availableFilieres.map((fil) => (
                    <option key={fil.id} value={fil.id}>
                      {fil.name}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-slate-400 absolute ${
                    isRTL ? "left-2.5" : "right-2.5"
                  } top-3 pointer-events-none`}
                />
              </div>
            </div>

            {/* 5. Semester Dropdown */}
            <div>
              <label
                htmlFor="filter-semester"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                {t("filter.semester", "السداسي")}
              </label>
              <div className="relative">
                <select
                  id="filter-semester"
                  value={selectedSemester}
                  onChange={(e) => handleSemesterChange(e.target.value)}
                  disabled={!selectedFiliere}
                  className={`w-full appearance-none ${
                    isRTL ? "pl-8 pr-3" : "pr-8 pl-3"
                  } py-2 rounded-lg border text-xs outline-none transition ${
                    !selectedFiliere
                      ? "bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed"
                      : "bg-white border-slate-300 text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 cursor-pointer"
                  }`}
                >
                  <option value="">
                    {!selectedFiliere
                      ? t("upload.select_filiere", "اختر المسلك أولاً")
                      : t("filter.all_semesters", "جميع السداسيات")}
                  </option>
                  {availableSemesters.map((sem) => (
                    <option key={sem.id} value={sem.id}>
                      {sem.id} (Semestre {sem.id.replace("S", "")})
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-slate-400 absolute ${
                    isRTL ? "left-2.5" : "right-2.5"
                  } top-3 pointer-events-none`}
                />
              </div>
            </div>

            {/* 6. Module Dropdown */}
            <div>
              <label
                htmlFor="filter-module"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                {t("filter.module", "المادة / الوحدة")}
              </label>
              <div className="relative">
                <select
                  id="filter-module"
                  value={selectedModule}
                  onChange={(e) => handleModuleChange(e.target.value)}
                  disabled={!selectedSemester}
                  className={`w-full appearance-none ${
                    isRTL ? "pl-8 pr-3" : "pr-8 pl-3"
                  } py-2 rounded-lg border text-xs outline-none transition ${
                    !selectedSemester
                      ? "bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed"
                      : "bg-white border-slate-300 text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 cursor-pointer"
                  }`}
                >
                  <option value="">
                    {!selectedSemester
                      ? t("upload.select_semester", "اختر السداسي أولاً")
                      : t("filter.all_modules", "جميع المواد")}
                  </option>
                  {availableModules.map((mod) => (
                    <option key={mod} value={mod}>
                      {mod}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-slate-400 absolute ${
                    isRTL ? "left-2.5" : "right-2.5"
                  } top-3 pointer-events-none`}
                />
              </div>
            </div>
          </div>

          {isPending && (
            <div className="pt-2 flex items-center justify-center gap-2 text-xs text-blue-700">
              <span className="w-2 h-2 rounded-full bg-blue-700 animate-pulse" />
              <span>{t("filter.updating", "جاري تحديث النتائج...")}</span>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
