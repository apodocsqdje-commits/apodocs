"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Download, Minimize2 } from "lucide-react";
import DocumentViewerHeader, { type ViewerDocumentInfo } from "./DocumentViewerHeader";
import DocumentViewerBody from "./DocumentViewerBody";
import { useI18n } from "@/lib/i18nContext";

interface DocumentViewerShellProps {
  document: ViewerDocumentInfo;
  viewerUrl: string;
  fallbackUrl?: string;
  downloadUrl?: string;
  isImage: boolean;
}

export default function DocumentViewerShell({
  document,
  viewerUrl,
  fallbackUrl,
  downloadUrl,
  isImage,
}: DocumentViewerShellProps) {
  const { t, isRTL } = useI18n();
  const [isFullscreen, setIsFullscreen] = useState(false);
  const pushedHistoryRef = useRef(false);

  useEffect(() => {
    if (document.status && document.status !== "APPROVED") return;
    fetch(`/api/documents/${document.id}/view`, { method: "POST" }).catch(() => {});
  }, [document.id, document.status]);

  const enterFullscreen = useCallback(() => {
    if (isFullscreen) return;
    if (typeof window !== "undefined") {
      window.history.pushState({ docViewerFullscreen: true }, "");
      pushedHistoryRef.current = true;
    }
    setIsFullscreen(true);
  }, [isFullscreen]);

  const exitFullscreen = useCallback(() => {
    if (!isFullscreen) return;
    setIsFullscreen(false);
    if (typeof window !== "undefined" && pushedHistoryRef.current) {
      pushedHistoryRef.current = false;
      window.history.back();
    }
  }, [isFullscreen]);

  useEffect(() => {
    if (!isFullscreen) return;

    const handlePopState = () => {
      // Mobile hardware back button exits in-app fullscreen instead of closing PWA
      pushedHistoryRef.current = false;
      setIsFullscreen(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        exitFullscreen();
      }
    };

    window.addEventListener("popstate", handlePopState);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("popstate", handlePopState);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isFullscreen, exitFullscreen]);

  return (
    <div
      className={
        isFullscreen
          ? "fixed inset-0 z-50 flex flex-col bg-slate-950 font-sans overflow-hidden"
          : "min-h-screen h-dvh flex flex-col overflow-hidden bg-gray-50 font-sans"
      }
    >
      {isFullscreen ? (
        <div className="px-3 sm:px-5 py-2.5 bg-slate-900/95 backdrop-blur-md border-b border-white/10 text-white flex items-center justify-between gap-3 shrink-0 z-20">
          <button
            type="button"
            onClick={exitFullscreen}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition cursor-pointer shrink-0 active:scale-95"
          >
            <ArrowLeft className={`w-4 h-4 ${isRTL ? "rotate-180" : ""}`} />
            <span>{t("card.exit_fullscreen", "Quitter plein écran")}</span>
          </button>

          <p className="text-xs sm:text-sm font-semibold text-white/95 line-clamp-2 flex-1 text-center">
            {document.title}
          </p>

          <div className="flex items-center gap-1.5 shrink-0">
            <a
              href={`/api/documents/${document.id}/download`}
              download
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition cursor-pointer active:scale-95"
              title={t("documentViewer.download", "Télécharger")}
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {t("documentViewer.download", "Télécharger")}
              </span>
            </a>

            <button
              type="button"
              onClick={exitFullscreen}
              className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
              aria-label={t("card.exit_fullscreen", "Quitter plein écran")}
            >
              <Minimize2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : (
        <DocumentViewerHeader
          document={document}
          isFullscreen={false}
          onToggleFullscreen={enterFullscreen}
        />
      )}

      <DocumentViewerBody
        fileUrl={viewerUrl}
        fallbackUrl={fallbackUrl}
        downloadUrl={downloadUrl}
        title={document.title}
        isImage={isImage}
        isFullscreen={isFullscreen}
      />
    </div>
  );
}
