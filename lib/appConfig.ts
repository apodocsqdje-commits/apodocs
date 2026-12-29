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

export interface FacultyCardMeta {
  id: FacultyAcronym;
  acronym: FacultyAcronym;
  nameAr: string;
  nameFr: string;
  officialUrl: string;
  entUrl: string;
  descriptionFr: string;
  specialties: readonly string[];
  badgeClass: string;
  borderHoverClass: string;
}

export const FACULTY_CARDS_META: readonly FacultyCardMeta[] = [
  {
    id: "FEGN",
    acronym: "FEGN",
    nameAr: "كلية الاقتصاد والتدبير بالناظور",
    nameFr: "Faculté d'Économie et de Gestion",
    officialUrl: "https://fegn.ump.ma",
    entUrl: "https://ent.ump.ma",
    descriptionFr:
      "Formation de pointe en sciences économiques, management des PME, finance, audit, et logistique portuaire en synergie avec le grand projet portuaire Nador West Med.",
    specialties: [
      "Management Portuaire et Logistique Maritime (Nador West Med)",
      "Comptabilité, Contrôle et Audit (CCA)",
      "Comptabilité, Finance et Fiscalité (CFF)",
      "Management des PME / PMI & Entrepreneuriat",
      "Économie & Gestion (Tronc Commun S1-S4)",
    ],
    badgeClass: "bg-blue-50 text-blue-800 border-blue-200",
    borderHoverClass: "hover:border-blue-400",
  },
  {
    id: "FLLAN",
    acronym: "FLLAN",
    nameAr: "كلية اللغات والآداب والفنون بالناظور",
    nameFr: "Faculté des Langues, Lettres et Arts",
    officialUrl: "https://fllan.ump.ma",
    entUrl: "https://ent.ump.ma",
    descriptionFr:
      "Centre multiculturel valorisant la diversité linguistique, le patrimoine amazigh du Rif, les littératures mondiales et les sciences humaines.",
    specialties: [
      "English Studies (Linguistics & Literature)",
      "Langues et Culture Amazighes (Patrimoine & Linguistique)",
      "Études Arabes (Littérature, Critique & Linguistique)",
      "Études Hispaniques & Civilisation Ibérique",
      "Études Françaises (Linguistique & Littérature)",
      "Études Islamiques, Géographie & Philosophie",
    ],
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    borderHoverClass: "hover:border-amber-400",
  },
  {
    id: "FSAN",
    acronym: "FSAN",
    nameAr: "كلية العلوم التطبيقية بالناظور",
    nameFr: "Faculté des Sciences Appliquées",
    officialUrl: "https://fsan.ump.ma",
    entUrl: "https://ent.ump.ma",
    descriptionFr:
      "Pôle d'excellence dédié aux sciences exactes, à l'ingénierie logicielle, à l'IA, aux sciences biomédicales et aux technologies émergentes dans la région de l'Oriental.",
    specialties: [
      "Informatique et Intelligence Artificielle (Python, C++, Web, Machine Learning)",
      "Mathématiques Appliquées & Modélisation",
      "Physique des Matériaux & Électronique",
      "Biologie Biomédicale & Écologie",
      "Chimie Organique & Matériaux Inorganiques",
    ],
    badgeClass: "bg-sky-50 text-sky-800 border-sky-200",
    borderHoverClass: "hover:border-sky-400",
  },
  {
    id: "FSJPN",
    acronym: "FSJPN",
    nameAr: "كلية العلوم القانونية والسياسية بالناظور",
    nameFr: "Faculté des Sciences Juridiques et Politiques",
    officialUrl: "https://fsjpn.ump.ma",
    entUrl: "https://ent.ump.ma",
    descriptionFr:
      "Établissement formant les futurs juristes, magistrats, administrateurs et spécialistes des politiques publiques et des relations internationales.",
    specialties: [
      "Droit Privé : Professions Juridiques et Judiciaires",
      "Droit Privé : Droit des Affaires et de la Finance",
      "Droit Public : Études Administratives et Financières",
      "Droit Public : Études Politiques et Internationales",
      "Troncs Communs Droit Français et Arabe",
    ],
    badgeClass: "bg-indigo-50 text-indigo-800 border-indigo-200",
    borderHoverClass: "hover:border-indigo-400",
  },
] as const;

export function formatFileSize(bytes?: number | null): string | null {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0) return null;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
