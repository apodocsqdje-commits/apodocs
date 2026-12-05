"use client";

import { useActionState, useState } from "react";
import {
  changeOwnPassword,
  revokeOwnSessionsAction,
  type ActiveSessionSummary,
  type AuthActionResult,
} from "@/actions/authAction";
import PasswordStrengthMeter from "./PasswordStrengthMeter";
import {
  KeyRound,
  Eye,
  EyeOff,
  Loader2,
  CheckCircle2,
  AlertCircle,
  MonitorSmartphone,
  LogOut,
  ShieldAlert,
} from "lucide-react";

interface AccountSecurityPanelProps {
  username: string;
  mustChangePassword: boolean;
  initialSessions: ActiveSessionSummary[];
}

export default function AccountSecurityPanel({
  username,
  mustChangePassword,
  initialSessions,
}: AccountSecurityPanelProps) {
  const [sessions, setSessions] = useState<ActiveSessionSummary[]>(initialSessions);
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [sessionAuthPassword, setSessionAuthPassword] = useState("");
  const [showSessionPw, setShowSessionPw] = useState(false);
  const [sessionMsg, setSessionMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [isRevoking, setIsRevoking] = useState(false);

  const handlePasswordSubmit = async (
    prevState: AuthActionResult | null,
    formData: FormData
  ): Promise<AuthActionResult> => {
    const res = await changeOwnPassword(prevState, formData);
    if (res.success) {
      setCurrentPw("");
      setNewPw("");
      setConfirmPw("");
      setSessions((prev) => prev.filter((s) => s.isCurrent));
    }
    return res;
  };

  const [pwState, pwAction, isPwPending] = useActionState<
    AuthActionResult | null,
    FormData
  >(handlePasswordSubmit, null);

  const handleRevokeSession = async (targetSessionId?: string, revokeAllOthers = false) => {
    setSessionMsg(null);
    if (!sessionAuthPassword) {
      setSessionMsg({
        type: "err",
        text: "Saisissez votre mot de passe actuel ci-dessous pour confirmer.",
      });
      return;
    }

    setIsRevoking(true);
    try {
      const res = await revokeOwnSessionsAction({
        sessionId: targetSessionId,
        revokeAllOthers,
        currentPassword: sessionAuthPassword,
      });

      if (!res.success) {
        setSessionMsg({
          type: "err",
          text: res.error || "Impossible de fermer la session.",
        });
      } else {
        setSessionMsg({
          type: "ok",
          text: res.message || "Session(s) fermée(s).",
        });
        setSessionAuthPassword("");
        if (revokeAllOthers) {
          setSessions((prev) => prev.filter((s) => s.isCurrent));
        } else if (targetSessionId) {
          setSessions((prev) => prev.filter((s) => s.id !== targetSessionId));
        }
      }
    } catch {
      setSessionMsg({
        type: "err",
        text: "Une erreur est survenue lors de la révocation.",
      });
    } finally {
      setIsRevoking(false);
    }
  };

  return (
    <div className="space-y-6">
      {mustChangePassword && (
        <div className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-300 text-amber-950 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm">
            <p className="font-bold">Mise à jour du mot de passe requise</p>
            <p className="text-amber-900 mt-0.5">
              Votre mot de passe actuel ne répond pas aux exigences de sécurité (minimum 12 caractères, non compromis). Veuillez le modifier immédiatement.
            </p>
          </div>
        </div>
      )}

      {/* Password Change Card (ASVS 2.1.1-2.1.12, 3.3.3) */}
      <div className="bg-white rounded-3xl border border-gray-200/90 shadow-xs p-5 sm:p-6">
        <div className="flex items-center gap-2.5 pb-4 mb-5 border-b border-gray-100">
          <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center">
            <KeyRound className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-bold text-gray-900">
              Changer votre mot de passe
            </h2>
            <p className="text-xs text-gray-500">
              12 à 128 caractères (espaces et Unicode autorisés). Toutes vos autres sessions actives seront automatiquement déconnectées.
            </p>
          </div>
        </div>

        <form action={pwAction} className="space-y-4 max-w-xl">
          {pwState?.error && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
              <span>{pwState.error}</span>
            </div>
          )}

          {pwState?.success && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" />
              <span>{pwState.message}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="sec-current-pw"
              className="block text-xs font-semibold text-gray-700 mb-1"
            >
              Mot de passe actuel
            </label>
            <div className="relative">
              <input
                id="sec-current-pw"
                name="currentPassword"
                type={showCurrent ? "text" : "password"}
                required
                autoComplete="current-password"
                value={currentPw}
                onChange={(e) => setCurrentPw(e.target.value)}
                className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                type="button"
                onClick={() => setShowCurrent((v) => !v)}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-700 cursor-pointer"
                aria-label={showCurrent ? "Masquer" : "Afficher"}
              >
                {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="sec-new-pw"
              className="block text-xs font-semibold text-gray-700 mb-1"
            >
              Nouveau mot de passe (12 à 128 caractères)
            </label>
            <div className="relative">
              <input
                id="sec-new-pw"
                name="newPassword"
                type={showNew ? "text" : "password"}
                required
                minLength={12}
                maxLength={128}
                autoComplete="new-password"
                value={newPw}
                onChange={(e) => setNewPw(e.target.value)}
                placeholder="Ex: phrase secrète longue et unique"
                className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                type="button"
                onClick={() => setShowNew((v) => !v)}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-700 cursor-pointer"
                aria-label={showNew ? "Masquer" : "Afficher"}
              >
                {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <PasswordStrengthMeter password={newPw} username={username} />
          </div>

          <div>
            <label
              htmlFor="sec-confirm-pw"
              className="block text-xs font-semibold text-gray-700 mb-1"
            >
              Confirmer le nouveau mot de passe
            </label>
            <div className="relative">
              <input
                id="sec-confirm-pw"
                name="confirmPassword"
                type={showConfirm ? "text" : "password"}
                required
                minLength={12}
                maxLength={128}
                autoComplete="new-password"
                value={confirmPw}
                onChange={(e) => setConfirmPw(e.target.value)}
                className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                type="button"
                onClick={() => setShowConfirm((v) => !v)}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-700 cursor-pointer"
                aria-label={showConfirm ? "Masquer" : "Afficher"}
              >
                {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isPwPending}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold shadow-xs transition disabled:opacity-60 cursor-pointer"
          >
            {isPwPending && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>Mettre à jour le mot de passe</span>
          </button>
        </form>
      </div>

      {/* Active Sessions Management Card (ASVS 3.3.4, 3.7.1) */}
      <div className="bg-white rounded-3xl border border-gray-200/90 shadow-xs p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-gray-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center">
              <MonitorSmartphone className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-gray-900">
                Sessions actives ({sessions.length})
              </h2>
              <p className="text-xs text-gray-500">
                Expiration automatique après 30 minutes d&apos;inactivité ou 12 heures maximum.
              </p>
            </div>
          </div>

          {sessions.length > 1 && (
            <button
              type="button"
              disabled={isRevoking}
              onClick={() => void handleRevokeSession(undefined, true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Déconnecter toutes les autres sessions</span>
            </button>
          )}
        </div>

        {/* Re-authentication input required by ASVS 3.3.4 / 3.7.1 */}
        <div className="max-w-md">
          <label
            htmlFor="session-reauth-pw"
            className="block text-xs font-semibold text-gray-700 mb-1"
          >
            Mot de passe actuel (requis pour révoquer une session)
          </label>
          <div className="relative">
            <input
              id="session-reauth-pw"
              type={showSessionPw ? "text" : "password"}
              autoComplete="current-password"
              value={sessionAuthPassword}
              onChange={(e) => setSessionAuthPassword(e.target.value)}
              placeholder="Confirmez votre mot de passe avant révocation"
              className="w-full pl-3.5 pr-10 py-2 text-xs sm:text-sm bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              type="button"
              onClick={() => setShowSessionPw((v) => !v)}
              className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-700 cursor-pointer"
              aria-label={showSessionPw ? "Masquer" : "Afficher"}
            >
              {showSessionPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {sessionMsg && (
          <div
            className={`p-3 rounded-xl text-xs border ${
              sessionMsg.type === "ok"
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : "bg-rose-50 border-rose-200 text-rose-800"
            }`}
          >
            {sessionMsg.text}
          </div>
        )}

        <div className="divide-y divide-gray-100 border border-gray-200/80 rounded-2xl overflow-hidden">
          {sessions.map((s) => (
            <div
              key={s.id}
              className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-bold text-gray-900 truncate max-w-md">
                    {s.userAgent}
                  </span>
                  {s.isCurrent && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      Session actuelle
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-gray-500">
                  Créée : {new Date(s.createdAt).toLocaleString("fr-FR")} • Dernière activité :{" "}
                  {new Date(s.lastActiveAt).toLocaleString("fr-FR")}
                </p>
              </div>

              {!s.isCurrent && (
                <button
                  type="button"
                  disabled={isRevoking}
                  onClick={() => void handleRevokeSession(s.id, false)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-gray-50 hover:bg-rose-50 text-gray-700 hover:text-rose-700 border border-gray-200 hover:border-rose-200 text-xs font-semibold cursor-pointer shrink-0 disabled:opacity-50"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Déconnecter</span>
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
