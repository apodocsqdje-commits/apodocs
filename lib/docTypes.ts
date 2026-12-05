export type CanonicalDocType =
  | "COURSE"
  | "TD"
  | "TP"
  | "EXERCICES"
  | "EXAM"
  | "SUMMARY";

export const ALL_DOC_TYPES: readonly CanonicalDocType[] = [
  "COURSE",
  "TD",
  "TP",
  "EXERCICES",
  "EXAM",
  "SUMMARY",
] as const;

export const PROFESSOR_DOC_TYPES: readonly CanonicalDocType[] = [
  "COURSE",
  "TD",
  "TP",
  "EXERCICES",
  "EXAM",
] as const;

export const STUDENT_DOC_TYPES: readonly CanonicalDocType[] = ["SUMMARY"] as const;

export interface DocTypeMeta {
  id: CanonicalDocType;
  labelKey: string;
  labelFr: string;
  labelAr: string;
  labelEn: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  solidBg: string;
}

export const DOC_TYPE_META: Record<CanonicalDocType, DocTypeMeta> = {
  COURSE: {
    id: "COURSE",
    labelKey: "type.course",
    labelFr: "Cours",
    labelAr: "دروس ومحاضرات",
    labelEn: "Course Notes",
    badgeBg: "bg-blue-500/10",
    badgeText: "text-blue-700",
    badgeBorder: "border-blue-200",
    solidBg: "bg-blue-600",
  },
  TD: {
    id: "TD",
    labelKey: "type.td",
    labelFr: "TD",
    labelAr: "أعمال موجهة (TD)",
    labelEn: "TD",
    badgeBg: "bg-indigo-500/10",
    badgeText: "text-indigo-700",
    badgeBorder: "border-indigo-200",
    solidBg: "bg-indigo-600",
  },
  TP: {
    id: "TP",
    labelKey: "type.tp",
    labelFr: "TP",
    labelAr: "أعمال تطبيقية (TP)",
    labelEn: "TP / Labs",
    badgeBg: "bg-purple-500/10",
    badgeText: "text-purple-700",
    badgeBorder: "border-purple-200",
    solidBg: "bg-purple-600",
  },
  EXERCICES: {
    id: "EXERCICES",
    labelKey: "type.exercices",
    labelFr: "Exercices",
    labelAr: "سلاسل التمارين",
    labelEn: "Exercises",
    badgeBg: "bg-cyan-500/10",
    badgeText: "text-cyan-800",
    badgeBorder: "border-cyan-200",
    solidBg: "bg-cyan-600",
  },
  EXAM: {
    id: "EXAM",
    labelKey: "type.exam",
    labelFr: "Examens",
    labelAr: "امتحانات",
    labelEn: "Exams",
    badgeBg: "bg-amber-500/10",
    badgeText: "text-amber-800",
    badgeBorder: "border-amber-200",
    solidBg: "bg-amber-600",
  },
  SUMMARY: {
    id: "SUMMARY",
    labelKey: "type.summary",
    labelFr: "Résumés",
    labelAr: "ملخصات",
    labelEn: "Summaries",
    badgeBg: "bg-emerald-500/10",
    badgeText: "text-emerald-800",
    badgeBorder: "border-emerald-200",
    solidBg: "bg-emerald-600",
  },
};

export function isCanonicalDocType(value: string): value is CanonicalDocType {
  return ALL_DOC_TYPES.includes(value as CanonicalDocType);
}

export function isProfessorAllowedDocType(value: string): value is CanonicalDocType {
  return PROFESSOR_DOC_TYPES.includes(value as CanonicalDocType);
}

export function isStudentAllowedDocType(value: string): value is CanonicalDocType {
  return STUDENT_DOC_TYPES.includes(value as CanonicalDocType);
}
