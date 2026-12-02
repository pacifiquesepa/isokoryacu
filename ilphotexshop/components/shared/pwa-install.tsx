"use client";

import { Download, X } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import styles from "./pwa-install.module.css";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

function subscribeToDisplayMode(onChange: () => void) {
  const displayMode = window.matchMedia("(display-mode: standalone)");
  displayMode.addEventListener("change", onChange);
  window.addEventListener("appinstalled", onChange);
  return () => {
    displayMode.removeEventListener("change", onChange);
    window.removeEventListener("appinstalled", onChange);
  };
}

function isRunningAsInstalledApp() {
  const standaloneNavigator = navigator as Navigator & {
    standalone?: boolean;
  };
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    standaloneNavigator.standalone === true
  );
}

export default function PwaInstall() {
  const pathname = usePathname();
  const isStandalone = useSyncExternalStore(
    subscribeToDisplayMode,
    isRunningAsInstalledApp,
    () => false,
  );
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [showInstructions, setShowInstructions] = useState(false);
  const [isPrompting, setIsPrompting] = useState(false);
  const isAppleMobile =
    typeof navigator !== "undefined" &&
    (/iPhone|iPad|iPod/i.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));
  const isAuthRoute = [
    "/login",
    "/register",
    "/forgot-password",
  ].includes(pathname);

  useEffect(() => {
    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };
    const handleAppInstalled = () => {
      setIsInstalled(true);
      setInstallPrompt(null);
      setShowInstructions(false);
    };

    window.addEventListener(
      "beforeinstallprompt",
      handleBeforeInstallPrompt,
    );
    window.addEventListener("appinstalled", handleAppInstalled);

    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js").catch((error: unknown) => {
        console.error("Could not register the app service worker.", error);
      });
    }

    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt,
      );
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  async function handleInstall() {
    if (!installPrompt) {
      setShowInstructions(true);
      return;
    }

    setIsPrompting(true);
    try {
      await installPrompt.prompt();
      const { outcome } = await installPrompt.userChoice;
      if (outcome === "accepted") setIsInstalled(true);
      setInstallPrompt(null);
    } catch (error) {
      console.error("Could not open the app installation prompt.", error);
      setInstallPrompt(null);
      setShowInstructions(true);
    } finally {
      setIsPrompting(false);
    }
  }

  if (isInstalled || isStandalone || isAuthRoute) return null;

  return (
    <>
      <button
        className={styles.installButton}
        disabled={isPrompting}
        onClick={handleInstall}
        type="button"
      >
        <Download aria-hidden="true" size={18} />
        <span>{isPrompting ? "Opening install…" : "Install app"}</span>
      </button>
      {showInstructions && (
        <div className={styles.overlay}>
          <section
            aria-labelledby="pwa-install-title"
            aria-modal="true"
            className={styles.dialog}
            role="dialog"
          >
            <div className={styles.dialogHeader}>
              <h2 id="pwa-install-title">Install ILPhotoX Shop</h2>
              <button
                aria-label="Close install instructions"
                className={styles.closeButton}
                onClick={() => setShowInstructions(false)}
                type="button"
              >
                <X aria-hidden="true" size={20} />
              </button>
            </div>
            <ol>
              {isAppleMobile ? (
                <>
                  <li>Open this page in Safari and tap the Share button.</li>
                  <li>Choose “Add to Home Screen”.</li>
                  <li>Tap “Add” to install the app.</li>
                </>
              ) : (
                <>
                  <li>
                    Open your browser menu or the install icon in the address
                    bar.
                  </li>
                  <li>Choose “Install app” or “Add to Home Screen”.</li>
                  <li>Confirm to add ILPhotoX Shop to your device.</li>
                </>
              )}
            </ol>
          </section>
        </div>
      )}
    </>
  );
}
