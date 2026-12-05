"use client";

import { useEffect, useRef, useState, DragEvent, ChangeEvent, FormEvent } from "react";
import Link from "next/link";
import type { UserRole } from "@prisma/client";
import { NADOR_FACULTIES, getFacultyFilieres, type Faculty, type Filiere, type Semester } from "@/lib/nadorData";
import {
  ALL_DOC_TYPES,
  DOC_TYPE_META,
  PROFESSOR_DOC_TYPES,
  type CanonicalDocType,
} from "@/lib/docTypes";
import {
  CompressionPreset,
  PdfConversionProgress,
  PdfConversionResult,
  convertImagesToCompressedPdf,
} from "@/lib/imageToPdf";
import type { DirectUploadTicket } from "@/lib/storageServer";
import { completeDocumentSubmission } from "@/actions/uploadAction";
import UploadImageQueue, { type ImageQueueItem } from "./UploadImageQueue";
import UploadSuccessModal from "./UploadSuccessModal";
import ProfessorRulesModal from "./ProfessorRulesModal";
import StudentTermsModal from "./StudentTermsModal";
import {
  GraduationCap,
  FileText,
  ImagePlus,
  UploadCloud,
  Trash2,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Clock,
  Scale,
  ShieldAlert,
  BookOpen,
} from "lucide-react";

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

export interface UploadUserProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  facultyAcronym: string | null;
  mustChangePassword: boolean;
  professorRulesAccepted: boolean;
  studentTermsAccepted: boolean;
}

function isPdfFile(file: File): boolean {
  return file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
}

function isRasterImageFile(file: File): boolean {
  const mime = file.type.toLowerCase();
  if (mime === "image/svg+xml") return false;
  return (
    ["image/jpeg", "image/png", "image/webp", "image/gif"].includes(mime) ||
    /\.(png|jpe?g|webp|gif)$/i.test(file.name)
  );
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function computeSha256Hex(file: File): Promise<string | undefined> {
  try {
    const buffer = await file.arrayBuffer();
    const hashBuffer = await crypto.subtle.digest("SHA-256", buffer);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  } catch {
    return undefined;
  }
}

function uploadDirectWithProgress(
  ticket: DirectUploadTicket,
  file: File,
  onProgress: (pct: number) => void
): Promise<{ fileUrl: string; fileKey: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress(Math.min(99, Math.round((event.loaded / event.total) * 100)));
      }
    };

    xhr.onerror = () => {
      reject(new Error("تعذر الاتصال بخادم التخزين السحابي أثناء الرفع المباشر."));
    };

    xhr.onload = () => {
      if (xhr.status < 200 || xhr.status >= 300) {
        reject(new Error(`فشل الرفع المباشر للملف (رمز الحالة ${xhr.status}).`));
        return;
      }

      if (ticket.provider === "s3") {
        onProgress(100);
        resolve({ fileUrl: ticket.publicUrl, fileKey: ticket.fileKey });
        return;
      }

      try {
        const parsed = JSON.parse(xhr.responseText) as {
          secure_url?: string;
          public_id?: string;
        };
        onProgress(100);
        resolve({
          fileUrl: parsed.secure_url || ticket.publicUrl,
          fileKey: parsed.public_id || ticket.fileKey,
        });
      } catch {
        resolve({ fileUrl: ticket.publicUrl, fileKey: ticket.fileKey });
      }
    };

    if (ticket.provider === "s3") {
      xhr.open("PUT", ticket.uploadUrl, true);
      for (const [k, v] of Object.entries(ticket.headers)) {
        xhr.setRequestHeader(k, v);
      }
      xhr.send(file);
    } else {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("api_key", ticket.fields.api_key);
      formData.append("timestamp", ticket.fields.timestamp);
      formData.append("signature", ticket.fields.signature);
      formData.append("folder", ticket.fields.folder);
      formData.append("public_id", ticket.fields.public_id);
      xhr.open("POST", ticket.uploadUrl, true);
      xhr.send(formData);
    }
  });
}

export default function UploadStudioClient({ user }: { user: UploadUserProfile }) {
  const isStudent = user.role === "STUDENT";
  const isProfessor = user.role === "PROFESSOR";

  const allowedTypes: readonly CanonicalDocType[] = isStudent
    ? ["SUMMARY"]
    : isProfessor
      ? PROFESSOR_DOC_TYPES
      : ALL_DOC_TYPES;

  const defaultFaculty =
    NADOR_FACULTIES.find((f) => f.id === user.facultyAcronym) || NADOR_FACULTIES[0];
  const defaultFiliere = getFacultyFilieres(defaultFaculty, "LICENCE")[0];
  const defaultSemester = defaultFiliere?.semesters[0];
  const defaultModule = defaultSemester?.modules[0] || "";

  const [rulesAccepted, setRulesAccepted] = useState<boolean>(
    !isProfessor || user.professorRulesAccepted
  );
  const [showRulesModal, setShowRulesModal] = useState<boolean>(
    isProfessor && !user.professorRulesAccepted
  );
  const [showStudentTerms, setShowStudentTerms] = useState<boolean>(false);

  const [facultyId, setFacultyId] = useState<string>(defaultFaculty.id);
  const [filiereId, setFiliereId] = useState<string>(defaultFiliere?.id || "");
  const [semesterId, setSemesterId] = useState<string>(defaultSemester?.id || "");
  const [selectedModule, setSelectedModule] = useState<string>(defaultModule);
  const [docType, setDocType] = useState<CanonicalDocType>(allowedTypes[0]);
  const [title, setTitle] = useState<string>("");

  // Student can upload existing PDF OR multi-image compress-to-PDF; Professor PDF only
  const [studentInputMode, setStudentInputMode] = useState<"pdf" | "images">("pdf");
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [imageItems, setImageItems] = useState<ImageQueueItem[]>([]);
  const [compressionPreset, setCompressionPreset] = useState<CompressionPreset>("balanced");
  const [compressedResult, setCompressedResult] = useState<PdfConversionResult | null>(null);
  const [conversionProgress, setConversionProgress] = useState<PdfConversionProgress | null>(null);
  const [isConverting, setIsConverting] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const [uploadStage, setUploadStage] = useState<string | null>(null);
  const [uploadProgressPct, setUploadProgressPct] = useState<number>(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successDocument, setSuccessDocument] = useState<{
    id: string;
    title: string;
    fileUrl: string;
    type: string;
    status: string;
  } | null>(null);

  const pdfInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const imageItemsRef = useRef<ImageQueueItem[]>([]);

  useEffect(() => {
    imageItemsRef.current = imageItems;
  }, [imageItems]);

  useEffect(() => {
    return () => {
      for (const item of imageItemsRef.current) {
        URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, []);

  const selectedFacultyObj: Faculty | undefined = NADOR_FACULTIES.find(
    (f) => f.id === facultyId
  );
  const availableFilieres: Filiere[] = getFacultyFilieres(selectedFacultyObj, "LICENCE");
  const selectedFiliereObj: Filiere | undefined = availableFilieres.find(
    (fil) => fil.id === filiereId
  );
  const availableSemesters: Semester[] = selectedFiliereObj?.semesters || [];
  const selectedSemesterObj: Semester | undefined = availableSemesters.find(
    (sem) => sem.id === semesterId
  );
  const availableModules: string[] = selectedSemesterObj?.modules || [];

  const handleFacultyChange = (newFacultyId: string) => {
    setFacultyId(newFacultyId);
    const fac = NADOR_FACULTIES.find((f) => f.id === newFacultyId);
    const firstFil = getFacultyFilieres(fac, "LICENCE")[0];
    const firstSem = firstFil?.semesters[0];
    setFiliereId(firstFil?.id || "");
    setSemesterId(firstSem?.id || "");
    setSelectedModule(firstSem?.modules[0] || "");
  };

  const handleFiliereChange = (newFiliereId: string) => {
    setFiliereId(newFiliereId);
    const fil = availableFilieres.find((f) => f.id === newFiliereId);
    const firstSem = fil?.semesters[0];
    setSemesterId(firstSem?.id || "");
    setSelectedModule(firstSem?.modules[0] || "");
  };

  const handleSemesterChange = (newSemesterId: string) => {
    setSemesterId(newSemesterId);
    const sem = availableSemesters.find((s) => s.id === newSemesterId);
    setSelectedModule(sem?.modules[0] || "");
  };

  const clearImageQueue = () => {
    for (const item of imageItems) {
      URL.revokeObjectURL(item.previewUrl);
    }
    setImageItems([]);
    setCompressedResult(null);
    setConversionProgress(null);
  };

  const appendImagesToQueue = (files: File[]) => {
    const valid = files.filter(isRasterImageFile);
    if (valid.length === 0) {
      setErrorMessage("يرجى اختيار صور صالحة بصيغة JPG أو PNG أو WEBP فقط.");
      return;
    }
    const newItems: ImageQueueItem[] = valid.map((f) => ({
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
      file: f,
      previewUrl: URL.createObjectURL(f),
    }));
    setImageItems((prev) => [...prev, ...newItems]);
    setCompressedResult(null);
    setErrorMessage(null);
    setStudentInputMode("images");
  };

  const handlePdfPick = (file: File) => {
    if (!isPdfFile(file)) {
      setErrorMessage(
        isStudent
          ? "صيغة هذا الملف غير مدعومة كـ PDF. يمكنك رفع PDF أو التبديل إلى خيار دمج الصور."
          : "نشر الأساتذة يقتصر حصراً على ملفات PDF الأكاديمية."
      );
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setErrorMessage("حجم ملف PDF يتجاوز الحد الأقصى المسموح به (25 ميغابايت).");
      return;
    }
    setErrorMessage(null);
    setPdfFile(file);
  };

  const handleFileInput = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (files.length === 0) return;

    if (isStudent && files.every(isRasterImageFile)) {
      appendImagesToQueue(files);
      return;
    }
    if (files.length === 1) {
      handlePdfPick(files[0]);
      return;
    }
    setErrorMessage("يرجى اختيار ملف PDF واحد أو مجموعة صور فقط.");
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files || []);
    if (files.length === 0) return;

    if (isStudent && files.every(isRasterImageFile)) {
      appendImagesToQueue(files);
      return;
    }
    handlePdfPick(files[0]);
  };

  const handleCompressImagesNow = async (
    targetPreset: CompressionPreset = compressionPreset
  ): Promise<PdfConversionResult | null> => {
    if (imageItems.length === 0) return null;
    setIsConverting(true);
    setErrorMessage(null);
    setConversionProgress({ current: 0, total: imageItems.length, phase: "compressing" });

    try {
      const result = await convertImagesToCompressedPdf(
        imageItems.map((i) => i.file),
        {
          preset: targetPreset,
          title: title.trim() || selectedModule || "resume_apodocs",
          onProgress: (p) => setConversionProgress(p),
        }
      );
      setCompressedResult(result);
      return result;
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "حدث خطأ أثناء ضغط وتحويل الصور إلى PDF."
      );
      return null;
    } finally {
      setIsConverting(false);
      setConversionProgress(null);
    }
  };

  const resetForNextSubmission = () => {
    setTitle("");
    setPdfFile(null);
    clearImageQueue();
    setSuccessDocument(null);
    setErrorMessage(null);
    setUploadStage(null);
    setUploadProgressPct(0);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (isProfessor && !rulesAccepted) {
      setShowRulesModal(true);
      return;
    }

    if (title.trim().length < 3) {
      setErrorMessage("يرجى كتابة عنوان واضح للوثيقة (3 أحرف على الأقل).");
      return;
    }

    if (!facultyId || !filiereId || !semesterId || !selectedModule) {
      setErrorMessage("يرجى استكمال اختيار الكلية والشعبة والسداسي والوحدة.");
      return;
    }

    let finalPdf: File | null = null;
    if (isStudent && studentInputMode === "images") {
      if (imageItems.length === 0) {
        setErrorMessage("يرجى إضافة صور الملخص أولاً لتحويلها إلى PDF.");
        return;
      }
      if (compressedResult) {
        finalPdf = compressedResult.file;
      } else {
        const converted = await handleCompressImagesNow();
        if (!converted) return;
        finalPdf = converted.file;
      }
    } else {
      finalPdf = pdfFile;
    }

    if (!finalPdf) {
      setErrorMessage("يرجى إرفاق ملف PDF قبل الإرسال.");
      return;
    }

    if (finalPdf.size > MAX_UPLOAD_BYTES) {
      setErrorMessage("الملف النهائي يتجاوز 25 ميغابايت. اختر ضغطاً أعلى للصور.");
      return;
    }

    setIsSubmitting(true);
    setUploadProgressPct(0);

    try {
      setUploadStage("جاري تجهيز رابط الرفع المباشر...");
      const fileHash = await computeSha256Hex(finalPdf);

      const presignRes = await fetch("/api/uploads/presign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileName: finalPdf.name.endsWith(".pdf") ? finalPdf.name : `${finalPdf.name}.pdf`,
          mimeType: "application/pdf",
          fileSizeBytes: finalPdf.size,
          docType,
          facultyId,
          filiereId,
          semesterId,
          moduleName: selectedModule,
        }),
      });

      const presignData = (await presignRes.json()) as {
        ticket?: DirectUploadTicket;
        error?: string;
      };

      if (!presignRes.ok || !presignData.ticket) {
        setErrorMessage(
          presignData.error || "تعذر تجهيز رابط الرفع المباشر."
        );
        return;
      }

      setUploadStage("جاري رفع ملف PDF مباشرة إلى التخزين السحابي...");
      const uploaded = await uploadDirectWithProgress(
        presignData.ticket,
        finalPdf,
        (pct) => setUploadProgressPct(pct)
      );

      setUploadStage("جاري التحقق من الملف وتسجيل الوثيقة في قاعدة البيانات...");
      const completion = await completeDocumentSubmission({
        title: title.trim(),
        docType,
        facultyId,
        filiereId,
        semesterId,
        moduleName: selectedModule,
        fileUrl: uploaded.fileUrl,
        fileKey: uploaded.fileKey,
        fileSizeBytes: finalPdf.size,
        fileHash,
      });

      if (!completion.success || !completion.document) {
        setErrorMessage(completion.error || "تعذر حفظ بيانات الوثيقة.");
        return;
      }

      setSuccessDocument(completion.document);
      setPdfFile(null);
      clearImageQueue();
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "حدث خطأ غير متوقع أثناء الرفع المباشر."
      );
    } finally {
      setIsSubmitting(false);
      setUploadStage(null);
      setUploadProgressPct(0);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 w-full" dir="rtl">
      {user.mustChangePassword && (
        <div className="mb-6 p-4 rounded-2xl bg-amber-50 border-2 border-amber-300 text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs sm:text-sm">
            <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">تنبيه أمني: كلمة المرور مؤقتة</p>
              <p className="text-amber-900">
                تم إنشاء حسابك أو إعادة تعيينه بكلمة مرور مؤقتة. يُرجى تحديثها بكلمة مرور شخصية من صفحة إعدادات الحساب.
              </p>
            </div>
          </div>
          <Link
            href={user.role === "ADMIN" ? "/admin/security" : "/my-submissions?tab=security"}
            className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shrink-0 text-center"
          >
            تحديث كلمة المرور
          </Link>
        </div>
      )}

      {/* Role Policy Header Banner */}
      <div
        className={`mb-7 rounded-3xl p-5 sm:p-6 border shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
          isStudent
            ? "bg-emerald-50/70 border-emerald-200"
            : "bg-blue-50/70 border-blue-200"
        }`}
      >
        <div className="flex items-start gap-3.5">
          <div
            className={`w-11 h-11 rounded-2xl text-white flex items-center justify-center shrink-0 shadow-xs ${
              isStudent ? "bg-emerald-600" : "bg-blue-600"
            }`}
          >
            {isStudent ? <BookOpen className="w-5 h-5" /> : <GraduationCap className="w-5 h-5" />}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm sm:text-base font-extrabold text-gray-900">
                {user.name}
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                  isStudent
                    ? "bg-white text-emerald-800 border-emerald-200"
                    : "bg-white text-blue-800 border-blue-200"
                }`}
              >
                {user.role === "ADMIN"
                  ? "المدير (نشر مباشر)"
                  : isProfessor
                    ? "حساب أستاذ — نشر مباشر في الفهرس"
                    : "حساب طالب — ملخصات فقط (خاضعة لمراجعة الإدارة)"}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-gray-600 mt-1">
              {isStudent
                ? "يمكنك رفع ملخص PDF جاهز أو تحديد عدة صور لضغطها ودمجها في ملف PDF واحد قبل الإرسال للإدارة."
                : "يمكنك نشر ملفات PDF الأكاديمية (Cours, TD, TP, Exercices, Examens) مباشرة في الفهرس العام لسلك الإجازة."}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isProfessor && (
            <button
              type="button"
              onClick={() => setShowRulesModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 text-xs font-bold cursor-pointer"
            >
              <Scale className="w-3.5 h-3.5" />
              <span>قوانين الأستاذ</span>
            </button>
          )}
          {isStudent && (
            <button
              type="button"
              onClick={() => setShowStudentTerms(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold cursor-pointer"
            >
              <Scale className="w-3.5 h-3.5" />
              <span>شروط الطلبة</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Submission Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-3xl border border-gray-200 shadow-sm p-5 sm:p-8 space-y-7"
      >
        {errorMessage && (
          <div className="flex items-start gap-2.5 p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Section 1: Academic Hierarchy (Licence v1.0) */}
        <section className="space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2 border-b border-gray-100 pb-3">
            <h2 className="text-base sm:text-lg font-extrabold text-gray-900">
              1. المسار الأكاديمي (سلك الإجازة — Licence)
            </h2>
            <span className="px-2.5 py-1 rounded-full bg-gray-100 text-gray-700 text-[11px] font-bold">
              ApoDocs v1.0 Core
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="up-faculty" className="block text-xs font-bold text-gray-700 mb-1.5">
                الكلية / المؤسسة *
              </label>
              <select
                id="up-faculty"
                value={facultyId}
                onChange={(e) => handleFacultyChange(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-300 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {NADOR_FACULTIES.map((fac) => (
                  <option key={fac.id} value={fac.id}>
                    {fac.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="up-filiere" className="block text-xs font-bold text-gray-700 mb-1.5">
                الشعبة / المسلك *
              </label>
              <select
                id="up-filiere"
                value={filiereId}
                onChange={(e) => handleFiliereChange(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-300 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {availableFilieres.map((fil) => (
                  <option key={fil.id} value={fil.id}>
                    {fil.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="up-semester" className="block text-xs font-bold text-gray-700 mb-1.5">
                السداسي *
              </label>
              <select
                id="up-semester"
                value={semesterId}
                onChange={(e) => handleSemesterChange(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-300 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {availableSemesters.map((sem) => (
                  <option key={sem.id} value={sem.id}>
                    {sem.id}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="up-module" className="block text-xs font-bold text-gray-700 mb-1.5">
                الوحدة / المادة *
              </label>
              <select
                id="up-module"
                value={selectedModule}
                onChange={(e) => setSelectedModule(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-300 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {availableModules.map((mod) => (
                  <option key={mod} value={mod}>
                    {mod}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {/* Section 2: Metadata & Allowed DocType */}
        <section className="space-y-4">
          <h2 className="text-base sm:text-lg font-extrabold text-gray-900 border-b border-gray-100 pb-3">
            2. تفاصيل الوثيقة ونوعها
          </h2>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-2">
              نوع الوثيقة المسموح لحسابك *
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
              {allowedTypes.map((typeCode) => {
                const meta = DOC_TYPE_META[typeCode];
                const selected = docType === typeCode;
                return (
                  <button
                    key={typeCode}
                    type="button"
                    onClick={() => setDocType(typeCode)}
                    className={`p-3 rounded-2xl border text-center transition cursor-pointer ${
                      selected
                        ? `${meta.badgeBg} ${meta.badgeText} ${meta.badgeBorder} ring-2 ring-blue-500/40 font-extrabold`
                        : "bg-gray-50 border-gray-200 text-gray-700 hover:bg-gray-100 font-semibold"
                    }`}
                  >
                    <div className="text-xs sm:text-sm">{meta.labelFr}</div>
                    <div className="text-[11px] opacity-85 mt-0.5">{meta.labelAr}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="up-title" className="block text-xs font-bold text-gray-700 mb-1.5">
              عنوان الوثيقة *
            </label>
            <input
              id="up-title"
              type="text"
              required
              minLength={3}
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                isStudent
                  ? "مثال: ملخص شامل لوحدة Microéconomie 1 - الفصل الأول"
                  : "مثال: Cours Chapitre 1 - Algèbre Linéaire (ou Examen + Correction)"
              }
              className="w-full px-4 py-2.5 rounded-xl bg-gray-50 border border-gray-300 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </section>

        {/* Section 3: File Selection / Multi-Image Compress-to-PDF */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-100 pb-3">
            <h2 className="text-base sm:text-lg font-extrabold text-gray-900">
              3. {isStudent ? "ملف الملخص (PDF أو تحويل الصور إلى PDF)" : "ملف PDF الأكاديمي (حد أقصى 25 Mo)"}
            </h2>

            {isStudent && (
              <div className="inline-flex rounded-xl bg-gray-100 p-1 border border-gray-200">
                <button
                  type="button"
                  onClick={() => {
                    setStudentInputMode("pdf");
                    clearImageQueue();
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                    studentInputMode === "pdf"
                      ? "bg-white text-blue-700 shadow-xs"
                      : "text-gray-600"
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>PDF جاهز</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStudentInputMode("images");
                    setPdfFile(null);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                    studentInputMode === "images"
                      ? "bg-white text-emerald-700 shadow-xs"
                      : "text-gray-600"
                  }`}
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>دمج وضغط الصور إلى PDF</span>
                </button>
              </div>
            )}
          </div>

          <input
            ref={pdfInputRef}
            type="file"
            accept=".pdf,application/pdf"
            onChange={handleFileInput}
            className="hidden"
          />
          <input
            ref={imageInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            multiple
            onChange={handleFileInput}
            className="hidden"
          />

          {isStudent && studentInputMode === "images" && imageItems.length > 0 ? (
            <UploadImageQueue
              items={imageItems}
              preset={compressionPreset}
              onPresetChange={(p) => {
                setCompressionPreset(p);
                setCompressedResult(null);
              }}
              compressedResult={compressedResult}
              conversionProgress={conversionProgress}
              isConverting={isConverting}
              onAddMore={() => imageInputRef.current?.click()}
              onRemoveItem={(id) => {
                setImageItems((prev) => {
                  const target = prev.find((i) => i.id === id);
                  if (target) URL.revokeObjectURL(target.previewUrl);
                  return prev.filter((i) => i.id !== id);
                });
                setCompressedResult(null);
              }}
              onMoveItem={(from, to) => {
                setImageItems((prev) => {
                  const next = [...prev];
                  const [moved] = next.splice(from, 1);
                  next.splice(to, 0, moved);
                  return next;
                });
                setCompressedResult(null);
              }}
              onReverseOrder={() => {
                setImageItems((prev) => [...prev].reverse());
                setCompressedResult(null);
              }}
              onClearAll={clearImageQueue}
              onCompressNow={() => void handleCompressImagesNow()}
              formatFileSize={formatFileSize}
            />
          ) : (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => {
                if (isStudent && studentInputMode === "images") {
                  imageInputRef.current?.click();
                } else {
                  pdfInputRef.current?.click();
                }
              }}
              className={`border-2 border-dashed rounded-3xl p-8 text-center transition cursor-pointer ${
                isDragging
                  ? "border-blue-500 bg-blue-50/70"
                  : pdfFile
                    ? "border-emerald-400 bg-emerald-50/40"
                    : "border-gray-300 hover:border-blue-400 bg-gray-50/60"
              }`}
            >
              {pdfFile ? (
                <div className="flex flex-col items-center gap-2">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-bold text-gray-900">{pdfFile.name}</p>
                  <p className="text-xs text-gray-500">{formatFileSize(pdfFile.size)} • PDF</p>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPdfFile(null);
                    }}
                    className="mt-1 inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-red-50 text-red-700 text-xs font-bold hover:bg-red-100 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>إزالة الملف</span>
                  </button>
                </div>
              ) : isStudent && studentInputMode === "images" ? (
                <div className="flex flex-col items-center gap-2">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                    <ImagePlus className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-bold text-gray-900">
                    اختر صور الملخص (JPG, PNG, WEBP) لضغطها ودمجها في ملف PDF واحد
                  </p>
                  <p className="text-xs text-gray-500">
                    يمكنك ترتيب الصفحات ومعاينتها وضغط الحجم مباشرة داخل التطبيق
                  </p>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2">
                  <div className="w-12 h-12 rounded-2xl bg-blue-100 text-blue-700 flex items-center justify-center">
                    <UploadCloud className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-bold text-gray-900">
                    اسحب وأفلت ملف PDF هنا أو اضغط للاختيار
                  </p>
                  <p className="text-xs text-gray-500">
                    ملفات PDF فقط • حد أقصى 25 Mo • رفع مباشر وسريع إلى التخزين السحابي
                  </p>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Upload Progress Bar */}
        {isSubmitting && (
          <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-blue-900">
              <span className="inline-flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                {uploadStage || "جاري المعالجة..."}
              </span>
              {uploadProgressPct > 0 && <span>{uploadProgressPct}%</span>}
            </div>
            <div className="w-full h-2 rounded-full bg-blue-100 overflow-hidden">
              <div
                className="h-full bg-blue-600 transition-all duration-200"
                style={{ width: `${Math.max(8, uploadProgressPct)}%` }}
              />
            </div>
          </div>
        )}

        {/* Submit Button */}
        <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-gray-500 inline-flex items-center gap-1.5">
            {isStudent ? (
              <>
                <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                <span>سيتم إرسال الملخص لقائمة المراجعة الإدارية قبل النشر.</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>يُنشر ملف PDF مباشرة في الفهرس العام فور إتمام الرفع.</span>
              </>
            )}
          </p>

          <button
            type="submit"
            disabled={isSubmitting || isConverting}
            className={`px-7 py-3.5 rounded-2xl text-white font-extrabold text-sm shadow-md flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50 ${
              isStudent
                ? "bg-emerald-600 hover:bg-emerald-700"
                : "bg-blue-600 hover:bg-blue-700"
            }`}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>جاري الرفع المباشر...</span>
              </>
            ) : (
              <>
                <UploadCloud className="w-4 h-4" />
                <span>
                  {isStudent
                    ? studentInputMode === "images" && !compressedResult
                      ? "ضغط الصور وإرسال الملخص للمراجعة"
                      : "إرسال الملخص للمراجعة"
                    : "نشر الوثيقة مباشرة"}
                </span>
              </>
            )}
          </button>
        </div>
      </form>

      <ProfessorRulesModal
        isOpen={showRulesModal}
        required={!rulesAccepted}
        onAccepted={() => {
          setRulesAccepted(true);
          setShowRulesModal(false);
        }}
        onClose={() => setShowRulesModal(false)}
      />

      <StudentTermsModal
        isOpen={showStudentTerms}
        onClose={() => setShowStudentTerms(false)}
      />

      <UploadSuccessModal
        document={successDocument}
        onClose={() => setSuccessDocument(null)}
        onUploadAnother={resetForNextSubmission}
      />
    </div>
  );
}
