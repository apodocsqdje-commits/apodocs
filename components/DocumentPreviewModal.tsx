"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  X,
  ExternalLink,
  Download,
  User,
  Maximize2,
  Minimize2,
  AlertCircle,
  Eye,
  Heart,
} from "lucide-react";
import { DOC_TYPE_META } from "@/lib/docTypes";
import LikeButton from "./LikeButton";
import ApproveButton from "./ApproveButton";
import RejectButton from "./RejectButton";
import DeleteButton from "./DeleteButton";
import PublicRemarkButton from "./PublicRemarkButton";
import PdfCanvasViewer from "./PdfCanvasViewer";
import { DismissRemarkButton } from "./SuperAdminRemarkActions";
import { useI18n } from "@/lib/i18nContext";

export interface PreviewDocumentData {
  id: string;
  title: string;
  type: string;
  fileUrl: string;
  status?: string;
  authorName?: string | null;
  authorRole?: string | null;
  rejectionReason?: string | null;
  rejectedBy?: string | null;
  remarkReason?: string | null;
  remarkBy?: string | null;
  likes?: number;
  views?: number;
  downloads?: number;
  createdAt: string | Date;
  facultyName?: string;
  facultyAcronym?: string;
  departmentName?: string;
  subjectName?: string;
  semester?: number;
}

interface DocumentPreviewModalProps {
  document: PreviewDocumentData | null;
  isOpen: boolean;
  onClose: () => void;
  isAdmin?: boolean;
}

export default function DocumentPreviewModal({
  document,
  isOpen,
  onClose,
  isAdmin = false,
}: DocumentPreviewModalProps) {
  const { t } = useI18n();
  const [isModalFullscreen, setIsModalFullscreen] = useState(false);

  const pushedHistoryRef = useRef(false);
  const navigatingAwayRef = useRef(false);
  const closingViaPopstateRef = useRef(false);

  const handleRequestClose = useCallback(() => {
    setIsModalFullscreen(false);
    if (
      typeof window !== "undefined" &&
      pushedHistoryRef.current &&
      !closingViaPopstateRef.current &&
      !navigatingAwayRef.current
    ) {
      pushedHistoryRef.current = false;
      window.history.back();
    }
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!isOpen || !document || document.status !== "APPROVED") return;
    fetch(`/api/documents/${document.id}/view`, { method: "POST" }).catch(() => {});
  }, [isOpen, document]);

  useEffect(() => {
    if (!isOpen) return;
    navigatingAwayRef.current = false;
    closingViaPopstateRef.current = false;

    if (typeof window !== "undefined") {
      window.history.pushState({ previewModalOpen: true }, "");
      pushedHistoryRef.current = true;
    }

    const handlePopState = () => {
      closingViaPopstateRef.current = true;
      pushedHistoryRef.current = false;
      setIsModalFullscreen(false);
      onClose();
    };

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleRequestClose();
    };

    window.addEventListener("popstate", handlePopState);
    window.addEventListener("keydown", handleKey);
    const prevOverflow = window.document.body.style.overflow;
    window.document.body.style.overflow = "hidden";

    return () => {
      window.removeEventListener("popstate", handlePopState);
      window.removeEventListener("keydown", handleKey);
      window.document.body.style.overflow = prevOverflow;
    };
  }, [isOpen, handleRequestClose, onClose]);

  if (!isOpen || !document) return null;

  const isPdf =
    /\.pdf($|\?)/i.test(document.fileUrl) || document.fileUrl.includes("/raw/upload/");
  const isApproved = !document.status || document.status === "APPROVED";
  const sameOriginInlineUrl = `/api/documents/${document.id}/download?inline=1`;
  const downloadUrl = `/api/documents/${document.id}/download`;
  const directViewerUrl = isApproved ? document.fileUrl : sameOriginInlineUrl;
  const typeMeta =
    DOC_TYPE_META[document.type as keyof typeof DOC_TYPE_META] || DOC_TYPE_META.COURSE;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className={`fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs ${
        isModalFullscreen ? "p-0" : "p-2 sm:p-5"
      }`}
      onClick={handleRequestClose}
    >
      <div
        className={`relative bg-white flex flex-col overflow-hidden shadow-2xl border border-gray-200 ${
          isModalFullscreen
            ? "w-full h-full rounded-none"
            : "w-full max-w-5xl h-[92vh] rounded-3xl"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-gray-200 bg-white flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center flex-wrap gap-2 mb-1">
              <span
                className={`px-2 py-0.5 rounded-md text-[11px] font-bold border ${typeMeta.badgeBg} ${typeMeta.badgeText} ${typeMeta.badgeBorder}`}
              >
                {t(typeMeta.labelKey, typeMeta.labelFr)}
              </span>
              {document.facultyAcronym && (
                <span className="px-2 py-0.5 rounded-md bg-gray-100 text-gray-800 text-[11px] font-bold">
                  {document.facultyAcronym}
                </span>
              )}
              {document.subjectName && (
                <span className="text-xs font-semibold text-gray-500 truncate">
                  {document.subjectName}
                  {document.semester ? ` • S${document.semester}` : ""}
                </span>
              )}
            </div>

            <h3 className="text-sm sm:text-base font-extrabold text-gray-900 truncate">
              {document.title}
            </h3>

            <div className="flex items-center flex-wrap gap-3 text-[11px] text-gray-500 mt-0.5">
              {document.authorName && (
                <span className="inline-flex items-center gap-1 font-medium text-gray-700">
                  <User className="w-3 h-3 text-blue-600" />
                  <span>
                    {document.authorRole === "PROFESSOR" ? "Prof. " : ""}
                    {document.authorName}
                  </span>
                </span>
              )}
              <span className="inline-flex items-center gap-1">
                <Eye className="w-3 h-3 text-indigo-500" />
                {document.views ?? 0}
              </span>
              <span className="inline-flex items-center gap-1">
                <Download className="w-3 h-3 text-blue-500" />
                {document.downloads ?? 0}
              </span>
              <span className="inline-flex items-center gap-1">
                <Heart className="w-3 h-3 text-rose-500" />
                {document.likes ?? 0}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isApproved && (
              <LikeButton documentId={document.id} initialLikes={document.likes || 0} />
            )}

            <button
              type="button"
              onClick={() => setIsModalFullscreen((v) => !v)}
              className="p-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 cursor-pointer"
              title={isModalFullscreen ? "تصغير" : "ملء الشاشة"}
            >
              {isModalFullscreen ? (
                <Minimize2 className="w-4 h-4" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
            </button>

            <a
              href={downloadUrl}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t("card.download", "Télécharger")}</span>
            </a>

            <button
              type="button"
              onClick={handleRequestClose}
              aria-label="إغلاق"
              className="p-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Status / Remark Banners */}
        {(document.rejectionReason || document.remarkReason) && (
          <div className="px-4 sm:px-6 py-2.5 bg-amber-50 border-b border-amber-200 flex items-center justify-between gap-2 text-xs text-amber-900">
            <span className="inline-flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
              <span>{document.rejectionReason || document.remarkReason}</span>
            </span>
            {isAdmin && document.remarkReason && (
              <DismissRemarkButton documentId={document.id} onSuccess={handleRequestClose} />
            )}
          </div>
        )}

        {/* Viewer Body */}
        <div className="flex-1 min-h-0 bg-slate-900/5 overflow-hidden relative">
          {isPdf ? (
            <PdfCanvasViewer
              url={directViewerUrl}
              fallbackUrl={sameOriginInlineUrl}
              downloadUrl={downloadUrl}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center p-4 overflow-auto">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={sameOriginInlineUrl}
                alt={document.title}
                className="max-w-full max-h-full object-contain rounded-xl shadow-md"
              />
            </div>
          )}
        </div>

        {/* Footer / Admin Moderation Controls */}
        <div className="px-4 sm:px-6 py-3 border-t border-gray-200 bg-gray-50 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            {isApproved && <PublicRemarkButton documentId={document.id} documentTitle={document.title} />}
            <Link
              href={`/documents/${document.id}`}
              onClick={() => {
                navigatingAwayRef.current = true;
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white hover:bg-gray-100 border border-gray-200 text-xs font-semibold text-gray-700"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>فتح في صفحة مستقلة</span>
            </Link>
          </div>

          {isAdmin && (
            <div className="flex items-center flex-wrap gap-2">
              {document.status !== "APPROVED" && (
                <ApproveButton
                  documentId={document.id}
                  documentTitle={document.title}
                  variant="modal"
                  onSuccess={handleRequestClose}
                />
              )}
              {document.status !== "REJECTED" && (
                <RejectButton
                  documentId={document.id}
                  documentTitle={document.title}
                  variant="modal"
                  onSuccess={handleRequestClose}
                />
              )}
              <DeleteButton
                documentId={document.id}
                documentUrl={document.fileUrl}
                documentTitle={document.title}
                variant="modal"
                onSuccess={handleRequestClose}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
