"use client";
import { useCallback, useEffect, useState } from "react";
import { Shield, Plus, Pencil, Trash2, ChevronUp, ChevronDown, Copy, Users, Lock, Search } from "lucide-react";
import { api, avatar, hexColor } from "../api";
import { Badge, Empty, ErrorBox, Modal, nf, PageHeader, Spinner, Toggle } from "../ui";
import { useToast } from "../Toast";
import { useConfirm } from "../ConfirmDialog";
import { PERMISSION_LABELS } from "@/lib/permissions";

type Role = { id: string; name: string; color: number; hoist: boolean; position: number; permissions: string; managed: boolean; mentionable: boolean; members: number };
type Form = { id?: string; name: string; color: string; hoist: boolean; mentionable: boolean; permissions: bigint };

const PRESET_COLORS = ["#a855f7", "#ef4444", "#3b82f6", "#22c55e", "#eab308", "#ec4899", "#14b8a6", "#f97316", "#ffffff", "#99aab5"];
const toForm = (r?: Role): Form =>
  r ? { id: r.id, name: r.name, color: hexColor(r.color), hoist: r.hoist, mentionable: r.mentionable, permissions: BigInt(r.permissions) }
    : { name: "", color: "#a855f7", hoist: false, mentionable: false, permissions: 0n };

export default function Roles({ guildId }: { guildId: string }) {
  const toast = useToast();
  const { confirm, dialog } = useConfirm();
  const [roles, setRoles] = useState<Role[] | null>(null);
  const [err, setErr] = useState("");
  const [form, setForm] = useState<Form | null>(null);
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState("");
  const [membersOf, setMembersOf] = useState<Role | null>(null);

  const load = useCallback(() => {
    setErr("");
    api<{ roles: Role[] }>(`/api/guilds/${guildId}/roles`).then((d) => setRoles(d.roles)).catch((e) => setErr(e.message));
  }, [guildId]);
  useEffect(() => { load(); }, [load]);

  const save = async () => {
    if (!form) return;
    setBusy(true);
    const body = { name: form.name, color: parseInt(form.color.slice(1), 16), hoist: form.hoist, mentionable: form.mentionable, permissions: form.permissions.toString() };
    try {
      if (form.id) await api(`/api/guilds/${guildId}/roles/${form.id}`, { method: "PATCH", body });
      else await api(`/api/guilds/${guildId}/roles`, { method: "POST", body });
      toast(form.id ? "تم حفظ الرتبة" : "تم إنشاء الرتبة");
      setForm(null);
      load();
    } catch (e) { toast((e as Error).message, "error"); } finally { setBusy(false); }
  };

  const remove = async (r: Role) => {
    const c = await confirm({ title: "حذف الرتبة", message: `حذف رتبة "${r.name}" نهائياً؟ سيفقدها ${r.members} عضو.`, danger: true, confirmText: "حذف" });
    if (!c.ok) return;
    try {
      await api(`/api/guilds/${guildId}/roles/${r.id}`, { method: "DELETE" });
      toast("تم حذف الرتبة");
      setRoles((x) => x?.filter((y) => y.id !== r.id) ?? null);
    } catch (e) { toast((e as Error).message, "error"); }
  };

  const move = async (r: Role, dir: 1 | -1) => {
    try {
      await api(`/api/guilds/${guildId}/roles/${r.id}`, { method: "PATCH", body: { position: r.position + dir } });
      load();
    } catch (e) { toast((e as Error).message, "error"); }
  };

  const duplicate = async (r: Role) => {
    try {
      await api(`/api/guilds/${guildId}/roles`, { method: "POST", body: { name: `${r.name} (نسخة)`.slice(0, 100), color: r.color, hoist: r.hoist, mentionable: r.mentionable, permissions: r.permissions } });
      toast("تم نسخ الرتبة بنفس الإعدادات");
      load();
    } catch (e) { toast((e as Error).message, "error"); }
  };

  const shown = (roles ?? []).filter((r) => !q || r.name.toLowerCase().includes(q.toLowerCase()));

  return (
    <div>
      {dialog}
      <PageHeader title="إدارة الرتب" desc="إنشاء وتعديل وترتيب الرتب وصلاحياتها" icon={Shield}
        actions={<button className="btn-primary" onClick={() => setForm(toForm())}><Plus className="h-4 w-4" /> رتبة جديدة</button>} />
      <div className="glass mb-4 p-3">
        <div className="relative max-w-sm">
          <Search className="absolute right-3 top-2.5 h-4 w-4 text-muted" />
          <input className="input pr-9" placeholder="ابحث عن رتبة" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>
      {err ? <ErrorBox msg={err} retry={load} /> : !roles ? <Spinner /> : (
        <div className="glass divide-y divide-line/5">
          {shown.map((r, i) => {
            const everyone = r.id === guildId;
            const admin = (BigInt(r.permissions) & 8n) === 8n;
            return (
              <div key={r.id} className="flex flex-wrap items-center gap-3 p-3 transition hover:bg-line/5">
                <span className="h-4 w-4 shrink-0 rounded-full ring-2 ring-line/10" style={{ background: hexColor(r.color) }} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 font-semibold" style={{ color: r.color ? hexColor(r.color) : undefined }}>
                    {r.name}
                    {r.managed && <Badge tone="muted"><Lock className="h-3 w-3" /> مُدارة</Badge>}
                    {admin && <Badge tone="danger">مسؤول</Badge>}
                    {r.hoist && <Badge tone="info">منفصلة</Badge>}
                  </div>
                  <div className="font-mono text-[11px] text-muted" dir="ltr">{r.id}</div>
                </div>
                <button className="chip bg-line/10 text-muted hover:text-fg" onClick={() => !everyone && setMembersOf(r)}><Users className="h-3 w-3" /> {nf(r.members)}</button>
                {!everyone && !r.managed && (
                  <div className="flex items-center gap-1">
                    <button className="rounded-lg p-1.5 text-muted hover:bg-line/10 disabled:opacity-30" disabled={i === 0} onClick={() => move(r, 1)} title="رفع"><ChevronUp className="h-4 w-4" /></button>
                    <button className="rounded-lg p-1.5 text-muted hover:bg-line/10" onClick={() => move(r, -1)} title="خفض"><ChevronDown className="h-4 w-4" /></button>
                  </div>
                )}
                <div className="flex gap-1">
                  {!r.managed && <button className="rounded-lg p-1.5 text-muted hover:bg-accent/15 hover:text-accent" title="تعديل" onClick={() => setForm(toForm(r))}><Pencil className="h-4 w-4" /></button>}
                  {!everyone && <button className="rounded-lg p-1.5 text-muted hover:bg-accent2/15 hover:text-accent2" title="نسخ الإعدادات" onClick={() => duplicate(r)}><Copy className="h-4 w-4" /></button>}
                  {!everyone && !r.managed && <button className="rounded-lg p-1.5 text-muted hover:bg-danger/15 hover:text-danger" title="حذف" onClick={() => remove(r)}><Trash2 className="h-4 w-4" /></button>}
                </div>
              </div>
            );
          })}
          {shown.length === 0 && <Empty icon={Shield} text="لا توجد رتب" />}
        </div>
      )}

      <Modal open={!!form} onClose={() => setForm(null)} title={form?.id ? "تعديل الرتبة" : "رتبة جديدة"} wide>
        {form && (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label">اسم الرتبة</label>
                <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={100} disabled={form.id === guildId} />
              </div>
              <div>
                <label className="label">اللون</label>
                <div className="flex items-center gap-2">
                  <input type="color" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} className="h-10 w-12 cursor-pointer rounded-lg bg-transparent" />
                  <div className="flex flex-wrap gap-1">
                    {PRESET_COLORS.map((c) => <button key={c} onClick={() => setForm({ ...form, color: c })} className={`h-6 w-6 rounded-full ring-2 ${form.color === c ? "ring-accent" : "ring-transparent"}`} style={{ background: c }} />)}
                  </div>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-6 text-sm">
              <label className="flex items-center gap-2"><Toggle checked={form.hoist} onChange={(v) => setForm({ ...form, hoist: v })} /> عرض منفصل في قائمة الأعضاء</label>
              <label className="flex items-center gap-2"><Toggle checked={form.mentionable} onChange={(v) => setForm({ ...form, mentionable: v })} /> يمكن منشنها</label>
            </div>
            <div>
              <div className="mb-2 flex items-center justify-between">
                <label className="label mb-0">الصلاحيات</label>
                <div className="flex gap-2 text-xs">
                  <button className="text-accent" onClick={() => setForm({ ...form, permissions: PERMISSION_LABELS.filter((p) => !p.danger).reduce((a, p) => a | p.bit, 0n) })}>صلاحيات عادية</button>
                  <button className="text-muted" onClick={() => setForm({ ...form, permissions: 0n })}>مسح الكل</button>
                </div>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {PERMISSION_LABELS.map((p) => {
                  const on = (form.permissions & p.bit) === p.bit;
                  return (
                    <label key={p.key} className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border p-2.5 text-sm transition ${on ? (p.danger ? "border-danger/40 bg-danger/10" : "border-accent/40 bg-accent/10") : "border-line/10 hover:bg-line/5"}`}>
                      <span className="flex items-center gap-1">{p.danger && <span className="text-danger">⚠</span>}{p.label}</span>
                      <Toggle checked={on} onChange={(v) => setForm({ ...form, permissions: v ? form.permissions | p.bit : form.permissions & ~p.bit })} />
                    </label>
                  );
                })}
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button className="btn-ghost" onClick={() => setForm(null)}>إلغاء</button>
              <button className="btn-primary" disabled={busy || !form.name.trim()} onClick={save}>حفظ</button>
            </div>
          </div>
        )}
      </Modal>

      {membersOf && <RoleMembers guildId={guildId} role={membersOf} onClose={() => setMembersOf(null)} />}
    </div>
  );
}

function RoleMembers({ guildId, role, onClose }: { guildId: string; role: Role; onClose: () => void }) {
  const [list, setList] = useState<{ id: string; displayName: string; avatar: string | null; username: string }[] | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    api<{ members: { id: string; displayName: string; avatar: string | null; username: string }[] }>(`/api/guilds/${guildId}/members?role=${role.id}`)
      .then((d) => setList(d.members)).catch((e) => setErr(e.message));
  }, [guildId, role.id]);
  return (
    <Modal open onClose={onClose} title={`أعضاء رتبة ${role.name}`}>
      {err ? <ErrorBox msg={err} /> : !list ? <Spinner /> : list.length === 0 ? <Empty icon={Users} text="لا يوجد أعضاء" /> : (
        <div className="max-h-[60vh] space-y-1 overflow-y-auto">
          {list.map((m) => (
            <div key={m.id} className="flex items-center gap-3 rounded-xl p-2 hover:bg-line/5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={avatar(m.id, m.avatar)} alt="" className="h-8 w-8 rounded-full" />
              <span className="flex-1 text-sm font-semibold">{m.displayName}</span>
              <span className="font-mono text-[10px] text-muted" dir="ltr">{m.id}</span>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}
