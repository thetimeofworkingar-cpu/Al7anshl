"use client";
import { useEffect, useState } from "react";
import { Download, CheckCircle2 } from "lucide-react";

type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

/** زر تثبيت التطبيق (PWA) — يظهر نافذة التثبيت الرسمية للمتصفح */
export function InstallButton() {
  const [evt, setEvt] = useState<PromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [hint, setHint] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(display-mode: standalone)").matches) setInstalled(true);
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setEvt(e as PromptEvent);
    };
    const onInstalled = () => setInstalled(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (installed)
    return <div className="btn-ghost cursor-default px-8 py-4 text-lg text-ok"><CheckCircle2 className="h-6 w-6" /> التطبيق مثبّت على جهازك</div>;

  return (
    <div className="text-center">
      <button
        className="btn-gold px-10 py-4 text-lg"
        onClick={async () => {
          if (!evt) return setHint(true);
          await evt.prompt();
          const r = await evt.userChoice;
          if (r.outcome === "accepted") setInstalled(true);
          setEvt(null);
        }}
      >
        <Download className="h-6 w-6" /> تثبيت التطبيق
      </button>
      {hint && <p className="mx-auto mt-3 max-w-sm text-xs text-muted">متصفحك ما سمح بالتثبيت التلقائي. اتبع الخطوات تحت حسب جهازك 👇</p>}
    </div>
  );
}
