"use client";
import { useEffect, useState } from "react";
import { Globe, Save, ExternalLink, Plus, Trash2, ChevronUp, ChevronDown, ScrollText, ListChecks, MessageSquare, Palette, Settings2, Eye, AlertTriangle } from "lucide-react";
import { api } from "../api";
import { Card, ErrorBox, PageHeader, Spinner, Toggle } from "../ui";
import { useToast } from "../Toast";
import { RichText } from "../public/Shell";
import { QUESTION_TYPES, type Question } from "@/core/site";

type Site = {
  guildId: string; enabled: boolean; name: string; tagline: string; about: string; bannerUrl: string | null; accent: string; accent2: string; inviteUrl: string | null;
  rules: string; conditions: string; questions: Question[]; open: boolean; requireMember: boolean; cooldownDays: number;
  acceptRoleId: string | null; notifyChannelId: string | null; acceptMessage: string; rejectMessage: string; exists: boolean;
};
type Role = { id: string; name: string; managed: boolean };
type Channel = { id: string; name: string; type: number };

const PRESETS = [
  { name: "أحمر وذهبي", a: "220 38 38", b: "234 179 8" },
  { name: "أسود وذهبي", a: "120 113 108", b: "234 179 8" },
  { name: "بنفسجي نيون", a: "168 85 247", b: "96 165 250" },
  { name: "أخضر ملكي", a: "16 185 129", b: "234 179 8" },
  { name: "أزرق جليدي", a: "59 130 246", b: "165 243 252" },
];
const toHex = (s: string) => "#" + s.split(" ").map((x) => Number(x).toString(16).padStart(2, "0")).join("");
const toRgb = (h: string) => { const n = parseInt(h.slice(1), 16); return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`; };

export default function SiteEditor({ guildId }: { guildId: string }) {
  const toast = useToast();
  const [s, setS] = useState<Site | null>(null);
  const [other, setOther] = useState<{ guildId: string; name: string } | null>(null);
  const [roles, setRoles] = useState<Role[]>([]);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [preview, setPreview] = useState<"" | "rules" | "conditions">("");

  useEffect(() => {
    api<{ site: Site; otherPublic: { guildId: string; name: string } | null }>(`/api/guilds/${guildId}/site`)
      .then((d) => { setS(d.site); setOther(d.otherPublic); })
      .catch((e) => setErr(e.message));
    api<{ roles: Role[] }>(`/api/guilds/${guildId}/roles`).then((d) => setRoles(d.roles.filter((r) => !r.managed && r.id !== guildId))).catch(() => {});
    api<{ channels: Channel[] }>(`/api/guilds/${guildId}/channels`).then((d) => setChannels(d.channels.filter((c) => c.type === 0))).catch(() => {});
  }, [guildId]);

  if (err) return <ErrorBox msg={err} />;
  if (!s) return <Spinner />;

  const set = (p: Partial<Site>) => { setS({ ...s, ...p }); setDirty(true); };
  const setQ = (i: number, p: Partial<Question>) => set({ questions: s.questions.map((q, j) => (j === i ? { ...q, ...p } : q)) });
  const moveQ = (i: number, d: -1 | 1) => {
    const qs = [...s.questions];
    const j = i + d;
    if (j < 0 || j >= qs.length) return;
    [qs[i], qs[j]] = [qs[j], qs[i]];
    set({ questions: qs });
  };

  const save = async () => {
    setBusy(true);
    try {
      const d = await api<{ site: Site }>(`/api/guilds/${guildId}/site`, { method: "PUT", body: s });
      setS(d.site);
      setDirty(false);
      if (d.site.enabled) setOther(null);
      toast(d.site.enabled ? "تم الحفظ — الموقع العام منشور ✨" : "تم الحفظ (الموقع غير منشور)");
    } catch (e) { toast((e as Error).message, "error"); } finally { setBusy(false); }
  };

  return (
    <div className="space-y-5 pb-20">
      <PageHeader title="صفحة العصابة" desc="الموقع العام اللي بيشوفه أي حدا: التقديم، الشروط، القوانين، والإحصائيات" icon={Globe}
        actions={<>
          <a href="/" target="_blank" className="btn-ghost"><ExternalLink className="h-4 w-4" /> فتح الموقع</a>
          <button className="btn-primary" disabled={!dirty || busy} onClick={save}><Save className="h-4 w-4" /> حفظ</button>
        </>} />

      <div className={`glass flex flex-wrap items-center gap-4 p-5 ${s.enabled ? "border-ok/40" : "border-warn/40"}`}>
        <div className={`rounded-2xl p-3 ${s.enabled ? "bg-ok/15 text-ok" : "bg-warn/15 text-warn"}`}><Globe className="h-6 w-6" /></div>
        <div className="flex-1">
          <div className="font-black">{s.enabled ? "الموقع العام منشور ✅" : "الموقع العام غير منشور"}</div>
          <div className="text-xs text-muted">لما يكون منشور، أي حدا بيفتح رابط اللوحة بيشوف صفحة العصابة، وزر "الإدارة" بيدخّل على اللوحة.</div>
          {other && !s.enabled && <div className="mt-1 flex items-center gap-1 text-xs text-warn"><AlertTriangle className="h-3.5 w-3.5" /> الموقع حالياً منشور لسيرفر "{other.name}" — نشر هذا بيلغي ذاك.</div>}
        </div>
        <label className="flex items-center gap-2 text-sm font-bold">نشر <Toggle checked={s.enabled} onChange={(v) => set({ enabled: v })} /></label>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card title="الهوية" icon={Palette}>
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className="label">اسم العصابة</label><input className="input" value={s.name} maxLength={60} onChange={(e) => set({ name: e.target.value })} /></div>
              <div><label className="label">الشعار (سطر تحت الاسم)</label><input className="input" value={s.tagline} maxLength={200} onChange={(e) => set({ tagline: e.target.value })} /></div>
            </div>
            <div><label className="label">من نحن</label><textarea className="input min-h-[90px]" value={s.about} maxLength={3000} onChange={(e) => set({ about: e.target.value })} /></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className="label">صورة خلفية (رابط https، اختياري)</label><input className="input" dir="ltr" value={s.bannerUrl ?? ""} onChange={(e) => set({ bannerUrl: e.target.value || null })} placeholder="https://..." /></div>
              <div><label className="label">رابط دعوة الديسكورد (اختياري)</label><input className="input" dir="ltr" value={s.inviteUrl ?? ""} onChange={(e) => set({ inviteUrl: e.target.value || null })} placeholder="https://discord.gg/..." /></div>
            </div>
            <div>
              <label className="label">ألوان الموقع</label>
              <div className="mb-2 flex flex-wrap gap-2">
                {PRESETS.map((p) => (
                  <button key={p.name} onClick={() => set({ accent: p.a, accent2: p.b })}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold ${s.accent === p.a && s.accent2 === p.b ? "border-accent bg-accent/10" : "border-line/10"}`}>
                    <span className="h-4 w-4 rounded-full" style={{ background: `rgb(${p.a})` }} /><span className="-mr-3 h-4 w-4 rounded-full ring-2 ring-bg" style={{ background: `rgb(${p.b})` }} />{p.name}
                  </button>
                ))}
              </div>
              <div className="flex gap-3">
                <label className="flex items-center gap-2 text-xs">الأساسي <input type="color" value={toHex(s.accent)} onChange={(e) => set({ accent: toRgb(e.target.value) })} className="h-8 w-10 cursor-pointer bg-transparent" /></label>
                <label className="flex items-center gap-2 text-xs">الذهبي/الثانوي <input type="color" value={toHex(s.accent2)} onChange={(e) => set({ accent2: toRgb(e.target.value) })} className="h-8 w-10 cursor-pointer bg-transparent" /></label>
              </div>
            </div>
          </div>
        </Card>

        <Card title="إعدادات التقديم" icon={Settings2}>
          <div className="space-y-3">
            <label className="flex items-center justify-between rounded-xl bg-line/5 p-3 text-sm">التقديم مفتوح <Toggle checked={s.open} onChange={(v) => set({ open: v })} /></label>
            <label className="flex items-center justify-between rounded-xl bg-line/5 p-3 text-sm">لازم يكون عضو بسيرفر الديسكورد <Toggle checked={s.requireMember} onChange={(v) => set({ requireMember: v })} /></label>
            <div><label className="label">أيام الانتظار قبل التقديم مرة ثانية بعد الرفض</label><input type="number" min={0} max={365} className="input" value={s.cooldownDays} onChange={(e) => set({ cooldownDays: Number(e.target.value) })} /></div>
            <div>
              <label className="label">رتبة تنعطى تلقائياً عند القبول</label>
              <select className="input" value={s.acceptRoleId ?? ""} onChange={(e) => set({ acceptRoleId: e.target.value || null })}>
                <option value="">— بدون رتبة —</option>
                {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
            </div>
            <div>
              <label className="label">روم إشعارات التقديمات الجديدة (بالديسكورد)</label>
              <select className="input" value={s.notifyChannelId ?? ""} onChange={(e) => set({ notifyChannelId: e.target.value || null })}>
                <option value="">— بدون إشعار —</option>
                {channels.map((c) => <option key={c.id} value={c.id}># {c.name}</option>)}
              </select>
            </div>
          </div>
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        {([["conditions", "شروط القبول", ListChecks], ["rules", "قوانين العصابة", ScrollText]] as const).map(([key, title, Icon]) => (
          <Card key={key} title={title} icon={Icon} action={<button className="flex items-center gap-1 text-xs text-accent" onClick={() => setPreview(preview === key ? "" : key)}><Eye className="h-3.5 w-3.5" /> {preview === key ? "تعديل" : "معاينة"}</button>}>
            {preview === key ? (
              <div className="max-h-96 overflow-y-auto rounded-xl bg-black/30 p-4"><RichText text={s[key]} /></div>
            ) : (
              <>
                <textarea className="input min-h-[260px] leading-7" value={s[key]} maxLength={10000} onChange={(e) => set({ [key]: e.target.value } as Partial<Site>)} />
                <p className="mt-2 text-[11px] text-muted">سطر يبدأ بـ <b>#</b> = عنوان • سطر يبدأ بـ <b>-</b> = بند مرقّم • غير هيك = فقرة عادية</p>
              </>
            )}
          </Card>
        ))}
      </div>

      <Card title={`أسئلة التقديم (${s.questions.length})`} icon={ListChecks}
        action={<button className="btn-ghost !py-1.5 text-xs" disabled={s.questions.length >= 25} onClick={() => set({ questions: [...s.questions, { id: `q${Date.now().toString(36)}`, label: "", type: "short", required: true }] })}><Plus className="h-3.5 w-3.5" /> سؤال</button>}>
        <div className="space-y-3">
          {s.questions.map((q, i) => (
            <div key={q.id} className="rounded-2xl border border-line/10 bg-line/5 p-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="grid h-7 w-7 place-items-center rounded-lg bg-accent/20 text-xs font-black text-accent">{i + 1}</span>
                <input className="input min-w-[200px] flex-1" placeholder="نص السؤال" value={q.label} maxLength={200} onChange={(e) => setQ(i, { label: e.target.value })} />
                <select className="input w-auto" value={q.type} onChange={(e) => setQ(i, { type: e.target.value as Question["type"], options: e.target.value === "select" ? q.options ?? ["", ""] : undefined })}>
                  {QUESTION_TYPES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
                </select>
                <label className="flex items-center gap-1 text-xs">إجباري <Toggle checked={q.required} onChange={(v) => setQ(i, { required: v })} /></label>
                <div className="flex">
                  <button className="rounded p-1 text-muted hover:text-fg" onClick={() => moveQ(i, -1)}><ChevronUp className="h-4 w-4" /></button>
                  <button className="rounded p-1 text-muted hover:text-fg" onClick={() => moveQ(i, 1)}><ChevronDown className="h-4 w-4" /></button>
                  <button className="rounded p-1 text-muted hover:text-danger" onClick={() => set({ questions: s.questions.filter((_, j) => j !== i) })}><Trash2 className="h-4 w-4" /></button>
                </div>
              </div>
              {q.type === "select" ? (
                <div className="mt-2">
                  <label className="label">الخيارات (كل خيار بسطر)</label>
                  <textarea className="input min-h-[80px]" value={(q.options ?? []).join("\n")} onChange={(e) => setQ(i, { options: e.target.value.split("\n") })} />
                </div>
              ) : (
                <input className="input mt-2" placeholder="نص توضيحي داخل الخانة (اختياري)" value={q.placeholder ?? ""} maxLength={150} onChange={(e) => setQ(i, { placeholder: e.target.value })} />
              )}
            </div>
          ))}
        </div>
      </Card>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card title="رسالة القبول (على الخاص)" icon={MessageSquare}>
          <textarea className="input min-h-[120px]" value={s.acceptMessage} maxLength={1500} onChange={(e) => set({ acceptMessage: e.target.value })} />
          <p className="mt-2 text-[11px] text-muted">بتنبعت بإمبد ذهبي فخم مع شعار السيرفر، ورقم الطلب، واسم اللي راجعه.</p>
        </Card>
        <Card title="رسالة الرفض (على الخاص)" icon={MessageSquare}>
          <textarea className="input min-h-[120px]" value={s.rejectMessage} maxLength={1500} onChange={(e) => set({ rejectMessage: e.target.value })} />
          <p className="mt-2 text-[11px] text-muted">بتنبعت بإمبد أحمر، ومعها موعد التقديم من جديد.</p>
        </Card>
      </div>

      {dirty && (
        <div className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 animate-fadeUp items-center gap-3 rounded-2xl border border-accent/40 bg-surface/95 px-5 py-3 shadow-glow backdrop-blur">
          <span className="text-sm font-semibold">لديك تغييرات غير محفوظة</span>
          <button className="btn-primary" disabled={busy} onClick={save}><Save className="h-4 w-4" /> حفظ الآن</button>
        </div>
      )}
    </div>
  );
}
