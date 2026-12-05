"use client";

import { STUDENT_TERMS_CONTENT } from "@/lib/legalTexts";
import { ShieldCheck, X, BookOpenCheck } from "lucide-react";

interface StudentTermsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAcceptAndClose?: () => void;
}

export default function StudentTermsModal({
  isOpen,
  onClose,
  onAcceptAndClose,
}: StudentTermsModalProps) {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white rounded-3xl border border-gray-200 shadow-2xl p-6 sm:p-8 text-start"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق"
          className="absolute top-4 ltr:right-4 rtl:left-4 p-2 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-start gap-3.5 mb-5" dir="rtl">
          <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-sm">
            <BookOpenCheck className="w-6 h-6" />
          </div>
          <div>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 mb-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              شروط الاستخدام والنشر الأكاديمي
            </span>
            <h2 className="text-xl sm:text-2xl font-extrabold text-gray-900">
              {STUDENT_TERMS_CONTENT.headingAr}
            </h2>
            <p className="text-xs font-semibold text-gray-500 mt-0.5" dir="ltr">
              {STUDENT_TERMS_CONTENT.headingFr}
            </p>
          </div>
        </div>

        <p className="text-sm text-gray-700 leading-relaxed mb-4" dir="rtl">
          {STUDENT_TERMS_CONTENT.introAr}
        </p>

        <div className="space-y-3 mb-5">
          {STUDENT_TERMS_CONTENT.clauses.map((clause) => (
            <div
              key={clause.titleAr}
              className="rounded-2xl border border-gray-200 bg-gray-50/70 p-4 space-y-1.5"
            >
              <h3 className="text-sm font-bold text-gray-900" dir="rtl">
                {clause.titleAr}
              </h3>
              <p className="text-xs sm:text-sm text-gray-700 leading-relaxed" dir="rtl">
                {clause.bodyAr}
              </p>
              <p className="text-[11px] text-gray-500 pt-1 border-t border-gray-200/70" dir="ltr">
                <strong>{clause.titleFr}:</strong> {clause.bodyFr}
              </p>
            </div>
          ))}
        </div>

        <div className="pt-4 border-t border-gray-200 flex items-center justify-end gap-2.5" dir="rtl">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs sm:text-sm font-semibold cursor-pointer"
          >
            إغلاق
          </button>
          {onAcceptAndClose && (
            <button
              type="button"
              onClick={onAcceptAndClose}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold cursor-pointer"
            >
              موافق على شروط الاستخدام
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
