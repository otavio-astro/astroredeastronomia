import { useEffect, useState } from "react";
import { registerAppServiceWorker } from "@/lib/register-sw";
import { Download, MoreVertical, Share, X } from "lucide-react";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const DISMISS_KEY = "astro-rede-install-banner-dismissed";

function rememberDismissal() {
  try {
    window.localStorage.setItem(DISMISS_KEY, "true");
  } catch {
    // The banner still closes when browser storage is unavailable.
  }
}

export function InstallAppBanner() {
  useEffect(() => { void registerAppServiceWorker(); }, []);
  const [visible, setVisible] = useState(false);
  const [ios, setIos] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);

  useEffect(() => {
    const mobile = window.matchMedia("(max-width: 767px)").matches;
    const navigatorWithStandalone = window.navigator as Navigator & { standalone?: boolean };
    const installed =
      window.matchMedia("(display-mode: standalone)").matches || navigatorWithStandalone.standalone === true;
    let dismissed = false;
    try {
      dismissed = window.localStorage.getItem(DISMISS_KEY) === "true";
    } catch {
      dismissed = false;
    }
    if (!mobile || installed || dismissed) return;

    setIos(/iphone|ipad|ipod/i.test(window.navigator.userAgent));
    setVisible(true);

    const onInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    };
    const onInstalled = () => {
      setVisible(false);
      setInstallPrompt(null);
      rememberDismissal();
    };

    window.addEventListener("beforeinstallprompt", onInstallPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onInstallPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const dismiss = () => {
    setVisible(false);
    rememberDismissal();
  };

  const install = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    setInstallPrompt(null);
    if (choice.outcome === "accepted") setVisible(false);
  };

  if (!visible) return null;

  return (
    <aside
      aria-label="Instalar o Astro Rede"
      className="glass-card fixed inset-x-3 bottom-20 z-50 mx-auto max-w-sm rounded-2xl p-3 md:hidden"
    >
      <div className="flex items-start gap-3">
        <img src="/favicon.png" alt="" className="h-11 w-11 shrink-0 rounded-xl" />
        <div className="min-w-0 flex-1">
          <p className="font-display text-sm font-semibold">Leve o Astro Rede com você</p>
          <p className="mt-0.5 text-xs text-muted-foreground">Adicione o app à tela inicial do seu celular.</p>
          {ios ? (
            <p className="mt-2 flex items-start gap-1.5 text-xs text-muted-foreground">
              <Share className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                No Safari, toque em <strong className="font-semibold text-foreground">Compartilhar</strong> e depois em{" "}
                <strong className="font-semibold text-foreground">Adicionar à Tela de Início</strong>.
              </span>
            </p>
          ) : installPrompt ? (
            <button
              type="button"
              onClick={() => void install()}
              className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" /> Instalar app
            </button>
          ) : (
            <p className="mt-2 flex items-start gap-1.5 text-xs text-muted-foreground">
              <MoreVertical className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>No menu do navegador, toque em Instalar app ou Adicionar à tela inicial.</span>
            </p>
          )}
        </div>
        <button type="button" onClick={dismiss} aria-label="Fechar sugestão de instalação" className="p-1 text-muted-foreground">
          <X className="h-4 w-4" />
        </button>
      </div>
    </aside>
  );
}
