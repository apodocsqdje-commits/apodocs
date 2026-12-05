"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw, Home } from "lucide-react";

/**
 * Generic error boundary (ASVS 7.4.1 / 7.4.3):
 * Prevents exposing internal stack traces or database details to end users.
 */
export default function AppErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Unhandled route error:", error.digest || "unknown");
  }, [error]);

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-12 bg-gray-50">
      <div className="max-w-md w-full bg-white border border-gray-200 rounded-2xl shadow-sm p-6 sm:p-8 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 border border-rose-200 flex items-center justify-center mx-auto">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-gray-900">
          Une erreur inattendue est survenue
        </h2>
        <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
          Impossible de traiter cette requête pour le moment. Veuillez réessayer ou revenir à l&apos;accueil.
        </p>
        {error.digest && (
          <p className="text-[11px] font-mono text-gray-400 bg-gray-50 border border-gray-200 rounded-lg py-1.5 px-3 inline-block">
            Réf : {error.digest}
          </p>
        )}
        <div className="flex items-center justify-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Réessayer</span>
          </button>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-semibold transition"
          >
            <Home className="w-3.5 h-3.5" />
            <span>Accueil</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
