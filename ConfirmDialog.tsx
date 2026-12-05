"use client";
import { useCallback, useRef, useState } from "react";
import { AlertTriangle } from "lucide-react";

type Opts = { title: string; message?: string; confirmText?: string; danger?: boolean; withReason?: boolean };
type Result = { ok: boolean; reason: string };

/** تأكيد إلزامي قبل العمليات الخطيرة، مع حقل سبب اختياري يُسجَّل في Discord */
export function useConfirm() {
  const [opts, setOpts] = useState<Opts | null>(null);
  const [reason, setReason] = useState("");
  const resolver = useRef<(r: Result) => void>();

  const confirm = useCallback((o: Opts) => {
    setReason("");
    setOpts(o);
    return new Promise<Result>((res) => (resolver.current = res));
  }, []);

  const close = (ok: boolean) => {
    resolver.current?.({ ok, reason });
    setOpts(null);
  };

  const dialog = opts ? (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" onClick={() => close(false)}>
      <div className="glass w-full max-w-md animate-fadeUp p-6" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center gap-3">
          <div className={`rounded-xl p-2 ${opts.danger ? "bg-danger/15 text-danger" : "bg-accent/15 text-accent"}`}>
            <AlertTriangle className="h-5 w-5" />
          </div>
          <h3 className="text-lg font-bold">{opts.title}</h3>
        </div>
        {opts.message && <p className="mb-4 text-sm text-muted">{opts.message}</p>}
        {opts.withReason && (
          <div className="mb-4">
            <label className="label">السبب (يظهر في سجل Discord)</label>
            <input className="input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="اكتب السبب..." autoFocus />
          </div>
        )}
        <div className="flex justify-end gap-2">
          <button className="btn-ghost" onClick={() => close(false)}>إلغاء</button>
          <button className={opts.danger ? "btn-danger" : "btn-primary"} onClick={() => close(true)}>
            {opts.confirmText ?? "تأكيد"}
          </button>
        </div>
      </div>
    </div>
  ) : null;

  return { confirm, dialog };
}
