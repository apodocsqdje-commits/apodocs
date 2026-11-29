"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { createModeratorAccount, ManageAdminResult } from "@/actions/manageAdminAction";
import {
  UserPlus,
  User,
  Lock,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Building2,
  ShieldCheck,
  Trash2,
  Flag,
  Sparkles,
  XCircle,
} from "lucide-react";

export interface FacultyOption {
  id: string;
  name: string;
  acronym: string;
}

export default function CreateModeratorForm({
  faculties,
}: {
  faculties: FacultyOption[];
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [facultyScope, setFacultyScope] = useState<"ALL" | "SELECTED">("ALL");
  const [selectedFaculties, setSelectedFaculties] = useState<string[]>([]);
  const [canApprove, setCanApprove] = useState(true);
  const [canReject, setCanReject] = useState(true);
  const [canDelete, setCanDelete] = useState(false);
  const [canFlag, setCanFlag] = useState(true);
  const [canEnhance, setCanEnhance] = useState(false);

  const handleAction = async (
    prevState: ManageAdminResult | null,
    formData: FormData
  ): Promise<ManageAdminResult> => {
    const result = await createModeratorAccount(prevState, formData);
    if (result.success) {
      setFacultyScope("ALL");
      setSelectedFaculties([]);
      setCanApprove(true);
      setCanReject(true);
      setCanDelete(false);
      setCanFlag(true);
      setCanEnhance(false);
    }
    return result;
  };

  const [state, formAction, isPending] = useActionState<
    ManageAdminResult | null,
    FormData
  >(handleAction, null);

  useEffect(() => {
    if (state?.success) {
      formRef.current?.reset();
    }
  }, [state]);

  const toggleFaculty = (acronym: string) => {
    setSelectedFaculties((prev) =>
      prev.includes(acronym) ? prev.filter((f) => f !== acronym) : [...prev, acronym]
    );
  };

  const applyPreset = (
    preset: "standard" | "with_delete" | "delete_only" | "flag_only"
  ) => {
    if (preset === "standard") {
      setCanApprove(true);
      setCanReject(true);
      setCanDelete(false);
      setCanFlag(true);
      setCanEnhance(false);
    } else if (preset === "with_delete") {
      setCanApprove(true);
      setCanReject(true);
      setCanDelete(true);
      setCanFlag(false);
      setCanEnhance(true);
    } else if (preset === "delete_only") {
      setCanApprove(false);
      setCanReject(false);
      setCanDelete(true);
      setCanFlag(false);
      setCanEnhance(false);
    } else {
      setCanApprove(false);
      setCanReject(false);
      setCanDelete(false);
      setCanFlag(true);
      setCanEnhance(false);
    }
  };

  return (
    <form ref={formRef} action={formAction} className="space-y-5">
      {state?.error && (
        <div className="flex items-start gap-2.5 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs animate-in fade-in">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-600 mt-0.5" />
          <span>{state.error}</span>
        </div>
      )}

      {state?.success && (
        <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>{state.message}</span>
        </div>
      )}

      {/* Credentials */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor="mod-username"
            className="block text-xs font-semibold text-gray-700 mb-1"
          >
            Nom d&apos;utilisateur (Modérateur)
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
              <User className="w-4 h-4" />
            </div>
            <input
              id="mod-username"
              name="username"
              type="text"
              required
              minLength={3}
              placeholder="Ex: mod_fegn"
              className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="mod-password"
            className="block text-xs font-semibold text-gray-700 mb-1"
          >
            Mot de passe initial
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
              <Lock className="w-4 h-4" />
            </div>
            <input
              id="mod-password"
              name="password"
              type="password"
              required
              minLength={6}
              placeholder="Au moins 6 caractères"
              className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
            />
          </div>
        </div>
      </div>

      {/* Faculty Scope Configuration */}
      <div className="p-4 rounded-2xl bg-gray-50/80 border border-gray-200/90 space-y-3">
        <div className="flex items-center gap-2">
          <Building2 className="w-4 h-4 text-blue-600" />
          <h3 className="text-xs sm:text-sm font-bold text-gray-900">
            Facultés attribuées à ce modérateur
          </h3>
        </div>
        <p className="text-[11px] text-gray-500">
          Le modérateur ne verra que les documents, statistiques et noms d&apos;étudiants des facultés sélectionnées.
        </p>

        <div className="flex flex-wrap gap-2">
          <label
            className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition ${
              facultyScope === "ALL"
                ? "bg-blue-600 text-white border-blue-600 shadow-xs"
                : "bg-white text-gray-700 border-gray-200 hover:bg-gray-50"
            }`}
          >
            <input
              type="radio"
              name="facultyScope"
              value="ALL"
              checked={facultyScope === "ALL"}
              onChange={() => setFacultyScope("ALL")}
              className="sr-only"
            />
            <span>Toutes les facultés ({faculties.length})</span>
          </label>

          <label
            className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition ${
              facultyScope === "SELECTED"
                ? "bg-blue-600 text-white border-blue-600 shadow-xs"
                : "bg-white text-gray-700 border-gray-200 hover:bg-gray-50"
            }`}
          >
            <input
              type="radio"
              name="facultyScope"
              value="SELECTED"
              checked={facultyScope === "SELECTED"}
              onChange={() => setFacultyScope("SELECTED")}
              className="sr-only"
            />
            <span>Choisir des facultés spécifiques</span>
          </label>
        </div>

        {facultyScope === "SELECTED" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
            {faculties.map((fac) => {
              const checked = selectedFaculties.includes(fac.acronym);
              return (
                <label
                  key={fac.id}
                  className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-xs cursor-pointer transition ${
                    checked
                      ? "bg-blue-50 border-blue-300 text-blue-900 font-semibold"
                      : "bg-white border-gray-200 text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  <input
                    type="checkbox"
                    name="allowedFaculties"
                    value={fac.acronym}
                    checked={checked}
                    onChange={() => toggleFaculty(fac.acronym)}
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span className="font-bold text-blue-700 shrink-0">{fac.acronym}</span>
                  <span className="truncate text-[11px] text-gray-600">{fac.name}</span>
                </label>
              );
            })}
          </div>
        )}
      </div>

      {/* Action Permissions Configuration */}
      <div className="p-4 rounded-2xl bg-gray-50/80 border border-gray-200/90 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <h3 className="text-xs sm:text-sm font-bold text-gray-900">
              Actions autorisées pour ce compte
            </h3>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => applyPreset("standard")}
              className="px-2 py-1 rounded-lg text-[11px] font-medium bg-white border border-gray-200 hover:bg-blue-50 hover:border-blue-200 text-gray-700 cursor-pointer transition"
            >
              Validation + Remarque
            </button>
            <button
              type="button"
              onClick={() => applyPreset("with_delete")}
              className="px-2 py-1 rounded-lg text-[11px] font-medium bg-white border border-gray-200 hover:bg-blue-50 hover:border-blue-200 text-gray-700 cursor-pointer transition"
            >
              Modérateur complet
            </button>
            <button
              type="button"
              onClick={() => applyPreset("delete_only")}
              className="px-2 py-1 rounded-lg text-[11px] font-medium bg-white border border-gray-200 hover:bg-red-50 hover:border-red-200 text-gray-700 cursor-pointer transition"
            >
              Suppression uniquement
            </button>
            <button
              type="button"
              onClick={() => applyPreset("flag_only")}
              className="px-2 py-1 rounded-lg text-[11px] font-medium bg-white border border-gray-200 hover:bg-amber-50 hover:border-amber-200 text-gray-700 cursor-pointer transition"
            >
              Remarque uniquement
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <label className="flex items-start gap-2.5 p-3 rounded-xl bg-white border border-gray-200 cursor-pointer hover:border-emerald-300 transition">
            <input
              type="checkbox"
              name="canApprove"
              checked={canApprove}
              onChange={(e) => setCanApprove(e.target.checked)}
              className="mt-0.5 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
            />
            <div className="text-xs">
              <span className="font-bold text-gray-900 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                Approuver les documents
              </span>
              <span className="text-[11px] text-gray-500 block mt-0.5">
                Rendre publics les documents en attente.
              </span>
            </div>
          </label>

          <label className="flex items-start gap-2.5 p-3 rounded-xl bg-white border border-gray-200 cursor-pointer hover:border-rose-300 transition">
            <input
              type="checkbox"
              name="canReject"
              checked={canReject}
              onChange={(e) => setCanReject(e.target.checked)}
              className="mt-0.5 rounded border-gray-300 text-rose-600 focus:ring-rose-500"
            />
            <div className="text-xs">
              <span className="font-bold text-gray-900 flex items-center gap-1">
                <XCircle className="w-3.5 h-3.5 text-rose-600" />
                Rejeter avec motif
              </span>
              <span className="text-[11px] text-gray-500 block mt-0.5">
                Refuser un fichier et expliquer pourquoi à l&apos;étudiant.
              </span>
            </div>
          </label>

          <label className="flex items-start gap-2.5 p-3 rounded-xl bg-white border border-gray-200 cursor-pointer hover:border-red-300 transition">
            <input
              type="checkbox"
              name="canDelete"
              checked={canDelete}
              onChange={(e) => {
                const next = e.target.checked;
                setCanDelete(next);
                if (!next) setCanFlag(true);
              }}
              className="mt-0.5 rounded border-gray-300 text-red-600 focus:ring-red-500"
            />
            <div className="text-xs">
              <span className="font-bold text-gray-900 flex items-center gap-1">
                <Trash2 className="w-3.5 h-3.5 text-red-600" />
                Supprimer directement (avec motif)
              </span>
              <span className="text-[11px] text-gray-500 block mt-0.5">
                Effacer un contenu inapproprié et enregistrer la raison.
              </span>
            </div>
          </label>

          <label className="flex items-start gap-2.5 p-3 rounded-xl bg-white border border-gray-200 cursor-pointer hover:border-amber-300 transition">
            <input
              type="checkbox"
              name="canFlag"
              checked={canFlag}
              onChange={(e) => setCanFlag(e.target.checked)}
              className="mt-0.5 rounded border-gray-300 text-amber-600 focus:ring-amber-500"
            />
            <div className="text-xs">
              <span className="font-bold text-gray-900 flex items-center gap-1">
                <Flag className="w-3.5 h-3.5 text-amber-600" />
                Envoyer une remarque au Super Admin
              </span>
              <span className="text-[11px] text-gray-500 block mt-0.5">
                Signaler un fichier non sérieux / à supprimer pour validation finale du Super Admin.
              </span>
            </div>
          </label>

          <label className="flex items-start gap-2.5 p-3 rounded-xl bg-white border border-gray-200 cursor-pointer hover:border-indigo-300 transition sm:col-span-2">
            <input
              type="checkbox"
              name="canEnhance"
              checked={canEnhance}
              onChange={(e) => setCanEnhance(e.target.checked)}
              className="mt-0.5 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
            />
            <div className="text-xs">
              <span className="font-bold text-gray-900 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                Améliorer la qualité / netteté des documents
              </span>
              <span className="text-[11px] text-gray-500 block mt-0.5">
                Permet d&apos;optimiser le contraste et la lisibilité des images ou PDF sans alourdir le stockage.
              </span>
            </div>
          </label>
        </div>
      </div>

      <div className="flex justify-end pt-1">
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-semibold text-xs sm:text-sm shadow-xs transition-all disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
        >
          {isPending ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin text-white" />
              <span>Création du compte...</span>
            </>
          ) : (
            <>
              <UserPlus className="w-4 h-4" />
              <span>Créer le Modérateur</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
}
