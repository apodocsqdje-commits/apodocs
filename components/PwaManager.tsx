"use client";

import { useEffect, useState } from "react";
import { Download, Smartphone, X } from "lucide-react";
import { useI18n } from "@/lib/i18nContext";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

const DISMISS_KEY = "apodocs_pwa_prompt_dismissed";

export default function PwaManager() {
  const { t } = useI18n();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIosBanner, setShowIosBanner] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/", updateViaCache: "none" })
        .catch((err) => {
          console.error("Service worker registration failed:", err);
        });
    }

    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
    if (isStandalone) return;

    let dismissed = false;
    try {
      dismissed = sessionStorage.getItem(DISMISS_KEY) === "1";
    } catch {
      dismissed = false;
    }
    if (dismissed) return;

    const isIos =
      /iPad|iPhone|iPod/.test(navigator.userAgent) &&
      !(window as Window & { MSStream?: unknown }).MSStream;
    let iosTimer: number | undefined;
    if (isIos) {
      iosTimer = window.setTimeout(() => setShowIosBanner(true), 0);
    }

    const onBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setIsDismissed(false);
    };

    const onAppInstalled = () => {
      setDeferredPrompt(null);
      setShowIosBanner(false);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onAppInstalled);
    return () => {
      if (iosTimer !== undefined) window.clearTimeout(iosTimer);
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  const handleDismiss = () => {
    setIsDismissed(true);
    setDeferredPrompt(null);
    setShowIosBanner(false);
    try {
      sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // Ignore storage errors
    }
  };

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") {
      setDeferredPrompt(null);
    }
  };

  if (isDismissed || (!deferredPrompt && !showIosBanner)) {
    return null;
  }

  return (
    <div className="fixed bottom-4 inset-x-4 sm:inset-x-auto sm:ltr:right-5 sm:rtl:left-5 z-40 max-w-sm bg-white border border-blue-200 rounded-2xl shadow-xl p-3.5 flex items-center gap-3 animate-in fade-in slide-in-from-bottom-4 duration-200">
      <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
        <Smartphone className="w-5 h-5" />
      </div>

      <div className="flex-1 min-w-0">
        <p className="text-xs font-bold text-gray-900 truncate">
          {t("pwa.install_title", "Installer ApoDocs sur votre appareil")}
        </p>
        {showIosBanner && !deferredPrompt && (
          <p className="text-[11px] text-gray-600 leading-snug mt-0.5">
            {t(
              "pwa.ios_hint",
              "Sur iPhone/iPad : appuyez sur Partager puis sur « Sur l'écran d'accueil »."
            )}
          </p>
        )}
      </div>

      {deferredPrompt && (
        <button
          type="button"
          onClick={handleInstall}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-2xs transition cursor-pointer shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{t("pwa.install_btn", "Installer")}</span>
        </button>
      )}

      <button
        type="button"
        onClick={handleDismiss}
        aria-label={t("pwa.dismiss", "Fermer")}
        className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition cursor-pointer shrink-0"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
