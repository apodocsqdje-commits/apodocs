"use client";

import { useState } from "react";
import { SlidersHorizontal, X, Loader2, Save } from "lucide-react";
import { updateModeratorPermissions } from "@/actions/manageAdminAction";
import type { FacultyOption } from "./CreateModeratorForm";

interface EditModeratorPermissionsButtonProps {
  admin: {
    id: string;
    username: string;
    allFaculties: boolean;
    allowedFaculties: string[];
    canApprove: boolean;
    canReject: boolean;
    canDelete: boolean;
    canFlag: boolean;
    canEnhance: boolean;
  };
  faculties: FacultyOption[];
}

export default function EditModeratorPermissionsButton({
  admin,
  faculties,
}: EditModeratorPermissionsButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [allFaculties, setAllFaculties] = useState(admin.allFaculties);
  const [allowedFaculties, setAllowedFaculties] = useState<string[]>(admin.allowedFaculties);
  const [canApprove, setCanApprove] = useState(admin.canApprove);
  const [canReject, setCanReject] = useState(admin.canReject);
  const [canDelete, setCanDelete] = useState(admin.canDelete);
  const [canFlag, setCanFlag] = useState(admin.canFlag);
  const [canEnhance, setCanEnhance] = useState(admin.canEnhance);

  const handleOpen = () => {
    setAllFaculties(admin.allFaculties);
    setAllowedFaculties(admin.allowedFaculties);
    setCanApprove(admin.canApprove);
    setCanReject(admin.canReject);
    setCanDelete(admin.canDelete);
    setCanFlag(admin.canFlag);
    setCanEnhance(admin.canEnhance);
    setError(null);
    setIsOpen(true);
  };

  const toggleFaculty = (acronym: string) => {
    setAllowedFaculties((prev) =>
      prev.includes(acronym) ? prev.filter((f) => f !== acronym) : [...prev, acronym]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setError(null);
    try {
      const res = await updateModeratorPermissions(admin.id, {
        allFaculties,
        allowedFaculties,
        canApprove,
        canReject,
        canDelete,
        canFlag,
        canEnhance,
      });
      if (!res.success) {
        setError(res.error || "Erreur lors de la mise à jour.");
      } else {
        setIsOpen(false);
      }
    } catch {
      setError("Une erreur inattendue est survenue.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition cursor-pointer"
        title={`Modifier les permissions de @${admin.username}`}
      >
        <SlidersHorizontal className="w-3.5 h-3.5" />
        <span>Permissions</span>
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg rounded-2xl border border-gray-200 shadow-2xl overflow-hidden text-left">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-gray-900">
                  Permissions de @{admin.username}
                </h3>
                <p className="text-xs text-gray-500">
                  Ajustez les facultés et actions autorisées en temps réel.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
              {error && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                  {error}
                </div>
              )}

              <div className="space-y-2">
                <span className="text-xs font-bold text-gray-800 block">
                  Périmètre des facultés
                </span>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setAllFaculties(true)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                      allFaculties
                        ? "bg-blue-600 text-white border-blue-600"
                        : "bg-gray-50 text-gray-700 border-gray-200"
                    }`}
                  >
                    Toutes les facultés
                  </button>
                  <button
                    type="button"
                    onClick={() => setAllFaculties(false)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                      !allFaculties
                        ? "bg-blue-600 text-white border-blue-600"
                        : "bg-gray-50 text-gray-700 border-gray-200"
                    }`}
                  >
                    Facultés choisies
                  </button>
                </div>

                {!allFaculties && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    {faculties.map((fac) => {
                      const checked = allowedFaculties.includes(fac.acronym);
                      return (
                        <label
                          key={fac.id}
                          className={`flex items-center gap-2 p-2 rounded-xl border text-xs cursor-pointer ${
                            checked
                              ? "bg-blue-50 border-blue-300 text-blue-900 font-semibold"
                              : "bg-white border-gray-200 text-gray-700"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleFaculty(fac.acronym)}
                            className="rounded border-gray-300 text-blue-600"
                          />
                          <span className="font-bold">{fac.acronym}</span>
                          <span className="truncate text-[11px] text-gray-500">{fac.name}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="space-y-2 pt-2 border-t border-gray-100">
                <span className="text-xs font-bold text-gray-800 block">
                  Actions autorisées
                </span>
                <div className="space-y-2 text-xs">
                  <label className="flex items-center gap-2.5 p-2.5 rounded-xl border border-gray-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={canApprove}
                      onChange={(e) => setCanApprove(e.target.checked)}
                    />
                    <span className="font-semibold text-gray-800">
                      Approuver les documents
                    </span>
                  </label>

                  <label className="flex items-center gap-2.5 p-2.5 rounded-xl border border-gray-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={canReject}
                      onChange={(e) => setCanReject(e.target.checked)}
                    />
                    <span className="font-semibold text-gray-800">
                      Rejeter avec motif obligatoire
                    </span>
                  </label>

                  <label className="flex items-center gap-2.5 p-2.5 rounded-xl border border-gray-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={canDelete}
                      onChange={(e) => setCanDelete(e.target.checked)}
                    />
                    <span className="font-semibold text-gray-800">
                      Supprimer directement (avec motif)
                    </span>
                  </label>

                  <label className="flex items-center gap-2.5 p-2.5 rounded-xl border border-gray-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={canFlag}
                      onChange={(e) => setCanFlag(e.target.checked)}
                    />
                    <span className="font-semibold text-gray-800">
                      Signaler / Remarque pour suppression au Super Admin
                    </span>
                  </label>

                  <label className="flex items-center gap-2.5 p-2.5 rounded-xl border border-gray-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={canEnhance}
                      onChange={(e) => setCanEnhance(e.target.checked)}
                    />
                    <span className="font-semibold text-gray-800">
                      Améliorer la qualité / lisibilité des documents
                    </span>
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold text-gray-600 hover:bg-gray-100 cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
                >
                  {isSaving ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  <span>Enregistrer</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
