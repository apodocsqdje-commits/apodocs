"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  X,
  ExternalLink,
  Download,
  User,
  Lock,
  Maximize2,
  Minimize2,
  AlertCircle,
  Flag,
} from "lucide-react";
import LikeButton from "./LikeButton";
import ApproveButton from "./ApproveButton";
import RejectButton from "./RejectButton";
import DeleteButton from "./DeleteButton";
import FlagButton from "./FlagButton";
import PublicRemarkButton from "./PublicRemarkButton";
import EnhanceQualityButton from "./EnhanceQualityButton";
import PdfCanvasViewer from "./PdfCanvasViewer";
import { DismissRemarkButton } from "./SuperAdminRemarkActions";
import type { AdminPermissions } from "@/lib/adminPermissions";
import { useI18n } from "@/lib/i18nContext";

export interface PreviewDocumentData {
  id: string;
  title: string;
  type: string;
  fileUrl: string;
  status?: string;
  realName?: string | null;
  authorName?: string | null;
  rejectionReason?: string | null;
  rejectedBy?: string | null;
  remarkReason?: string | null;
  remarkBy?: string | null;
  likes?: number;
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
  adminPermissions?: AdminPermissions;
}

const typeLabelKeys: Record<string, { key: string; fallback: string }> = {
  COURSE: { key: "type.course", fallback: "Cours" },
  EXAM: { key: "type.exam", fallback: "Examen" },
  TD_TP: { key: "type.td_tp", fallback: "TD / TP" },
  SUMMARY: { key: "type.summary", fallback: "Résumé" },
};

export default function DocumentPreviewModal({
  document,
  isOpen,
  onClose,
  isAdmin = false,
  adminPermissions,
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

  // Sync non-state navigation refs whenever the modal opens for a document
  useEffect(() => {
    if (isOpen && document?.id) {
      navigatingAwayRef.current = false;
      closingViaPopstateRef.current = false;
    }
  }, [isOpen, document?.id]);

  // Push history entry so mobile Back closes the modal cleanly instead of exiting PWA
  useEffect(() => {
    if (!isOpen || !document) return;

    window.history.pushState({ modalPreview: document.id }, "");
    pushedHistoryRef.current = true;
    window.document.body.style.overflow = "hidden";

    const handlePopState = () => {
      closingViaPopstateRef.current = true;
      pushedHistoryRef.current = false;
      setIsModalFullscreen(false);
      onClose();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (isModalFullscreen) {
          setIsModalFullscreen(false);
        } else {
          handleRequestClose();
        }
      }
    };

    window.addEventListener("popstate", handlePopState);
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("popstate", handlePopState);
      window.removeEventListener("keydown", handleKeyDown);
      window.document.body.style.overflow = "unset";
    };
  }, [isOpen, document, isModalFullscreen, onClose, handleRequestClose]);

  if (!isOpen || !document) return null;

  const isPdf =
    /\.pdf($|\?)/i.test(document.fileUrl) || document.fileUrl.includes("/raw/upload/");
  const downloadHref = `/api/documents/${document.id}/download`;
  const inlinePdfHref = `/api/documents/${document.id}/download?inline=1`;
  const typeMeta = typeLabelKeys[document.type];
  const typeLabel = typeMeta ? t(typeMeta.key, typeMeta.fallback) : document.type;

  const canApprove = adminPermissions ? adminPermissions.canApprove : isAdmin;
  const canReject = adminPermissions ? adminPermissions.canReject : isAdmin;
  const canDelete = adminPermissions
    ? adminPermissions.canDelete
    : false;
  const canFlag = adminPermissions
    ? !adminPermissions.canDelete && adminPermissions.canFlag
    : false;
  const isSuperAdmin = adminPermissions?.role === "SUPER_ADMIN";

  return (
    <div
      role="dialog"
      aria-modal="true"
      className={`fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs animate-in fade-in duration-150 ${
        isModalFullscreen ? "p-0" : "p-2 sm:p-4 md:p-6"
      }`}
      onClick={handleRequestClose}
    >
      <div
        className={`relative w-full bg-white shadow-2xl border border-gray-200 flex flex-col overflow-hidden animate-in zoom-in-95 duration-150 will-change-transform ${
          isModalFullscreen
            ? "max-w-none h-dvh rounded-none border-0"
            : "max-w-4xl h-[92dvh] sm:h-[90vh] rounded-2xl"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header (No "..." truncation!) */}
        <div className="px-3.5 sm:px-5 py-3 border-b border-gray-200 flex flex-wrap items-start sm:items-center justify-between gap-2.5 bg-white shrink-0">
          <div className="min-w-0 flex-1 basis-56">
            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap mb-1">
              <span className="px-2 py-0.5 rounded text-[10px] sm:text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                {typeLabel}
              </span>
              {document.status === "PENDING" && (
                <span className="px-2 py-0.5 rounded text-[10px] sm:text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                  {t("myuploads.pending", "En attente de validation")}
                </span>
              )}
              {document.status === "APPROVED" && (
                <span className="px-2 py-0.5 rounded text-[10px] sm:text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {t("myuploads.approved", "Approuvé")}
                </span>
              )}
              {document.status === "REJECTED" && (
                <span className="px-2 py-0.5 rounded text-[10px] sm:text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                  {t("myuploads.rejected", "Rejeté")}
                </span>
              )}
            </div>

            <h2 className="text-sm sm:text-base md:text-lg font-bold text-gray-900 leading-snug break-words">
              {document.title}
            </h2>

            <div className="flex items-center gap-x-2 gap-y-0.5 text-xs text-gray-500 pt-1 flex-wrap">
              {document.facultyAcronym && (
                <span className="font-semibold text-gray-700">{document.facultyAcronym}</span>
              )}
              {document.departmentName && (
                <>
                  <span>•</span>
                  <span className="break-words">{document.departmentName}</span>
                </>
              )}
              {document.semester && (
                <>
                  <span>•</span>
                  <span className="font-semibold text-blue-600">S{document.semester}</span>
                </>
              )}
              {document.subjectName && (
                <>
                  <span>•</span>
                  <span className="font-medium text-blue-700 break-words">
                    {document.subjectName}
                  </span>
                </>
              )}
              {(!isAdmin || isSuperAdmin) && (
                <>
                  <span>•</span>
                  <span className="inline-flex items-center gap-1">
                    <User className="w-3 h-3 text-blue-500" />
                    <span>{document.authorName || t("card.default_author", "طالب")}</span>
                  </span>
                </>
              )}
              {isSuperAdmin && document.realName && (
                <span className="inline-flex items-center gap-1 font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded text-[10px]">
                  <Lock className="w-2.5 h-2.5 text-amber-600" />
                  <span>
                    {t("documentViewer.admin_real_name", "Réel:")} {document.realName}
                  </span>
                </span>
              )}
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 self-end sm:self-center flex-wrap">
            {(!isAdmin || isSuperAdmin) && (
              <LikeButton documentId={document.id} initialLikes={document.likes || 0} size="sm" />
            )}

            {!isAdmin && (
              <PublicRemarkButton
                documentId={document.id}
                documentTitle={document.title}
                variant="button"
              />
            )}

            <button
              type="button"
              onClick={() => setIsModalFullscreen((v) => !v)}
              className="p-2 sm:px-2.5 rounded-xl text-gray-700 hover:text-gray-900 hover:bg-gray-100 border border-gray-200 transition text-xs font-semibold inline-flex items-center gap-1 cursor-pointer active:scale-95"
              title={
                isModalFullscreen
                  ? t("card.exit_fullscreen", "Réduire")
                  : t("card.fullscreen", "Plein écran")
              }
            >
              {isModalFullscreen ? (
                <Minimize2 className="w-4 h-4" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
              <span className="hidden md:inline">
                {isModalFullscreen
                  ? t("card.exit_fullscreen", "Réduire")
                  : t("card.fullscreen", "Plein écran")}
              </span>
            </button>

            <Link
              href={`/documents/${document.id}`}
              onClick={() => {
                navigatingAwayRef.current = true;
                pushedHistoryRef.current = false;
                onClose();
              }}
              className="p-2 rounded-xl text-gray-500 hover:text-gray-900 hover:bg-gray-100 border border-gray-200 transition text-xs font-semibold inline-flex items-center gap-1 cursor-pointer active:scale-95"
              title={t("documentViewer.dedicated_page", "Page dédiée")}
            >
              <ExternalLink className="w-4 h-4" />
            </Link>

            <a
              href={downloadHref}
              download
              className="p-2 sm:px-3 rounded-xl bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-xs font-semibold shadow-xs transition inline-flex items-center gap-1 cursor-pointer active:scale-95"
              title={t("card.download", "Télécharger le fichier")}
            >
              <Download className="w-4 h-4" />
              <span className="hidden sm:inline">{t("card.download", "Télécharger")}</span>
            </a>

            <button
              type="button"
              onClick={handleRequestClose}
              className="p-2 sm:p-2.5 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer transition active:scale-95"
              aria-label={t("card.close", "Fermer")}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Rejection / Flag Notice Banner inside modal */}
        {document.status === "REJECTED" && document.rejectionReason && (
          <div className="px-4 py-2.5 bg-rose-50 border-b border-rose-200 text-xs text-rose-900 flex items-start gap-2 shrink-0">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">
                {t("myuploads.rejection_reason_label", "Motif du rejet :")}
              </span>{" "}
              <span>{document.rejectionReason}</span>
              {isAdmin && document.rejectedBy && (
                <span className="text-rose-700 ml-1">(@{document.rejectedBy})</span>
              )}
            </div>
          </div>
        )}

        {isAdmin && document.remarkReason && (
          <div className="px-4 py-2.5 bg-amber-50 border-b border-amber-200 text-xs text-amber-950 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-start gap-2">
              <Flag className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold">Remarque @{document.remarkBy || "mod"} :</span>{" "}
                <span>{document.remarkReason}</span>
              </div>
            </div>
            {isSuperAdmin && (
              <DismissRemarkButton documentId={document.id} onSuccess={handleRequestClose} />
            )}
          </div>
        )}

        {/* Modal Body / Viewer */}
        <div className="flex-1 bg-slate-100 overflow-hidden flex items-center justify-center relative">
          {isPdf ? (
            <PdfCanvasViewer
              url={document.fileUrl}
              fallbackUrl={inlinePdfHref}
              downloadUrl={downloadHref}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center overflow-auto p-2 sm:p-4">
              <img
                src={document.fileUrl}
                alt={document.title}
                className="max-w-full max-h-full object-contain rounded-xl shadow-md border border-gray-200 bg-white"
              />
            </div>
          )}
        </div>

        {/* Admin Quick Action Footer */}
        {isAdmin && (
          <div className="px-4 sm:px-5 py-3 border-t border-gray-200 bg-gray-50 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <span className="text-xs text-gray-500">
              Modération directe depuis la prévisualisation
            </span>

            <div className="flex flex-wrap items-center gap-2">
              {(adminPermissions?.role === "SUPER_ADMIN" || adminPermissions?.canEnhance) && (
                <EnhanceQualityButton
                  documentId={document.id}
                  documentTitle={document.title}
                  fileUrl={document.fileUrl}
                  variant="modal"
                  onSuccess={handleRequestClose}
                />
              )}

              {document.status !== "REJECTED" && canReject && (
                <RejectButton
                  documentId={document.id}
                  documentTitle={document.title}
                  variant="modal"
                  onSuccess={handleRequestClose}
                />
              )}

              {document.status !== "APPROVED" && canApprove && (
                <ApproveButton
                  documentId={document.id}
                  documentTitle={document.title}
                  variant="modal"
                  onSuccess={handleRequestClose}
                />
              )}

              {canDelete && (
                <DeleteButton
                  documentId={document.id}
                  documentUrl={document.fileUrl}
                  documentTitle={document.title}
                  requireReason={adminPermissions?.role === "MODERATOR"}
                  variant="modal"
                  onSuccess={handleRequestClose}
                />
              )}

              {canFlag && (
                <FlagButton
                  documentId={document.id}
                  documentTitle={document.title}
                  alreadyFlagged={Boolean(document.remarkReason)}
                  variant="modal"
                  onSuccess={handleRequestClose}
                />
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
