"use client";

import { useState } from "react";
import { acceptProfessorRulesAction } from "@/actions/authAction";
import { PROFESSOR_RULES_CONTENT } from "@/lib/legalTexts";
import { ShieldCheck, CheckCircle2, Loader2, X, Scale, AlertTriangle } from "lucide-react";

interface ProfessorRulesModalProps {
  isOpen: boolean;
  required?: boolean;
  onAccepted?: () => void;
  onClose?: () => void;
}

export default function ProfessorRulesModal({
  isOpen,
  required = false,
  onAccepted,
  onClose,
}: ProfessorRulesModalProps) {
  const [checked, setChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleConfirm = async () => {
    if (!checked) {
      setError("يرجى تأكيد الموافقة على القوانين أولاً.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await acceptProfessorRulesAction(true);
      if (!res.success) {
        setError(res.error || "تعذر حفظ الموافقة.");
        return;
      }
      onAccepted?.();
    } catch {
      setError("حدث خطأ أثناء الاتصال بالخادم.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs"
    >
      <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white rounded-3xl border border-gray-200 shadow-2xl p-6 sm:p-8 text-start">
        {!required && onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="absolute top-4 ltr:right-4 rtl:left-4 p-2 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        )}

        <div className="flex items-start gap-3.5 mb-5" dir="rtl">
          <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-sm">
            <Scale className="w-6 h-6" />
          </div>
          <div>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200 mb-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              ميثاق الأستاذ — إلزامي قبل النشر
            </span>
            <h2 className="text-xl sm:text-2xl font-extrabold text-gray-900">
              {PROFESSOR_RULES_CONTENT.headingAr}
            </h2>
            <p className="text-xs font-semibold text-gray-500 mt-0.5" dir="ltr">
              {PROFESSOR_RULES_CONTENT.headingFr}
            </p>
          </div>
        </div>

        <p className="text-sm text-gray-700 leading-relaxed mb-4" dir="rtl">
          {PROFESSOR_RULES_CONTENT.introAr}
        </p>

        <div className="space-y-3.5 mb-5">
          {PROFESSOR_RULES_CONTENT.clauses.map((clause) => (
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

        {error && (
          <div className="mb-4 flex items-center gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700" dir="rtl">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {required ? (
          <div className="space-y-4 pt-4 border-t border-gray-200" dir="rtl">
            <label className="flex items-start gap-3 cursor-pointer p-3 rounded-xl bg-blue-50/60 border border-blue-200 hover:bg-blue-50 transition">
              <input
                type="checkbox"
                checked={checked}
                onChange={(e) => {
                  setChecked(e.target.checked);
                  if (e.target.checked) setError(null);
                }}
                className="mt-0.5 w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 shrink-0"
              />
              <span className="text-xs sm:text-sm font-semibold text-gray-800 leading-relaxed">
                {PROFESSOR_RULES_CONTENT.checkboxLabelAr}
                <span className="block text-[11px] font-normal text-gray-500 mt-0.5" dir="ltr">
                  {PROFESSOR_RULES_CONTENT.checkboxLabelFr}
                </span>
              </span>
            </label>

            <button
              type="button"
              disabled={!checked || submitting}
              onClick={handleConfirm}
              className="w-full py-3 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold text-sm shadow-sm flex items-center justify-center gap-2 transition cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>جاري تأكيد الموافقة...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>أوافق على قوانين الأستاذ وأنتقل للنشر المباشر</span>
                </>
              )}
            </button>
          </div>
        ) : (
          <div className="pt-3 border-t border-gray-200 flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl bg-gray-900 hover:bg-gray-800 text-white text-xs sm:text-sm font-bold cursor-pointer"
            >
              إغلاق / Fermer
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
