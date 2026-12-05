"use client";

import { useEffect } from "react";
import Link from "next/link";
import { CheckCircle2, Eye, FileText, PlusCircle, X, Clock } from "lucide-react";

interface UploadSuccessModalProps {
  document: {
    id: string;
    title: string;
    fileUrl: string;
    type: string;
    status: string;
  } | null;
  onClose: () => void;
  onUploadAnother: () => void;
}

export default function UploadSuccessModal({
  document,
  onClose,
  onUploadAnother,
}: UploadSuccessModalProps) {
  useEffect(() => {
    if (!document) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [document, onClose]);

  if (!document) return null;

  const isPublishedLive = document.status === "APPROVED";

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-gray-200 p-6 sm:p-7 text-center animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق"
          className="absolute top-3.5 ltr:right-3.5 rtl:left-3.5 p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div
          className={`w-14 h-14 mx-auto rounded-2xl flex items-center justify-center mb-4 shadow-xs ${
            isPublishedLive
              ? "bg-emerald-100 text-emerald-600"
              : "bg-blue-100 text-blue-600"
          }`}
        >
          {isPublishedLive ? (
            <CheckCircle2 className="w-8 h-8" />
          ) : (
            <Clock className="w-8 h-8" />
          )}
        </div>

        <h3 className="text-lg sm:text-xl font-extrabold text-gray-900">
          {isPublishedLive
            ? "تم النشر المباشر في الفهرس!"
            : "تم إرسال الملخص للمراجعة!"}
        </h3>

        <p className="mt-2 text-xs sm:text-sm text-gray-600 leading-relaxed">
          {isPublishedLive
            ? "أصبحت الوثيقة متاحة فوراً لطلبة الإجازة للتصفح والتحميل في الفهرس العام."
            : "ملخصك الآن في قائمة مراجعة الإدارة وسينشر فور اعتماده."}
        </p>

        <div className="mt-4 px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200 flex items-center justify-center gap-2 text-xs font-semibold text-gray-800">
          <FileText className="w-4 h-4 text-blue-600 shrink-0" />
          <span className="truncate">{document.title}</span>
        </div>

        <div className="mt-6 flex flex-col gap-2.5">
          <Link
            href={`/documents/${document.id}`}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-sm transition cursor-pointer"
          >
            <Eye className="w-4 h-4" />
            <span>معاينة الوثيقة الآن</span>
          </Link>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onUploadAnother}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs sm:text-sm font-semibold transition cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              <span>رفع وثيقة أخرى</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs sm:text-sm font-semibold transition cursor-pointer"
            >
              <span>حسناً</span>
            </button>
          </div>

          <Link
            href="/my-submissions"
            className="text-xs font-semibold text-blue-600 hover:underline pt-1"
          >
            متابعة حالة منشوراتي
          </Link>
        </div>
      </div>
    </div>
  );
}
