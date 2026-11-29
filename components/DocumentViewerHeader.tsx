"use client";

import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Download,
  Maximize2,
  Minimize2,
  BookOpen,
  GraduationCap,
  Layers,
  FileCheck2,
  Building2,
  User,
} from "lucide-react";
import LikeButton from "./LikeButton";
import PublicRemarkButton from "./PublicRemarkButton";
import { useI18n } from "@/lib/i18nContext";

export interface ViewerDocumentInfo {
  id: string;
  title: string;
  type: string;
  fileUrl: string;
  likes: number;
  authorName?: string | null;
  createdAt: string | Date;
  facultyAcronym?: string;
  departmentName?: string;
  subjectName?: string;
  semester?: number;
}

interface DocumentViewerHeaderProps {
  document: ViewerDocumentInfo;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
}

const docTypeConfigs: Record<
  string,
  {
    labelKey: string;
    defaultLabel: string;
    badgeBg: string;
    badgeText: string;
    badgeBorder: string;
    icon: typeof BookOpen;
  }
> = {
  COURSE: {
    labelKey: "type.course",
    defaultLabel: "Cours",
    badgeBg: "bg-blue-50",
    badgeText: "text-blue-700",
    badgeBorder: "border-blue-200",
    icon: BookOpen,
  },
  EXAM: {
    labelKey: "type.exam",
    defaultLabel: "Examen",
    badgeBg: "bg-amber-50",
    badgeText: "text-amber-800",
    badgeBorder: "border-amber-200",
    icon: GraduationCap,
  },
  TD_TP: {
    labelKey: "type.td_tp",
    defaultLabel: "TD / TP",
    badgeBg: "bg-purple-50",
    badgeText: "text-purple-800",
    badgeBorder: "border-purple-200",
    icon: Layers,
  },
  SUMMARY: {
    labelKey: "type.summary",
    defaultLabel: "Résumé",
    badgeBg: "bg-emerald-50",
    badgeText: "text-emerald-800",
    badgeBorder: "border-emerald-200",
    icon: FileCheck2,
  },
};

export default function DocumentViewerHeader({
  document,
  isFullscreen = false,
  onToggleFullscreen,
}: DocumentViewerHeaderProps) {
  const { t, isRTL } = useI18n();
  const router = useRouter();

  const typeConfig = docTypeConfigs[document.type] || docTypeConfigs.COURSE;
  const TypeIcon = typeConfig.icon;
  const typeLabel = t(typeConfig.labelKey, typeConfig.defaultLabel);

  const handleBack = () => {
    if (typeof window !== "undefined") {
      const sameOriginReferrer =
        typeof window.document.referrer === "string" &&
        window.document.referrer.startsWith(window.location.origin);
      const nextHistoryIdx = (window.history.state as { idx?: number } | null)?.idx;
      if ((typeof nextHistoryIdx === "number" && nextHistoryIdx > 0) || sameOriginReferrer) {
        router.back();
        return;
      }
    }
    router.push("/documents");
  };

  return (
    <header className="min-h-14 py-2.5 flex flex-wrap items-start sm:items-center justify-between px-3 sm:px-6 bg-white border-b border-gray-200 shadow-xs shrink-0 z-10 gap-2.5">
      {/* Left: Smart Back button & full non-truncated document metadata */}
      <div className="flex items-start sm:items-center gap-2.5 sm:gap-3.5 min-w-0 flex-1 basis-64">
        <button
          type="button"
          onClick={handleBack}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-gray-700 hover:text-blue-600 hover:bg-blue-50 border border-gray-200 transition-colors shrink-0 cursor-pointer select-none active:scale-95 mt-0.5 sm:mt-0"
          title={t("documentViewer.back_to_docs", "Retour aux documents")}
        >
          <ArrowLeft className={`w-4 h-4 ${isRTL ? "rotate-180" : ""}`} />
          <span className="hidden sm:inline">{t("documentViewer.back", "Retour")}</span>
        </button>

        <div className="h-6 w-px bg-gray-200 hidden sm:block shrink-0" />

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-sm sm:text-base font-bold text-gray-900 leading-snug break-words">
              {document.title}
            </h1>

            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border shrink-0 ${typeConfig.badgeBg} ${typeConfig.badgeText} ${typeConfig.badgeBorder}`}
            >
              <TypeIcon className="w-3 h-3" />
              <span>{typeLabel}</span>
            </span>
          </div>

          {/* Full Breadcrumbs without "..." truncation */}
          <div className="flex items-center flex-wrap gap-x-1.5 gap-y-0.5 text-xs text-gray-500 pt-1">
            <Building2 className="w-3 h-3 text-gray-400 shrink-0" />
            <span className="font-semibold text-gray-700">
              {document.facultyAcronym || "UMP"}
            </span>
            {document.departmentName && (
              <>
                <span>/</span>
                <span className="break-words">{document.departmentName}</span>
              </>
            )}
            {document.semester && (
              <>
                <span>/</span>
                <span className="font-semibold text-blue-600">S{document.semester}</span>
              </>
            )}
            {document.subjectName && (
              <>
                <span>•</span>
                <span className="font-medium text-gray-800 break-words">
                  {document.subjectName}
                </span>
              </>
            )}
            <span className="lg:hidden">•</span>
            <span className="lg:hidden inline-flex items-center gap-1 text-gray-700 font-medium">
              <User className="w-3 h-3 text-blue-500" />
              {document.authorName || t("card.default_author", "طالب")}
            </span>
          </div>
        </div>
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 self-end sm:self-center flex-wrap">
        <LikeButton
          documentId={document.id}
          initialLikes={document.likes || 0}
          size="sm"
          showLabel={true}
        />

        <PublicRemarkButton
          documentId={document.id}
          documentTitle={document.title}
          variant="button"
        />

        <span className="hidden lg:inline-flex items-center gap-1.5 text-xs text-gray-700 bg-gray-50 border border-gray-200/80 px-2.5 py-1.5 rounded-lg">
          <User className="w-3.5 h-3.5 text-blue-600 shrink-0" />
          <span className="text-gray-500 font-normal">
            {t("card.author_prefix", "Par :")}
          </span>
          <span className="font-semibold text-gray-900">
            {document.authorName || t("card.default_author", "طالب")}
          </span>
        </span>

        {onToggleFullscreen && (
          <button
            type="button"
            onClick={onToggleFullscreen}
            className="p-2 sm:px-2.5 sm:py-1.5 rounded-xl text-gray-700 hover:text-gray-900 hover:bg-gray-100 border border-gray-200 transition-colors text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer active:scale-95"
            title={
              isFullscreen
                ? t("card.exit_fullscreen", "Quitter plein écran")
                : t("card.fullscreen", "Plein écran")
            }
          >
            {isFullscreen ? (
              <Minimize2 className="w-4 h-4" />
            ) : (
              <Maximize2 className="w-4 h-4" />
            )}
            <span className="hidden md:inline">
              {t("card.fullscreen", "Plein écran")}
            </span>
          </button>
        )}

        <a
          href={`/api/documents/${document.id}/download`}
          download
          className="px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-semibold text-xs sm:text-sm shadow-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer select-none active:scale-95"
          title={t("documentViewer.download", "Télécharger")}
        >
          <Download className="w-4 h-4" />
          <span>{t("documentViewer.download", "Télécharger")}</span>
        </a>
      </div>
    </header>
  );
}
