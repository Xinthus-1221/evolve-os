"use client";

import * as React from "react";
import { Download, X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "evolve-os-pwa-dismissed";

export function PwaManager() {
  const [deferredPrompt, setDeferredPrompt] =
    React.useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = React.useState(false);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    setDismissed(window.sessionStorage.getItem(DISMISS_KEY) === "1");

    // Register service worker in production / HTTPS / localhost
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js").catch(() => {
        // Ignore registration errors in dev / unsupported contexts
      });
    }

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  if (!deferredPrompt || dismissed) return null;

  const handleInstall = async () => {
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === "accepted") {
      setDeferredPrompt(null);
    }
  };

  return (
    <div
      role="region"
      aria-label="Install Evolve OS"
      className="eos-glass fixed bottom-20 left-4 right-4 z-40 flex items-center justify-between gap-3 rounded-2xl border border-primary/30 px-4 py-3 shadow-lg sm:left-auto sm:right-5 sm:max-w-sm md:bottom-5"
    >
      <div className="min-w-0 space-y-0.5">
        <p className="text-xs font-semibold text-foreground">
          Install Evolve OS
        </p>
        <p className="text-[11px] text-muted-foreground">
          Add to your home screen for offline access.
        </p>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <Button size="sm" className="h-8 rounded-full" onClick={handleInstall}>
          <Download className="h-3.5 w-3.5" />
          Install
        </Button>
        <button
          type="button"
          aria-label="Dismiss install prompt"
          onClick={() => {
            setDismissed(true);
            window.sessionStorage.setItem(DISMISS_KEY, "1");
          }}
          className="rounded-lg p-1 text-muted-foreground hover:text-foreground"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
