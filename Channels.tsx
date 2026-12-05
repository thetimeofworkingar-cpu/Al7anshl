"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Hash, Volume2, FolderOpen, Plus, Pencil, Trash2, ChevronUp, ChevronDown, Lock, MicOff, HeadphoneOff, MonitorUp, KeyRound } from "lucide-react";
import { api, avatar } from "../api";
import { Badge, Empty, ErrorBox, Modal, PageHeader, Spinner, Toggle } from "../ui";
import { useToast } from "../Toast";
import { useConfirm } from "../ConfirmDialog";

type Overwrite = { id: string; type: 0 | 1; allow: string; deny: string };
type Channel = { id: string; type: number; name: string; position: number; parent_id: string | null; topic?: string | null; rate_limit_per_user?: number; permission_overwrites?: Overwrite[] };
type Role = { id: string; name: string; position: number };
type VoiceUser = { id: string; name: string; avatar: string | null; mute: boolean; deaf: boolean; streaming: boolean };

const TYPE_ICON: Record<number, typeof Hash> = { 0: Hash, 2: Volume2, 4: FolderOpen, 5: Hash, 13: Volume2, 15: Hash };
const TYPE_NAME: Record<number, string> = { 0: "كتابي", 2: "صوتي", 4: "تصنيف", 5: "إعلانات", 13: "منصة", 15: "منتدى" };
const OW_PERMS = [
  { bit: 1n << 10n, label: "رؤية الروم" },
  { bit: 1n << 11n, label: "إرسال رسائل" },
  { bit: 1n << 15n, label: "إرفاق ملفات" },
  { bit: 1n << 6n, label: "إضافة تفاعلات" },
  { bit: 1n << 20n, label: "الاتصال (صوتي)" },
  { bit: 1n << 21n, label: "التحدث (صوتي)" },
  { bit: 1n << 13n, label: "إدارة الرسائل" },
];
const SLOWMODES = [0, 5, 10, 30, 60, 300, 900, 3600];

type Form = { id?: string; name: string; type: number; parent_id: string; topic: string; private: boolean; rate: number };

export default function Channels({ guildId }: { guildId: string }) {
  const toast = useToast();
  const { confirm, dialog } = useConfirm();
  const [channels, setChannels] = useState<Channel[] | null>(null);
  const [roles, setRoles] = useState<Role[]>([]);
  const [voice, setVoice] = useState<Record<string, VoiceUser[]>>({});
  const [err, setErr] = useState("");
  const [form, setForm] = useState<Form | null>(null);
  const [perm, setPerm] = useState<Channel | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setErr("");
    api<{ channels: Channel[] }>(`/api/guilds/${guildId}/channels`).then((d) => setChannels(d.channels)).catch((e) => setErr(e.message));
  }, [guildId]);
  useEffect(() => {
    load();
    api<{ roles: Role[] }>(`/api/guilds/${guildId}/roles`).then((d) => setRoles(d.roles)).catch(() => {});
    const v = () => api<{ voice: Record<string, VoiceUser[]> }>(`/api/guilds/${guildId}/voice`).then((d) => setVoice(d.voice)).catch(() => {});
    v();
    const t = setInterval(v, 10_000);
    return () => clearInterval(t);
  }, [guildId, load]);

  const groups = useMemo(() => {
    const list = channels ?? [];
    const cats = list.filter((c) => c.type === 4).sort((a, b) => a.position - b.position);
    const kids = (pid: string | null) => list.filter((c) => c.type !== 4 && c.parent_id === pid).sort((a, b) => (a.type === 2) === (b.type === 2) ? a.position - b.position : a.type === 2 ? 1 : -1);
    return [{ cat: null as Channel | null, items: kids(null) }, ...cats.map((c) => ({ cat: c, items: kids(c.id) }))];
  }, [channels]);
  const categories = (channels ?? []).filter((c) => c.type === 4);

  const save = async () => {
    if (!form) return;
    setBusy(true);
    try {
      if (form.id) {
        await api(`/api/guilds/${guildId}/channels/${form.id}`, {
          method: "PATCH",
          body: { name: form.name, topic: form.type === 0 ? form.topic : undefined, parent_id: form.type !== 4 ? form.parent_id || null : undefined, rate_limit_per_user: form.type === 0 ? form.rate : undefined },
        });
      } else {
        await api(`/api/guilds/${guildId}/channels`, { method: "POST", body: { name: form.name, type: form.type, parent_id: form.parent_id || null, topic: form.topic, private: form.private } });
      }
      toast(form.id ? "تم حفظ الروم" : "تم إنشاء الروم");
      setForm(null);
      load();
    } catch (e) { toast((e as Error).message, "error"); } finally { setBusy(false); }
  };

  const remove = async (c: Channel) => {
    const r = await confirm({ title: `حذف ${TYPE_NAME[c.type] ?? "الروم"}`, message: `حذف "${c.name}" نهائياً مع كل رسائله؟ لا يمكن التراجع.`, danger: true, confirmText: "حذف نهائي" });
    if (!r.ok) return;
    try {
      await api(`/api/guilds/${guildId}/channels/${c.id}`, { method: "DELETE" });
      toast("تم الحذف");
      load();
    } catch (e) { toast((e as Error).message, "error"); }
  };

  const move = async (c: Channel, dir: -1 | 1) => {
    try {
      await api(`/api/guilds/${guildId}/channels/${c.id}`, { method: "PATCH", body: { position: Math.max(0, c.position + dir) } });
      load();
    } catch (e) { toast((e as Error).message, "error"); }
  };

  const row = (c: Channel) => {
    const Icon = TYPE_ICON[c.type] ?? Hash;
    const priv = c.permission_overwrites?.some((o) => o.id === guildId && (BigInt(o.deny) & (1n << 10n)) !== 0n);
    const users = voice[c.id] ?? [];
    return (
      <div key={c.id} className="rounded-xl transition hover:bg-line/5">
        <div className="flex items-center gap-2 px-3 py-2">
          <Icon className="h-4 w-4 shrink-0 text-muted" />
          <span className="flex-1 truncate text-sm font-semibold">{c.name}</span>
          {priv && <Lock className="h-3.5 w-3.5 text-warn" />}
          {c.rate_limit_per_user ? <Badge tone="muted">بطيء {c.rate_limit_per_user}ث</Badge> : null}
          {users.length > 0 && <Badge tone="ok">{users.length} متصل</Badge>}
          <div className="flex gap-0.5">
            <button className="rounded p-1 text-muted hover:text-fg" onClick={() => move(c, -1)} title="رفع"><ChevronUp className="h-4 w-4" /></button>
            <button className="rounded p-1 text-muted hover:text-fg" onClick={() => move(c, 1)} title="خفض"><ChevronDown className="h-4 w-4" /></button>
            <button className="rounded p-1 text-muted hover:text-accent2" onClick={() => setPerm(c)} title="الصلاحيات"><KeyRound className="h-4 w-4" /></button>
            <button className="rounded p-1 text-muted hover:text-accent" title="تعديل"
              onClick={() => setForm({ id: c.id, name: c.name, type: c.type, parent_id: c.parent_id ?? "", topic: c.topic ?? "", private: !!priv, rate: c.rate_limit_per_user ?? 0 })}>
              <Pencil className="h-4 w-4" />
            </button>
            <button className="rounded p-1 text-muted hover:text-danger" onClick={() => remove(c)} title="حذف"><Trash2 className="h-4 w-4" /></button>
          </div>
        </div>
        {users.length > 0 && (
          <div className="space-y-1 pb-2 pr-9">
            {users.map((u) => (
              <div key={u.id} className="flex items-center gap-2 text-xs">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={avatar(u.id, u.avatar, 32)} alt="" className="h-5 w-5 rounded-full" />
                <span>{u.name}</span>
                {u.mute && <MicOff className="h-3 w-3 text-danger" />}
                {u.deaf && <HeadphoneOff className="h-3 w-3 text-danger" />}
                {u.streaming && <MonitorUp className="h-3 w-3 text-accent" />}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div>
      {dialog}
      <PageHeader title="إدارة الرومات" desc="الرومات والتصنيفات والصلاحيات، ومن في الرومات الصوتية الآن" icon={Hash}
        actions={<button className="btn-primary" onClick={() => setForm({ name: "", type: 0, parent_id: "", topic: "", private: false, rate: 0 })}><Plus className="h-4 w-4" /> إنشاء</button>} />
      {err ? <ErrorBox msg={err} retry={load} /> : !channels ? <Spinner /> : (
        <div className="grid gap-4 lg:grid-cols-2">
          {groups.filter((g) => g.cat || g.items.length).map((g) => (
            <div key={g.cat?.id ?? "none"} className="glass animate-fadeUp p-3">
              <div className="mb-2 flex items-center gap-2 px-2">
                <FolderOpen className="h-4 w-4 text-accent" />
                <span className="flex-1 text-xs font-black uppercase tracking-wide text-muted">{g.cat?.name ?? "بدون تصنيف"}</span>
                {g.cat && (
                  <div className="flex gap-0.5">
                    <button className="rounded p-1 text-muted hover:text-accent" onClick={() => setForm({ name: "", type: 0, parent_id: g.cat!.id, topic: "", private: false, rate: 0 })} title="إضافة روم هنا"><Plus className="h-4 w-4" /></button>
                    <button className="rounded p-1 text-muted hover:text-accent" onClick={() => setForm({ id: g.cat!.id, name: g.cat!.name, type: 4, parent_id: "", topic: "", private: false, rate: 0 })}><Pencil className="h-4 w-4" /></button>
                    <button className="rounded p-1 text-muted hover:text-danger" onClick={() => remove(g.cat!)}><Trash2 className="h-4 w-4" /></button>
                  </div>
                )}
              </div>
              {g.items.length ? g.items.map(row) : <p className="px-3 py-2 text-xs text-muted">فارغ</p>}
            </div>
          ))}
        </div>
      )}

      <Modal open={!!form} onClose={() => setForm(null)} title={form?.id ? "تعديل" : "إنشاء روم أو تصنيف"}>
        {form && (
          <div className="space-y-3">
            {!form.id && (
              <div className="grid grid-cols-3 gap-2">
                {[0, 2, 4].map((t) => {
                  const I = TYPE_ICON[t];
                  return (
                    <button key={t} onClick={() => setForm({ ...form, type: t })} className={`flex flex-col items-center gap-1 rounded-xl border p-3 text-xs font-semibold ${form.type === t ? "border-accent bg-accent/15" : "border-line/10"}`}>
                      <I className="h-5 w-5" /> {TYPE_NAME[t]}
                    </button>
                  );
                })}
              </div>
            )}
            <div>
              <label className="label">الاسم</label>
              <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={100} autoFocus />
            </div>
            {form.type !== 4 && (
              <div>
                <label className="label">التصنيف</label>
                <select className="input" value={form.parent_id} onChange={(e) => setForm({ ...form, parent_id: e.target.value })}>
                  <option value="">بدون تصنيف</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
            )}
            {form.type === 0 && (
              <>
                <div>
                  <label className="label">الوصف</label>
                  <textarea className="input min-h-[70px]" value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} maxLength={1024} />
                </div>
                {form.id && (
                  <div>
                    <label className="label">الوضع البطيء</label>
                    <select className="input" value={form.rate} onChange={(e) => setForm({ ...form, rate: Number(e.target.value) })}>
                      {SLOWMODES.map((s) => <option key={s} value={s}>{s === 0 ? "متوقف" : s < 60 ? `${s} ثانية` : `${s / 60} دقيقة`}</option>)}
                    </select>
                  </div>
                )}
              </>
            )}
            {!form.id && form.type !== 4 && (
              <label className="flex items-center gap-2 text-sm"><Toggle checked={form.private} onChange={(v) => setForm({ ...form, private: v })} /> روم خاص (مخفي عن الجميع)</label>
            )}
            <button className="btn-primary w-full" disabled={busy || !form.name.trim()} onClick={save}>حفظ</button>
          </div>
        )}
      </Modal>

      {perm && <PermEditor guildId={guildId} channel={perm} roles={roles} onClose={() => setPerm(null)} onSaved={load} />}
    </div>
  );
}

function PermEditor({ guildId, channel, roles, onClose, onSaved }: { guildId: string; channel: Channel; roles: Role[]; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [roleId, setRoleId] = useState(guildId);
  const ow = channel.permission_overwrites?.find((o) => o.id === roleId);
  const [allow, setAllow] = useState(0n);
  const [deny, setDeny] = useState(0n);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setAllow(BigInt(ow?.allow ?? "0"));
    setDeny(BigInt(ow?.deny ?? "0"));
  }, [ow?.allow, ow?.deny, roleId]);

  const set = (bit: bigint, v: "allow" | "deny" | "none") => {
    setAllow((a) => (v === "allow" ? a | bit : a & ~bit));
    setDeny((d) => (v === "deny" ? d | bit : d & ~bit));
  };
  const save = async () => {
    setBusy(true);
    try {
      await api(`/api/guilds/${guildId}/channels/${channel.id}/permissions`, { method: "PUT", body: { roleId, allow: allow.toString(), deny: deny.toString() } });
      toast("تم حفظ صلاحيات الروم");
      onSaved();
      onClose();
    } catch (e) { toast((e as Error).message, "error"); } finally { setBusy(false); }
  };

  return (
    <Modal open onClose={onClose} title={`صلاحيات: ${channel.name}`}>
      <label className="label">الرتبة</label>
      <select className="input mb-4" value={roleId} onChange={(e) => setRoleId(e.target.value)}>
        {roles.map((r) => (
          <option key={r.id} value={r.id}>{r.id === guildId ? "@everyone (الجميع)" : r.name}{channel.permission_overwrites?.some((o) => o.id === r.id) ? " •" : ""}</option>
        ))}
      </select>
      <div className="space-y-2">
        {OW_PERMS.map((p) => {
          const state = (allow & p.bit) ? "allow" : (deny & p.bit) ? "deny" : "none";
          return (
            <div key={p.label} className="flex items-center justify-between rounded-xl bg-line/5 p-2 text-sm">
              <span>{p.label}</span>
              <div className="flex overflow-hidden rounded-lg border border-line/10 text-xs font-bold">
                <button className={`px-3 py-1 ${state === "deny" ? "bg-danger text-white" : "text-muted"}`} onClick={() => set(p.bit, "deny")}>✕</button>
                <button className={`px-3 py-1 ${state === "none" ? "bg-line/20" : "text-muted"}`} onClick={() => set(p.bit, "none")}>/</button>
                <button className={`px-3 py-1 ${state === "allow" ? "bg-ok text-white" : "text-muted"}`} onClick={() => set(p.bit, "allow")}>✓</button>
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-[11px] text-muted">✓ سماح • / حسب الرتبة • ✕ منع</p>
      <button className="btn-primary mt-4 w-full" disabled={busy} onClick={save}>حفظ الصلاحيات</button>
    </Modal>
  );
}
