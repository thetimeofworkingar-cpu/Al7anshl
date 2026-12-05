"use client";
import { createContext, useCallback, useContext, useState } from "react";
import { CheckCircle2, AlertTriangle, Info } from "lucide-react";

type Kind = "ok" | "error" | "info";
type T = { id: number; msg: string; kind: Kind };
const Ctx = createContext<(msg: string, kind?: Kind) => void>(() => {});

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<T[]>([]);
  const toast = useCallback((msg: string, kind: Kind = "ok") => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x, { id, msg, kind }]);
    setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), 4500);
  }, []);
  return (
    <Ctx.Provider value={toast}>
      {children}
      <div className="pointer-events-none fixed bottom-4 left-4 z-[100] flex flex-col gap-2">
        {items.map((t) => (
          <div key={t.id} className="glass pointer-events-auto flex animate-fadeUp items-center gap-2 px-4 py-3 text-sm shadow-xl">
            {t.kind === "ok" && <CheckCircle2 className="h-4 w-4 text-ok" />}
            {t.kind === "error" && <AlertTriangle className="h-4 w-4 text-danger" />}
            {t.kind === "info" && <Info className="h-4 w-4 text-accent2" />}
            {t.msg}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export const useToast = () => useContext(Ctx);
