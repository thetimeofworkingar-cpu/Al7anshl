"use client";
import { useCallback, useEffect, useState } from "react";
import { Siren, ShieldOff, ShieldCheck, History, Loader2 } from "lucide-react";
import { api, fmtDate } from "../api";
import { Card, Empty, ErrorBox, PageHeader, Spinner, Toggle } from "../ui";
import { useToast } from "../Toast";
import { EventRow, type Ev } from "../EventRow";
import type { EmergencyOptions } from "@/core/protection";

type State = { active: boolean; reason: string | null; startedBy: string; startedAt: string; options: EmergencyOptions } | null;

const OPTS: { key: keyof EmergencyOptions; label: string; desc: string }[] = [
  { key: "lockMessages", label: "إيقاف إرسال الرسائل", desc: "سحب صلاحية الكتابة والتفاعل وإنشاء الدعوات من everyone@" },
  { key: "pauseInvites", label: "إيقاف استقبال الدعوات", desc: "لا أحد يستطيع الدخول عبر الدعوات (حتى 24 ساعة)" },
  { key: "maxVerification", label: "رفع مستوى التحقق للأعلى", desc: "الأعضاء يحتاجون رقم هاتف موثق للكتابة" },
  { key: "pauseDMs", label: "إيقاف الرسائل الخاصة بين الأعضاء", desc: "يمنع إرسال رسائل خاصة مزعجة لأعضاء السيرفر" },
];

export default function Emergency({ guildId }: { guildId: string }) {
  const toast = useToast();
  const [state, setState] = useState<State>(null);
  const [history, setHistory] = useState<Ev[]>([]);
  const [opts, setOpts] = useState<EmergencyOptions | null>(null);
  const [reason, setReason] = useState("");
  const [confirmText, setConfirmText] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [result, setResult] = useState<{ done: string[]; failed: string[] } | null>(null);

  const load = useCallback(() => {
    api<{ state: State; history: Ev[]; defaults: EmergencyOptions }>(`/api/guilds/${guildId}/emergency`)
      .then((d) => { setState(d.state); setHistory(d.history); setOpts((o) => o ?? d.defaults); setLoaded(true); })
      .catch((e) => setErr(e.message));
  }, [guildId]);
  useEffect(() => { load(); }, [load]);

  const activate = async () => {
    setBusy(true);
    try {
      const r = await api<{ done: string[]; failed: string[] }>(`/api/guilds/${guildId}/emergency`, { method: "POST", body: { options: opts, reason, confirm: confirmText } });
      setResult(r);
      toast("🚨 تم تفعيل وضع الطوارئ");
      setConfirmText("");
      load();
    } catch (e) { toast((e as Error).message, "error"); } finally { setBusy(false); }
  };
  const deactivate = async () => {
    setBusy(true);
    try {
      const r = await api<{ done: string[]; failed: string[] }>(`/api/guilds/${guildId}/emergency`, { method: "DELETE" });
      setResult(r);
      toast("تمت إعادة السيرفر للوضع الطبيعي");
      load();
    } catch (e) { toast((e as Error).message, "error"); } finally { setBusy(false); }
  };

  if (err) return <ErrorBox msg={err} retry={load} />;
  if (!loaded || !opts) return <Spinner />;
  const active = !!state?.active;

  return (
    <div className="space-y-5">
      <PageHeader title="وضع الطوارئ" desc="إغلاق السيرفر فوراً عند حدوث هجوم، ثم إعادته كما كان بضغطة" icon={Siren} />

      {active ? (
        <div className="glass animate-fadeUp border-danger/40 p-6 text-center shadow-[0_0_40px_-8px_rgb(239_68_68/0.6)]">
          <Siren className="mx-auto mb-3 h-14 w-14 animate-pulse text-danger" />
          <h2 className="text-2xl font-black text-danger">وضع الطوارئ مفعّل</h2>
          <p className="mt-1 text-sm text-muted">بواسطة {state!.startedBy} • {fmtDate(state!.startedAt, true)}</p>
          {state!.reason && <p className="mt-1 text-sm">السبب: {state!.reason}</p>}
          <button className="btn mt-5 bg-ok px-8 py-3 text-base text-white hover:brightness-110" disabled={busy} onClick={deactivate}>
            {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <ShieldCheck className="h-5 w-5" />} إعادة الوضع الطبيعي
          </button>
        </div>
      ) : (
        <Card title="إجراءات الطوارئ" icon={ShieldOff}>
          <div className="mb-4 grid gap-2 md:grid-cols-2">
            {OPTS.map((o) => (
              <label key={o.key} className="flex items-start justify-between gap-3 rounded-xl border border-line/10 bg-line/5 p-3">
                <span>
                  <span className="block text-sm font-semibold">{o.label}</span>
                  <span className="text-xs text-muted">{o.desc}</span>
                </span>
                <Toggle checked={opts[o.key]} onChange={(v) => setOpts({ ...opts, [o.key]: v })} />
              </label>
            ))}
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <label className="label">السبب (يُسجل)</label>
              <input className="input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="مثال: هجوم سبام من حسابات وهمية" />
            </div>
            <div>
              <label className="label">للتأكيد اكتب: طوارئ</label>
              <input className="input" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} />
            </div>
          </div>
          <button className="btn-danger mt-5 w-full py-4 text-lg shadow-[0_0_30px_-6px_rgb(239_68_68/0.7)]" disabled={busy || confirmText !== "طوارئ"} onClick={activate}>
            {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Siren className="h-6 w-6" />} تفعيل وضع الطوارئ الآن
          </button>
          <p className="mt-2 text-center text-[11px] text-muted">يتم حفظ إعدادات السيرفر الحالية لاستعادتها بالضبط عند الإلغاء. الرومات التي فيها سماح خاص للكتابة تبقى كما هي.</p>
        </Card>
      )}

      {result && (
        <Card title="نتيجة آخر عملية">
          <ul className="space-y-1 text-sm">
            {result.done.map((d) => <li key={d} className="text-ok">✓ {d}</li>)}
            {result.failed.map((d) => <li key={d} className="text-danger">✕ {d}</li>)}
          </ul>
        </Card>
      )}

      <Card title="سجل الطوارئ والهجمات" icon={History}>
        {history.length === 0 ? <Empty icon={History} text="لم يتم تفعيل الطوارئ من قبل" /> : history.map((e) => <EventRow key={e.id} e={e} />)}
      </Card>
    </div>
  );
}
