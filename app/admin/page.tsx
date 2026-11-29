import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import {
  buildFacultyScopeWhere,
  getCurrentAdminPermissions,
} from "@/lib/adminPermissions";
import AdminSidebarLayout from "@/components/AdminSidebarLayout";
import AdminDocumentsTable, { type AdminDocItem } from "@/components/AdminDocumentsTable";
import DeleteButton from "@/components/DeleteButton";
import { DismissRemarkButton } from "@/components/SuperAdminRemarkActions";
import {
  FileText,
  UploadCloud,
  CheckCircle2,
  Clock,
  Heart,
  Building2,
  Layers,
  ExternalLink,
  Activity,
  TrendingUp,
  XCircle,
  Flag,
  Trash2,
  ShieldCheck,
  MessageSquareWarning,
  Search,
} from "lucide-react";

export const metadata = {
  title: "Tableau de Bord Administration | ApoDocs Nador",
  description:
    "Panneau d'administration sécurisé RBAC (SUPER_ADMIN / MODERATOR) pour ApoDocs Nador.",
};

function formatRelativeTime(date: Date | string): string {
  try {
    const now = new Date();
    const d = new Date(date);
    const diffMs = now.getTime() - d.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMins < 1) return "À l'instant";
    if (diffMins < 60) return `Il y a ${diffMins} min`;
    if (diffHours < 24) return `Il y a ${diffHours} h`;
    if (diffDays === 1) return "Hier";
    if (diffDays < 7) return `Il y a ${diffDays} j`;
    return d.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" });
  } catch {
    return "Récemment";
  }
}

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const perms = await getCurrentAdminPermissions();

  if (!perms) {
    redirect("/admin/login");
  }

  const isSuperAdmin = perms.role === "SUPER_ADMIN";
  const isModerator = perms.role === "MODERATOR";
  const scopeWhere = buildFacultyScopeWhere(perms);

  // Moderators strictly see ONLY PENDING documents in their assigned faculty/faculties,
  // and NEVER receive realName/authorName or app-wide stats/logs.
  const moderatorWhere = isModerator
    ? { AND: [{ status: "PENDING" as const }, scopeWhere] }
    : scopeWhere;

  const baseSelect = {
    id: true,
    title: true,
    type: true,
    fileUrl: true,
    status: true,
    likes: true,
    createdAt: true,
    rejectionReason: true,
    rejectedBy: true,
    remarkReason: true,
    remarkBy: true,
    remarkAt: true,
    subject: {
      select: {
        name: true,
        semester: true,
        department: {
          select: {
            name: true,
            faculty: {
              select: {
                name: true,
                acronym: true,
              },
            },
          },
        },
      },
    },
  };

  const [rawDocuments, allFaculties, moderatorCount, deletionLogs, openRemarks] =
    await Promise.all([
      isSuperAdmin
        ? prisma.document.findMany({
            where: moderatorWhere,
            orderBy: { createdAt: "desc" },
            select: {
              ...baseSelect,
              realName: true,
              authorName: true,
            },
          })
        : prisma.document.findMany({
            where: moderatorWhere,
            orderBy: { createdAt: "desc" },
            select: baseSelect,
          }),
      prisma.faculty.findMany({
        orderBy: { acronym: "asc" },
        select: { id: true, name: true, acronym: true },
      }),
      isSuperAdmin
        ? prisma.admin.count({ where: { role: "MODERATOR" } })
        : Promise.resolve(0),
      isSuperAdmin
        ? prisma.deletionLog.findMany({
            take: 6,
            orderBy: { createdAt: "desc" },
          })
        : Promise.resolve([]),
      isSuperAdmin
        ? prisma.documentRemark.findMany({
            where: { resolved: false },
            orderBy: { createdAt: "desc" },
            take: 25,
            include: {
              document: {
                select: {
                  id: true,
                  title: true,
                  fileUrl: true,
                  status: true,
                  subject: {
                    select: {
                      department: {
                        select: {
                          faculty: { select: { acronym: true } },
                        },
                      },
                    },
                  },
                },
              },
            },
          })
        : Promise.resolve([]),
    ]);

  const documents: AdminDocItem[] = rawDocuments.map((doc) => ({
    ...doc,
    realName:
      isSuperAdmin && "realName" in doc && typeof doc.realName === "string"
        ? doc.realName
        : null,
    authorName:
      isSuperAdmin && "authorName" in doc && typeof doc.authorName === "string"
        ? doc.authorName
        : null,
  }));

  const totalDocuments = isSuperAdmin ? documents.length : 0;
  const pendingCount = isSuperAdmin
    ? documents.filter((d) => d.status === "PENDING").length
    : 0;
  const approvedCount = isSuperAdmin
    ? documents.filter((d) => d.status === "APPROVED").length
    : 0;
  const rejectedCount = isSuperAdmin
    ? documents.filter((d) => d.status === "REJECTED").length
    : 0;
  const flaggedCount = isSuperAdmin
    ? documents.filter((d) => Boolean(d.remarkReason)).length +
      openRemarks.filter((r) => !r.documentId).length
    : 0;
  const totalLikes = isSuperAdmin
    ? documents.reduce((acc, d) => acc + (d.likes || 0), 0)
    : 0;

  const typeCounts = {
    COURSE: documents.filter((d) => d.type === "COURSE").length,
    EXAM: documents.filter((d) => d.type === "EXAM").length,
    TD_TP: documents.filter((d) => d.type === "TD_TP").length,
    SUMMARY: documents.filter((d) => d.type === "SUMMARY").length,
  };

  const visibleFaculties = perms.allFaculties
    ? allFaculties
    : allFaculties.filter((f) =>
        perms.allowedFaculties.includes(f.acronym.toUpperCase())
      );

  const recentSubmissions = isSuperAdmin ? documents.slice(0, 4) : [];

  const permissionPills = [
    perms.canApprove ? "Approuver" : null,
    perms.canReject ? "Rejeter (avec motif)" : null,
    perms.canDelete ? "Supprimer directement" : null,
    perms.canFlag ? "Remarque / Signalement" : null,
    perms.canEnhance ? "Améliorer qualité" : null,
  ].filter(Boolean) as string[];

  return (
    <AdminSidebarLayout
      user={{
        username: perms.username,
        role: perms.role,
      }}
      pendingCount={isSuperAdmin ? pendingCount : 0}
      totalCount={isSuperAdmin ? totalDocuments : 0}
      moderatorCount={isSuperAdmin ? moderatorCount : 0}
    >
      <div className="p-4 sm:p-6 lg:p-7 max-w-7xl w-full mx-auto space-y-6">
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-200/80">
          <div>
            <div className="flex items-center gap-2 text-xs text-gray-500 mb-1 flex-wrap">
              <span>Administration</span>
              <span>/</span>
              <span className="font-semibold text-gray-900">
                {isModerator ? "File d'attente (Attendant)" : "Vue d'ensemble"}
              </span>
              {isModerator && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                  {perms.allFaculties
                    ? "Toutes les facultés"
                    : `Faculté(s) : ${perms.allowedFaculties.join(", ") || "Aucune"}`}
                </span>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
              {isModerator ? "Validation des Documents en Attente" : "Tableau de Bord"}
            </h1>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <Link
              href="/documents"
              target="_blank"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-gray-700 bg-white hover:bg-gray-50 border border-gray-200 rounded-xl transition shadow-2xs cursor-pointer"
            >
              <span>Site Public</span>
              <ExternalLink className="w-3.5 h-3.5 text-gray-400" />
            </Link>

            {isSuperAdmin && (
              <Link
                href="/upload"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition shadow-sm shadow-blue-500/20 cursor-pointer"
              >
                <UploadCloud className="w-4 h-4" />
                <span>Nouveau Document</span>
              </Link>
            )}
          </div>
        </div>

        {/* Moderator Strict Scope Notice (ZERO platform stats or student PII) */}
        {isModerator && (
          <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-blue-50/80 to-indigo-50/50 border border-blue-200/90 text-xs sm:text-sm text-gray-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-gray-900">
                  Périmètre assigné :{" "}
                  <span className="text-blue-700">
                    {perms.allFaculties
                      ? "Toutes les facultés"
                      : perms.allowedFaculties.join(", ") || "Aucune faculté"}
                  </span>
                </p>
                <p className="text-xs text-gray-600 mt-0.5">
                  Vous examinez uniquement les nouveaux fichiers en attente de validation pour votre faculté (mode anonyme).
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {permissionPills.map((perm) => (
                <span
                  key={perm}
                  className="px-2.5 py-1 rounded-lg bg-white border border-blue-200 text-[11px] font-semibold text-blue-800"
                >
                  {perm}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* SUPER_ADMIN ONLY: KPI Cards */}
        {isSuperAdmin && (
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
            <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200/90 shadow-2xs flex flex-col justify-between">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                  Total Docs
                </span>
                <div className="w-8 h-8 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center border border-blue-100">
                  <FileText className="w-4 h-4" />
                </div>
              </div>
              <div>
                <p className="text-2xl font-extrabold text-gray-900">{totalDocuments}</p>
                <p className="text-[11px] text-gray-500 mt-1 flex items-center gap-1">
                  <TrendingUp className="w-3 h-3 text-emerald-500" />
                  <span>Tous types</span>
                </p>
              </div>
            </div>

            <div
              className={`p-4 sm:p-5 rounded-2xl border shadow-2xs flex flex-col justify-between ${
                pendingCount > 0
                  ? "bg-amber-50/40 border-amber-300"
                  : "bg-white border-gray-200/90"
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
                  En Attente
                </span>
                <div className="w-8 h-8 bg-amber-50 text-amber-600 rounded-xl flex items-center justify-center border border-amber-200">
                  <Clock className="w-4 h-4" />
                </div>
              </div>
              <div>
                <p className="text-2xl font-extrabold text-amber-600">{pendingCount}</p>
                <p className="text-[11px] text-amber-800/80 mt-1">
                  {pendingCount > 0 ? "À modérer" : "File vide"}
                </p>
              </div>
            </div>

            <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200/90 shadow-2xs flex flex-col justify-between">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                  Approuvés
                </span>
                <div className="w-8 h-8 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center border border-emerald-100">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
              </div>
              <div>
                <p className="text-2xl font-extrabold text-emerald-600">{approvedCount}</p>
                <p className="text-[11px] text-gray-500 mt-1">
                  {totalDocuments > 0
                    ? `${Math.round((approvedCount / totalDocuments) * 100)}% validés`
                    : "0% validés"}
                </p>
              </div>
            </div>

            <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200/90 shadow-2xs flex flex-col justify-between">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                  Rejetés
                </span>
                <div className="w-8 h-8 bg-rose-50 text-rose-600 rounded-xl flex items-center justify-center border border-rose-100">
                  <XCircle className="w-4 h-4" />
                </div>
              </div>
              <div>
                <p className="text-2xl font-extrabold text-rose-600">{rejectedCount}</p>
                <p className="text-[11px] text-gray-500 mt-1">Avec motif</p>
              </div>
            </div>

            <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200/90 shadow-2xs flex flex-col justify-between col-span-2 lg:col-span-1">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                  {flaggedCount > 0 ? "Remarques" : "Likes"}
                </span>
                <div className="w-8 h-8 bg-pink-50 text-pink-600 rounded-xl flex items-center justify-center border border-pink-100">
                  {flaggedCount > 0 ? (
                    <Flag className="w-4 h-4 text-amber-600" />
                  ) : (
                    <Heart className="w-4 h-4 text-pink-600 fill-pink-100" />
                  )}
                </div>
              </div>
              <div>
                <p className="text-2xl font-extrabold text-pink-600">
                  {flaggedCount > 0 ? flaggedCount : totalLikes}
                </p>
                <p className="text-[11px] text-gray-500 mt-1">
                  {flaggedCount > 0 ? "Signalements ouverts" : "Engagement"}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* SUPER_ADMIN ONLY: Faculty Distribution & Activity Feed */}
        {isSuperAdmin && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 bg-white p-5 rounded-3xl border border-gray-200/90 shadow-xs flex flex-col justify-between space-y-4">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-blue-600" />
                    <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider">
                      Répartition par Faculté (Nador)
                    </h2>
                  </div>
                  <span className="text-xs font-medium text-gray-400">
                    {visibleFaculties.length} pôles universitaires
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {visibleFaculties.map((fac) => {
                    const count = documents.filter(
                      (d) =>
                        d.subject?.department?.faculty?.acronym?.toUpperCase() ===
                        fac.acronym.toUpperCase()
                    ).length;

                    return (
                      <div
                        key={fac.id}
                        className="p-3.5 rounded-2xl bg-sky-50/70 border border-sky-100 flex flex-col justify-between"
                      >
                        <div>
                          <span className="font-extrabold text-sky-900 block text-xs">
                            {fac.acronym}
                          </span>
                          <span className="text-[10px] text-sky-700 block truncate" title={fac.name}>
                            {fac.name}
                          </span>
                        </div>
                        <span className="text-xl font-extrabold text-sky-700 mt-2 block">
                          {count}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 border-t border-gray-100">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-gray-700">Par Type de Ressource</span>
                  <span className="text-[11px] text-gray-400">Total: {totalDocuments}</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div className="p-2.5 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-between">
                    <span className="text-blue-800 font-medium">Cours</span>
                    <span className="font-bold text-blue-900">{typeCounts.COURSE}</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-100 flex items-center justify-between">
                    <span className="text-amber-800 font-medium">Examens</span>
                    <span className="font-bold text-amber-900">{typeCounts.EXAM}</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-between">
                    <span className="text-emerald-800 font-medium">TD / TP</span>
                    <span className="font-bold text-emerald-900">{typeCounts.TD_TP}</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-purple-50 border border-purple-100 flex items-center justify-between">
                    <span className="text-purple-800 font-medium">Résumés</span>
                    <span className="font-bold text-purple-900">{typeCounts.SUMMARY}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white p-5 rounded-3xl border border-gray-200/90 shadow-xs flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Activity className="w-4 h-4 text-emerald-600" />
                    <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider">
                      Dernières Soumissions
                    </h2>
                  </div>
                  <span className="text-[11px] text-gray-400">Temps réel</span>
                </div>

                {recentSubmissions.length === 0 ? (
                  <p className="text-xs text-gray-400 py-6 text-center">
                    Aucune activité récente.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {recentSubmissions.map((doc) => {
                      const isPending = doc.status === "PENDING";
                      const isApproved = doc.status === "APPROVED";

                      return (
                        <div
                          key={doc.id}
                          className="flex items-start justify-between gap-2 p-2.5 rounded-xl hover:bg-gray-50 transition border border-transparent hover:border-gray-100"
                        >
                          <div className="min-w-0">
                            <p
                              className="text-xs font-bold text-gray-900 truncate"
                              title={doc.title}
                            >
                              {doc.title}
                            </p>
                            <div className="flex items-center gap-1.5 text-[10px] text-gray-500 mt-0.5">
                              <span className="font-semibold text-blue-600">
                                {doc.subject?.department?.faculty?.acronym || "N/A"}
                              </span>
                              <span>•</span>
                              <span className="truncate max-w-[110px]">
                                {doc.authorName || doc.realName || "Étudiant"}
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-col items-end shrink-0">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                                isPending
                                  ? "bg-amber-50 text-amber-700 border border-amber-200"
                                  : isApproved
                                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                    : "bg-rose-50 text-rose-700 border border-rose-200"
                              }`}
                            >
                              {isPending ? "Attente" : isApproved ? "Validé" : "Rejeté"}
                            </span>
                            <span className="text-[9px] text-gray-400 mt-0.5">
                              {formatRelativeTime(doc.createdAt)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* SUPER_ADMIN ONLY: Public + Moderator Remarks & Reports Panel */}
        {isSuperAdmin && openRemarks.length > 0 && (
          <div className="rounded-3xl border-2 border-amber-300 bg-amber-50/70 p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-xs">
                  <MessageSquareWarning className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-amber-950">
                    Remarques des Modérateurs &amp; Utilisateurs ({openRemarks.length})
                  </h2>
                  <p className="text-xs text-amber-800">
                    Signalements de documents inadaptés, mal classés ou recherches sans résultat — votre décision finale est requise.
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {openRemarks.map((rem) => {
                const isPublic = rem.source === "PUBLIC";
                const facultyAcronym =
                  rem.document?.subject?.department?.faculty?.acronym || null;

                return (
                  <div
                    key={rem.id}
                    className="bg-white rounded-2xl border border-amber-200 p-4 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                              isPublic
                                ? "bg-indigo-50 text-indigo-800 border-indigo-200"
                                : "bg-amber-100 text-amber-900 border-amber-300"
                            }`}
                          >
                            {isPublic ? "Visiteur / Public" : `Modérateur @${rem.authorLabel}`}
                          </span>
                          {facultyAcronym && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200">
                              {facultyAcronym}
                            </span>
                          )}
                          {!rem.document && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-gray-100 text-gray-700 border border-gray-200">
                              <Search className="w-2.5 h-2.5" />
                              Recherche / Manque
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-gray-400">
                          {formatRelativeTime(rem.createdAt)}
                        </span>
                      </div>

                      {rem.document ? (
                        <h3
                          className="font-bold text-sm text-gray-900 truncate"
                          title={rem.document.title}
                        >
                          {rem.document.title}
                        </h3>
                      ) : rem.searchContext ? (
                        <p className="text-xs font-semibold text-gray-700">
                          Filtres recherchés :{" "}
                          <span className="text-blue-700">{rem.searchContext}</span>
                        </p>
                      ) : null}

                      <p className="text-xs text-amber-950 bg-amber-50 border border-amber-100 rounded-xl p-2.5 mt-2">
                        &laquo; {rem.reason} &raquo;
                      </p>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
                      <DismissRemarkButton remarkId={rem.id} />
                      {rem.document && (
                        <DeleteButton
                          documentId={rem.document.id}
                          documentUrl={rem.document.fileUrl}
                          documentTitle={rem.document.title}
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Main Document Table Container */}
        <div className="bg-white rounded-3xl border border-gray-200/90 shadow-xs overflow-hidden">
          <div className="px-5 sm:px-6 py-4 border-b border-gray-200/90 bg-gray-50/60 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-blue-600" />
                <h2 className="text-base font-bold text-gray-900">
                  {isModerator
                    ? "Documents à valider (File d'attente)"
                    : "Catalogue des Documents Académiques"}
                </h2>
              </div>
              <p className="text-xs text-gray-500 mt-0.5">
                {isModerator
                  ? "Consultez les documents en attente dans votre faculté et appliquez les actions autorisées."
                  : "Recherchez, prévisualisez, améliorez et modérez les ressources."}
              </p>
            </div>

            {isSuperAdmin && (
              <div className="text-xs font-semibold text-gray-700 bg-white px-3 py-1.5 rounded-xl border border-gray-200 shadow-2xs self-start sm:self-auto flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-blue-600" />
                <span>
                  Total : <strong className="text-gray-900">{documents.length}</strong>
                </span>
              </div>
            )}
          </div>

          <AdminDocumentsTable
            documents={documents}
            permissions={perms}
            visibleFaculties={visibleFaculties}
          />
        </div>

        {/* Super Admin Recent Deletions Audit Log */}
        {isSuperAdmin && deletionLogs.length > 0 && (
          <div className="bg-white rounded-3xl border border-gray-200/90 shadow-xs overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 bg-gray-50/60 flex items-center gap-2">
              <Trash2 className="w-4 h-4 text-rose-600" />
              <h2 className="text-sm font-bold text-gray-900">
                Journal récent des suppressions &amp; motifs
              </h2>
            </div>
            <div className="divide-y divide-gray-100">
              {deletionLogs.map((log) => (
                <div
                  key={log.id}
                  className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <span className="font-bold text-gray-900">{log.title}</span>
                    {log.faculty && (
                      <span className="ml-2 px-1.5 py-0.5 rounded bg-gray-100 text-gray-700 text-[10px] font-bold">
                        {log.faculty}
                      </span>
                    )}
                    <p className="text-gray-600 mt-0.5">
                      Motif : <span className="font-medium text-rose-700">{log.reason}</span>
                    </p>
                  </div>
                  <div className="text-[11px] text-gray-500 shrink-0">
                    Supprimé par <strong>@{log.deletedBy}</strong> ({log.deletedByRole}) •{" "}
                    {formatRelativeTime(log.createdAt)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </AdminSidebarLayout>
  );
}
