"use client";

import { useEffect, useState } from "react";
import { Download, WifiOff, X } from "lucide-react";
import { useStore } from "@/context/StoreContext";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function SwRegister() {
  const { isOnline } = useStore();
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .catch(() => undefined);
    }

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
    };
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
  };

  return (
    <>
      {!isOnline && (
        <div className="bg-amber-600 text-white text-xs sm:text-sm py-2 px-4 flex items-center justify-center gap-2 font-medium">
          <WifiOff className="h-4 w-4 shrink-0" />
          <span>
            Mode hors-ligne actif : consultation du dernier catalogue enregistré.
          </span>
        </div>
      )}

      {deferredPrompt && !dismissed && (
        <div className="fixed bottom-20 md:bottom-5 left-3 right-3 md:left-auto md:right-5 md:max-w-sm z-40 rounded-2xl bg-[var(--color-primary)] text-white shadow-xl border border-white/15 p-3.5 flex items-center gap-3">
          <img
            src="/icons/icon-192x192.png"
            alt="SenServices POS"
            className="h-11 w-11 rounded-xl shrink-0"
          />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold leading-tight truncate">
              Installer l&apos;application POS
            </p>
            <p className="text-xs text-white/80 leading-snug">
              Accès rapide hors-ligne sur votre écran d&apos;accueil.
            </p>
          </div>
          <button
            type="button"
            onClick={handleInstall}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--color-accent)] hover:opacity-95 text-white px-3 py-2 text-xs font-semibold min-h-[40px] shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Installer
          </button>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Fermer"
            className="p-1 text-white/70 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </>
  );
}
