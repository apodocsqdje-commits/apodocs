"use client";

/**
 * Last-resort global error boundary (ASVS 7.4.3).
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="fr">
      <body className="min-h-screen bg-gray-50 flex items-center justify-center p-4 font-sans text-gray-900">
        <div className="max-w-md w-full bg-white border border-gray-200 rounded-2xl shadow-sm p-7 text-center space-y-4">
          <h1 className="text-lg font-bold">Service momentanément indisponible</h1>
          <p className="text-sm text-gray-600">
            Une erreur technique s&apos;est produite. Veuillez recharger la page.
          </p>
          {error.digest && (
            <p className="text-xs font-mono text-gray-400">Réf : {error.digest}</p>
          )}
          <button
            type="button"
            onClick={reset}
            className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold cursor-pointer"
          >
            Recharger
          </button>
        </div>
      </body>
    </html>
  );
}
