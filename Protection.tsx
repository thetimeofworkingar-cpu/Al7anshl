"use client";
import { useEffect, useState } from "react";
import { ShieldAlert, Save, ShieldCheck, RotateCcw, UserCheck, Activity } from "lucide-react";
import { api } from "../api";
import { Card, Empty, ErrorBox, PageHeader, Spinner, Toggle } from "../ui";
import { useToast } from "../Toast";
import { EventRow, type Ev } from "../EventRow";
import { useLiveEvents } from "../Live";
import { MODULES, PUNISH_LABELS, type ProtectionConfig } from "@/core/protection";

type Role = { id: string; name: string; managed: boolean };
type Channel = { id: string; name: string; type: number };

const FIELD_LABELS: Record<string, string> = {
  messages: "عدد الرسائل", seconds: "خلال (ثانية)", duplicates: "رسائل مكررة متتالية", timeoutMinutes: "مدة الإسكات (دقيقة)",
  maxMentions: "أقصى عدد منشن في رسالة", blockEveryone: "منع everyone و here", allowedDomains: "مواقع مسموحة (افصل بفاصلة)",
  joins: "عدد الداخلين", autoEmergency: "تفعيل وضع الطوارئ تلقائياً", minAgeDays: "أقل عمر للحساب (يوم)", punishAdder: "معاقبة من أضاف البوت (سحب رتبه)",
  channelDeletes: "حذف رومات", roleDeletes: "حذف رتب", bans: "حظر أعضاء", kicks: "طرد أعضاء", revert: "إرجاع التغيير تلقائياً", action: "العقوبة",
};
const ACTIONS: Record<string, string[]> = {
  antiSpam: ["delete", "warn", "timeout", "kick", "ban"],
  antiMention: ["delete", "warn", "timeout", "kick", "ban"],
  antiLinks: ["delete", "warn", "timeout", "kick", "ban"],
  antiInvites: ["delete", "warn", "timeout", "kick", "ban"],
  antiRaid: ["none", "kick", "ban"],
  newAccounts: ["timeout", "kick", "ban"],
  antiBots: ["kick", "ban"],
  antiNuke: ["strip", "kick", "ban"],
  antiPermAbuse: ["strip", "kick", "ban"],
  antiWebhook: ["strip", "kick", "ban"],
};

export default function Protection({ guildId }: { guildId: string }) {
  const toast = useToast();
  const [cfg, setCfg] = useState<ProtectionConfig | null>(null);
  const [defaults, setDefaults] = useState<ProtectionConfig | null>(null);
  const [hits, setHits] = useState<Ev[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [userId, setUserId] = useState("");

  useEffect(() => {
    api<{ config: ProtectionConfig; defaults: ProtectionConfig; hits: Ev[] }>(`/api/guilds/${guildId}/protection`)
      .then((d) => { setCfg(d.config); setDefaults(d.defaults); setHits(d.hits); })
      .catch((e) => setErr(e.message));
    api<{ roles: Role[] }>(`/api/guilds/${guildId}/roles`).then((d) => setRoles(d.roles.filter((r) => r.id !== guildId))).catch(() => {});
    api<{ channels: Channel[] }>(`/api/guilds/${guildId}/channels`).then((d) => setChannels(d.channels.filter((c) => c.type === 0 || c.type === 5))).catch(() => {});
  }, [guildId]);

  useLiveEvents((e) => { if (e.source === "protection") setHits((h) => [e, ...h].slice(0, 25)); });

  if (err) return <ErrorBox msg={err} />;
  if (!cfg || !defaults) return <Spinner />;

  const set = (next: ProtectionConfig) => { setCfg(next); setDirty(true); };
  const setMod = (key: keyof ProtectionConfig, patch: Record<string, unknown>) =>
    set({ ...cfg, [key]: { ...(cfg[key] as object), ...patch } } as ProtectionConfig);

  const save = async () => {
    setBusy(true);
    try {
      const d = await api<{ config: ProtectionConfig }>(`/api/guilds/${guildId}/protection`, { method: "PUT", body: { config: cfg } });
      setCfg(d.config);
      setDirty(false);
      toast("تم حفظ إعدادات الحماية وتطبيقها فوراً على البوت");
    } catch (e) { toast((e as Error).message, "error"); } finally { setBusy(false); }
  };

  const enabledCount = MODULES.filter((m) => (cfg[m.key] as { enabled: boolean }).enabled).length;
  const toggleList = (key: "whitelistRoles" | "ignoredChannels", id: string) =>
    set({ ...cfg, [key]: cfg[key].includes(id) ? cfg[key].filter((x) => x !== id) : [...cfg[key], id] });

  return (
    <div className="pb-20">
      <PageHeader title="مركز الحماية" desc={`${enabledCount} من ${MODULES.length} أنظمة مفعّلة — كل نظام يعمل بشكل مستقل`} icon={ShieldAlert}
        actions={<>
          <button className="btn-ghost" onClick={() => set(structuredClone(defaults))}><RotateCcw className="h-4 w-4" /> الإعدادات الافتراضية</button>
          <button className="btn-primary" disabled={!dirty || busy} onClick={save}><Save className="h-4 w-4" /> حفظ</button>
        </>} />

      <div className="grid gap-4 lg:grid-cols-2">
        {MODULES.map((m) => {
          const mod = cfg[m.key] as Record<string, unknown> & { enabled: boolean };
          return (
            <section key={m.key} className={`glass animate-fadeUp p-5 transition ${mod.enabled ? "border-accent/30 shadow-glow" : "opacity-80"}`}>
              <div className="mb-3 flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className={`rounded-xl p-2 ${mod.enabled ? "bg-ok/15 text-ok" : "bg-line/10 text-muted"}`}>
                    {mod.enabled ? <ShieldCheck className="h-5 w-5" /> : <ShieldAlert className="h-5 w-5" />}
                  </div>
                  <div>
                    <h3 className="font-bold">{m.title}</h3>
                    <p className="text-xs text-muted">{m.desc}</p>
                  </div>
                </div>
                <Toggle checked={mod.enabled} onChange={(v) => setMod(m.key, { enabled: v })} />
              </div>
              {mod.enabled && (
                <div className="grid gap-3 border-t border-line/10 pt-3 sm:grid-cols-2">
                  {Object.entries(mod).filter(([k]) => k !== "enabled").map(([k, v]) => {
                    if (k === "timeoutMinutes" && !["timeout"].includes(String(mod.action))) return null;
                    const label = FIELD_LABELS[k] ?? k;
                    if (k === "action")
                      return (
                        <label key={k} className="block">
                          <span className="label">{label}</span>
                          <select className="input" value={String(v)} onChange={(e) => setMod(m.key, { action: e.target.value })}>
                            {ACTIONS[m.key].map((a) => <option key={a} value={a}>{PUNISH_LABELS[a]}</option>)}
                          </select>
                        </label>
                      );
                    if (typeof v === "boolean")
                      return (
                        <label key={k} className="flex items-center justify-between gap-2 rounded-xl bg-line/5 p-2 text-sm sm:col-span-2">
                          {label}
                          <Toggle checked={v} onChange={(x) => setMod(m.key, { [k]: x })} />
                        </label>
                      );
                    if (Array.isArray(v))
                      return (
                        <label key={k} className="block sm:col-span-2">
                          <span className="label">{label}</span>
                          <input className="input" dir="ltr" defaultValue={v.join(", ")} onBlur={(e) => setMod(m.key, { [k]: e.target.value.split(/[,\s]+/).filter(Boolean) })} />
                        </label>
                      );
                    return (
                      <label key={k} className="block">
                        <span className="label">{label}</span>
                        <input type="number" min={0} className="input" value={Number(v)} onChange={(e) => setMod(m.key, { [k]: Number(e.target.value) })} />
                      </label>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <Card title="القائمة البيضاء (لا تُطبق عليهم الحماية)" icon={UserCheck}>
          <label className="mb-3 flex items-center justify-between rounded-xl bg-line/5 p-2 text-sm">
            استثناء المسؤولين (Administrator / Manage Server) من حماية الرسائل
            <Toggle checked={cfg.ignoreAdmins} onChange={(v) => set({ ...cfg, ignoreAdmins: v })} />
          </label>
          <p className="mb-3 text-[11px] text-muted">ملاحظة: حماية التخريب لا تستثني المسؤولين — فقط المالك والأشخاص والرتب في القائمة البيضاء.</p>
          <div className="label">أعضاء موثوقون (ID)</div>
          <div className="mb-2 flex gap-2">
            <input className="input font-mono" dir="ltr" placeholder="User ID" value={userId} onChange={(e) => setUserId(e.target.value.trim())} />
            <button className="btn-ghost" disabled={!/^\d{15,21}$/.test(userId)} onClick={() => { set({ ...cfg, whitelistUsers: [...new Set([...cfg.whitelistUsers, userId])] }); setUserId(""); }}>إضافة</button>
          </div>
          <div className="mb-4 flex flex-wrap gap-1">
            {cfg.whitelistUsers.map((u) => (
              <span key={u} className="chip bg-accent/15 font-mono text-accent" dir="ltr">{u}<button onClick={() => set({ ...cfg, whitelistUsers: cfg.whitelistUsers.filter((x) => x !== u) })}>×</button></span>
            ))}
          </div>
          <div className="label">رتب موثوقة</div>
          <div className="flex max-h-48 flex-wrap gap-1 overflow-y-auto">
            {roles.filter((r) => !r.managed).map((r) => (
              <button key={r.id} onClick={() => toggleList("whitelistRoles", r.id)} className={`chip border ${cfg.whitelistRoles.includes(r.id) ? "border-accent bg-accent/20 text-accent" : "border-line/10 text-muted"}`}>{r.name}</button>
            ))}
          </div>
        </Card>
        <Card title="رومات مستثناة من حماية الرسائل" icon={ShieldCheck}>
          <div className="flex max-h-72 flex-wrap gap-1 overflow-y-auto">
            {channels.map((c) => (
              <button key={c.id} onClick={() => toggleList("ignoredChannels", c.id)} className={`chip border ${cfg.ignoredChannels.includes(c.id) ? "border-accent bg-accent/20 text-accent" : "border-line/10 text-muted"}`}># {c.name}</button>
            ))}
          </div>
        </Card>
      </div>

      <Card title="آخر تدخلات نظام الحماية (مباشر)" icon={Activity} className="mt-5">
        {hits.length === 0 ? <Empty icon={ShieldCheck} text="لم يتدخل نظام الحماية بعد — كل شيء هادئ" /> : hits.map((e) => <EventRow key={e.id} e={e} compact />)}
      </Card>

      {dirty && (
        <div className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 animate-fadeUp items-center gap-3 rounded-2xl border border-accent/40 bg-surface/95 px-5 py-3 shadow-glow backdrop-blur">
          <span className="text-sm font-semibold">لديك تغييرات غير محفوظة</span>
          <button className="btn-primary" disabled={busy} onClick={save}><Save className="h-4 w-4" /> حفظ الآن</button>
        </div>
      )}
    </div>
  );
}
