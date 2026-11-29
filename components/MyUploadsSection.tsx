"use client";

import { useState, useEffect } from "react";
import { getMyUploads } from "@/actions/getMyUploadsAction";
import { useI18n } from "@/lib/i18nContext";
import {
  UploadCloud,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ChevronRight,
  Eye,
} from "lucide-react";
import DocumentPreviewModal, { PreviewDocumentData } from "./DocumentPreviewModal";
import type { DocumentCardItem } from "./DocumentCard";

export default function MyUploadsSection({
  refreshTrigger = 0,
}: {
  refreshTrigger?: number;
}) {
  const [uploads, setUploads] = useState<DocumentCardItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDoc, setSelectedDoc] = useState<PreviewDocumentData | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const { t, isRTL } = useI18n();

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const token = localStorage.getItem("apodocs_token") || undefined;
        let ids: string[] = [];
        const stored = localStorage.getItem("apodocs_my_uploads");
        if (stored) {
          try {
            const parsed = JSON.parse(stored);
            if (Array.isArray(parsed)) ids = parsed;
          } catch {
            // Ignore JSON errors
          }
        }

        if (!token && ids.length === 0) {
          if (active) {
            setUploads([]);
            setLoading(false);
          }
          return;
        }

        const data = await getMyUploads(ids, token);
        if (active) setUploads(data);
      } catch {
        if (active) setUploads([]);
      } finally {
        if (active) setLoading(false);
      }
    };

    const timer = window.setTimeout(() => {
      void load();
    }, 0);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [refreshTrigger]);

  if (loading || uploads.length === 0) {
    return null;
  }

  const pendingCount = uploads.filter((u) => u.status === "PENDING").length;
  const rejectedCount = uploads.filter((u) => u.status === "REJECTED").length;

  return (
    <div className="mb-8 bg-gradient-to-r from-blue-50/70 via-indigo-50/40 to-white rounded-2xl border border-blue-100 p-5 shadow-xs">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs">
              <UploadCloud className="w-4 h-4" />
            </span>
            <h2 className="text-base sm:text-lg font-bold text-gray-900">
              {t("myuploads.title", "Mes Téléversements")} ({uploads.length})
            </h2>
            {pendingCount > 0 && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200">
                <Clock className="w-3 h-3" />
                <span>
                  {pendingCount} {t("myuploads.pending_filter", "en attente")}
                </span>
              </span>
            )}
            {rejectedCount > 0 && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-200">
                <XCircle className="w-3 h-3" />
                <span>
                  {rejectedCount} {t("myuploads.rejected_badge", "rejeté(s)")}
                </span>
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-gray-600">
            {t(
              "myuploads.subtitle",
              "Retrouvez ici tous les documents que vous avez partagés. Vos documents en attente sont visibles pour vous mais restent masqués du public jusqu'à leur validation."
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 active:bg-gray-100 transition cursor-pointer self-start sm:self-auto shadow-2xs select-none"
        >
          <span>
            {isOpen
              ? t("myuploads.hide_list", "Masquer la section")
              : t("myuploads.show_list", "Afficher mes fichiers")}
          </span>
          <ChevronRight
            className={`w-3.5 h-3.5 transition-transform ${
              isOpen ? "rotate-90" : isRTL ? "rotate-180" : ""
            }`}
          />
        </button>
      </div>

      {/* Uploads List Cards */}
      {isOpen && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-3 border-t border-blue-100/60 animate-in fade-in duration-200">
          {uploads.map((doc) => {
            const isPending = doc.status === "PENDING";
            const isRejected = doc.status === "REJECTED";
            const faculty = doc.subject?.department?.faculty;
            const department = doc.subject?.department;
            const subject = doc.subject;

            return (
              <div
                key={doc.id}
                className="bg-white rounded-xl border border-gray-200 p-4 hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div>
                  {/* Status Banner */}
                  <div className="flex items-center justify-between gap-2 mb-2">
                    {isPending ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                        <Clock className="w-3 h-3 shrink-0" />
                        <span>{t("myuploads.pending", "En cours de révision")}</span>
                      </span>
                    ) : isRejected ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                        <XCircle className="w-3 h-3 shrink-0 text-rose-600" />
                        <span>{t("myuploads.rejected", "Rejeté")}</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <CheckCircle2 className="w-3 h-3 shrink-0 text-emerald-600" />
                        <span>{t("myuploads.approved", "Vérifié & Public")}</span>
                      </span>
                    )}

                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-700">
                      {doc.type}
                    </span>
                  </div>

                  <h3
                    className="font-bold text-sm text-gray-900 line-clamp-2 mb-1"
                    title={doc.title}
                  >
                    {doc.title}
                  </h3>

                  <div className="flex items-center gap-1.5 text-xs text-gray-500 mb-2 flex-wrap">
                    <span className="font-semibold text-gray-700">
                      {faculty?.acronym || "UMP"}
                    </span>
                    {department?.name && (
                      <>
                        <span>•</span>
                        <span className="truncate max-w-[120px]">{department.name}</span>
                      </>
                    )}
                    {subject?.name && (
                      <>
                        <span>•</span>
                        <span className="text-blue-600 truncate max-w-[120px]">
                          {subject.name}
                        </span>
                      </>
                    )}
                  </div>

                  {isRejected && doc.rejectionReason && (
                    <div className="mt-2 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-[11px] text-rose-800 flex items-start gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold block">
                          {t("myuploads.rejection_reason_label", "Motif du rejet :")}
                        </span>
                        <span className="leading-snug">{doc.rejectionReason}</span>
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-gray-100 flex items-center justify-between mt-2">
                  <span className="text-[11px] text-gray-400">
                    {new Date(doc.createdAt).toLocaleDateString()}
                  </span>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDoc({
                        id: doc.id,
                        title: doc.title,
                        type: doc.type,
                        fileUrl: doc.fileUrl,
                        status: doc.status,
                        authorName: doc.authorName,
                        rejectionReason: doc.rejectionReason,
                        rejectedBy: doc.rejectedBy,
                        likes: doc.likes,
                        createdAt: doc.createdAt,
                        facultyAcronym: faculty?.acronym,
                        departmentName: department?.name,
                        subjectName: subject?.name,
                        semester: subject?.semester,
                      });
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gray-50 hover:bg-blue-50 text-gray-700 hover:text-blue-600 text-xs font-semibold border border-gray-200 transition cursor-pointer active:scale-95 select-none"
                  >
                    <Eye className="w-3 h-3" />
                    <span>{t("card.quick_preview", "Aperçu")}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Document Preview Modal */}
      <DocumentPreviewModal
        document={selectedDoc}
        isOpen={Boolean(selectedDoc)}
        onClose={() => setSelectedDoc(null)}
      />
    </div>
  );
}
