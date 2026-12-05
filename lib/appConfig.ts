export const APP_VERSION = "ApoDocs v1.0";
export const APP_EDITION_LABEL = "ApoDocs v1.0 — Academic Core Edition (Licence / Undergraduate Pilot)";
export const APP_EDITION_AR = "الإصدار ApoDocs v1.0 — النواة الأكاديمية (مسلك الإجازة)";
export const APP_EDITION_FR = "ApoDocs v1.0 — Édition Académique (Cycle Licence)";
export const APP_DOMAIN = "apodocs.velixir.run";
export const APP_URL = "https://apodocs.velixir.run";

export const CONTACT_EMAIL = "contact@apodocs.qd.je";
export const INSTAGRAM_HANDLE = "apodocs.nador";
export const INSTAGRAM_URL = `https://www.instagram.com/${INSTAGRAM_HANDLE}/`;

export type DegreeTrackCode = "LICENCE" | "LICENCE_EXCELLENCE" | "MASTER";

export interface DegreeTrackConfig {
  id: DegreeTrackCode;
  active: boolean;
  labelAr: string;
  labelFr: string;
  labelEn: string;
  noteAr: string;
  noteFr: string;
}

/**
 * Scope configuration structured for clean expansion from Licence Core v1.0
 * to Licences d'Excellence and Master (including Master's thesis/memoir deposits).
 */
export const DEGREE_TRACKS: readonly DegreeTrackConfig[] = [
  {
    id: "LICENCE",
    active: true,
    labelAr: "سلك الإجازة (Licence)",
    labelFr: "Cycle Licence",
    labelEn: "Bachelor / Licence",
    noteAr: "النطاق النشط للإصدار v1.0 عبر كليات الناظور الأربع (FEGN, FLLAN, FSAN, FSJPN).",
    noteFr: "Périmètre actif de la version v1.0 sur les 4 facultés de Nador.",
  },
  {
    id: "LICENCE_EXCELLENCE",
    active: false,
    labelAr: "إجازات التميّز (قريباً)",
    labelFr: "Licences d'Excellence (Bientôt)",
    labelEn: "Licences d'Excellence (Soon)",
    noteAr: "هيكل مدمج مسبقاً للتوسع في الإصدارات القادمة.",
    noteFr: "Structure prête pour l'ouverture prochaine des parcours d'excellence.",
  },
  {
    id: "MASTER",
    active: false,
    labelAr: "الماستر وإيداع الرسائل التطوعي (قريباً)",
    labelFr: "Master & Dépôt volontaire des mémoires (Bientôt)",
    labelEn: "Master & Theses Repository (Soon)",
    noteAr: "مساحة مبرمجة لإيداع بحوث ورسائل الماستر بشكل تطوعي لاحقاً.",
    noteFr: "Espace prévu pour le dépôt volontaire des mémoires et thèses de Master.",
  },
] as const;

export const ALLOWED_FACULTY_ACRONYMS = ["FEGN", "FLLAN", "FSAN", "FSJPN"] as const;
export type FacultyAcronym = (typeof ALLOWED_FACULTY_ACRONYMS)[number];
