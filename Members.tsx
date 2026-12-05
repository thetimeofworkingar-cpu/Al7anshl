"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Users, Search, Copy, Clock, Ban, UserX, Pencil, MessageSquareOff, StickyNote, Trash2, Plus, X, ShieldOff, History, Gavel, Bot, Loader2,
} from "lucide-react";
import { api, avatar, fmtDate, hexColor, timeAgo } from "../api";
import { Badge, Card, Empty, ErrorBox, Modal, nf, PageHeader, Spinner } from "../ui";
import { useToast } from "../Toast";
import { useConfirm } from "../ConfirmDialog";
import { EventRow, type Ev } from "../EventRow";

type Member = {
  id: string; username: string; displayName: string; nick: string | null; avatar: string | null; bot: boolean; roles: string[];
  joinedAt: string; createdAt: string; timeoutUntil: string | null; pending: boolean; messageCount: number; lastMessageAt: string | null; punishments: number;
};
type Role = { id: string; name: string; color: number; position: number; managed: boolean };
type Detail = {
  member: { id: string; username: string; globalName: string | null; nick: string | null; avatar: string | null; bot: boolean; roles: string[]; joinedAt: string; createdAt: string; timeoutUntil: string | null; messageCount: number; lastMessageAt: string | null };
  notes: { id: number; authorName: string; content: string; createdAt: string; authorId: string }[];
  punishments: { id: number; type: string; reason: string | null; durationSec: number | null; moderatorName: string; createdAt: string }[];
  events: Ev[];
};
type BanRow = { user: { id: string; username: string; global_name: string | null; avatar: string | null }; reason: string | null };

const FILTERS = [
  { key: "all", label: "الكل" },
  { key: "humans", label: "أعضاء" },
  { key: "bots", label: "بوتات" },
  { key: "inactive", label: "غير نشطين (30 يوم)" },
  { key: "new", label: "حسابات جديدة" },
  { key: "timeout", label: "مُسكتون" },
  { key: "punished", label: "لديهم عقوبات" },
] as const;
const PUN: Record<string, { label: string; tone: "danger" | "warn" | "ok" | "info" }> = {
  ban: { label: "حظر", tone: "danger" }, kick: { label: "طرد", tone: "danger" }, timeout: { label: "إسكات", tone: "warn" },
  untimeout: { label: "فك إسكات", tone: "ok" }, unban: { label: "فك حظر", tone: "ok" }, strip: { label: "سحب رتب", tone: "danger" },
};
const TIMEOUTS = [
  { m: 5, l: "5 دقائق" }, { m: 30, l: "30 دقيقة" }, { m: 60, l: "ساعة" }, { m: 360, l: "6 ساعات" }, { m: 1440, l: "يوم" }, { m: 10080, l: "أسبوع" }, { m: 40320, l: "28 يوم" },
];
const DAY = 86400000;
const copy = (t: string, toast: (m: string) => void) => navigator.clipboard.writeText(t).then(() => toast("تم النسخ"));

export default function Members({ guildId, canModerate }: { guildId: string; canModerate: boolean }) {
  const [tab, setTab] = useState<"members" | "bans">("members");
  const [members, setMembers] = useState<Member[] | null>(null);
  const [roles, setRoles] = useState<Role[]>([]);
  const [nextAfter, setNextAfter] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["key"]>("all");
  const [err, setErr] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  const load = useCallback(async (query = "") => {
    setErr("");
    setMembers(null);
    try {
      const d = await api<{ members: Member[]; nextAfter: string | null }>(`/api/guilds/${guildId}/members${query ? `?q=${encodeURIComponent(query)}` : ""}`);
      setMembers(d.members);
      setNextAfter(d.nextAfter);
    } catch (e) {
      setErr((e as Error).message);
    }
  }, [guildId]);

  useEffect(() => {
    load();
    api<{ roles: Role[] }>(`/api/guilds/${guildId}/roles`).then((d) => setRoles(d.roles)).catch(() => {});
  }, [guildId, load]);

  const more = async () => {
    if (!nextAfter) return;
    setLoadingMore(true);
    try {
      const d = await api<{ members: Member[]; nextAfter: string | null }>(`/api/guilds/${guildId}/members?after=${nextAfter}`);
      setMembers((m) => [...(m ?? []), ...d.members]);
      setNextAfter(d.nextAfter);
    } finally {
      setLoadingMore(false);
    }
  };

  const roleMap = useMemo(() => new Map(roles.map((r) => [r.id, r])), [roles]);
  const shown = useMemo(() => {
    const now = Date.now();
    return (members ?? []).filter((m) => {
      switch (filter) {
        case "humans": return !m.bot;
        case "bots": return m.bot;
        case "inactive": return !m.bot && (!m.lastMessageAt || now - new Date(m.lastMessageAt).getTime() > 30 * DAY);
        case "new": return now - new Date(m.createdAt).getTime() < 7 * DAY;
        case "timeout": return !!m.timeoutUntil;
        case "punished": return m.punishments > 0;
        default: return true;
      }
    });
  }, [members, filter]);

  return (
    <div>
      <PageHeader
        title="إدارة الأعضاء"
        desc="كل أعضاء السيرفر بمعلوماتهم الكاملة وتاريخ عقوباتهم"
        icon={Users}
        actions={
          canModerate && (
            <div className="flex rounded-xl border border-line/10 p-1">
              <button className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${tab === "members" ? "bg-accent text-white" : "text-muted"}`} onClick={() => setTab("members")}>الأعضاء</button>
              <button className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${tab === "bans" ? "bg-accent text-white" : "text-muted"}`} onClick={() => setTab("bans")}>المحظورون</button>
            </div>
          )
        }
      />

      {tab === "bans" ? (
        <Bans guildId={guildId} />
      ) : (
        <>
          <div className="glass mb-4 flex flex-wrap items-center gap-3 p-3">
            <form className="relative min-w-[220px] flex-1" onSubmit={(e) => { e.preventDefault(); load(q.trim()); }}>
              <Search className="absolute right-3 top-2.5 h-4 w-4 text-muted" />
              <input className="input pr-9" placeholder="ابحث بالاسم أو الـ ID ثم Enter" value={q} onChange={(e) => setQ(e.target.value)} />
            </form>
            <div className="flex flex-wrap gap-1">
              {FILTERS.map((f) => (
                <button key={f.key} onClick={() => setFilter(f.key)} className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${filter === f.key ? "bg-accent/20 text-accent" : "text-muted hover:bg-line/5"}`}>{f.label}</button>
              ))}
            </div>
          </div>

          {err ? <ErrorBox msg={err} retry={() => load(q)} /> : !members ? <Spinner /> : (
            <div className="glass overflow-hidden">
              <div className="flex items-center justify-between border-b border-line/10 px-4 py-2 text-xs text-muted">
                <span>يعرض {nf(shown.length)} من {nf(members.length)} عضو محمّل</span>
                {q && <button className="text-accent" onClick={() => { setQ(""); load(); }}>مسح البحث</button>}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-xs text-muted">
                    <tr className="border-b border-line/10">
                      <th className="p-3 text-right">العضو</th>
                      <th className="p-3 text-right">ID</th>
                      <th className="p-3 text-right">الرتب</th>
                      <th className="p-3 text-right">الانضمام</th>
                      <th className="p-3 text-right">عمر الحساب</th>
                      <th className="p-3 text-right">الرسائل</th>
                      <th className="p-3 text-right">الحالة</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((m) => {
                      const age = Math.floor((Date.now() - new Date(m.createdAt).getTime()) / DAY);
                      const top = m.roles.map((r) => roleMap.get(r)).filter(Boolean).sort((a, b) => b!.position - a!.position).slice(0, 2) as Role[];
                      return (
                        <tr key={m.id} onClick={() => setOpen(m.id)} className="cursor-pointer border-b border-line/5 transition hover:bg-accent/5">
                          <td className="p-3">
                            <div className="flex items-center gap-3">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={avatar(m.id, m.avatar)} alt="" className="h-9 w-9 rounded-full" />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1 font-semibold">{m.displayName}{m.bot && <Bot className="h-3.5 w-3.5 text-accent2" />}</div>
                                <div className="text-xs text-muted" dir="ltr">@{m.username}</div>
                              </div>
                            </div>
                          </td>
                          <td className="p-3 font-mono text-xs text-muted" dir="ltr">{m.id}</td>
                          <td className="p-3">
                            <div className="flex flex-wrap gap-1">
                              {top.map((r) => (
                                <span key={r.id} className="chip border border-line/10" style={{ color: hexColor(r.color) }}>● {r.name}</span>
                              ))}
                              {m.roles.length > 2 && <span className="chip bg-line/10 text-muted">+{m.roles.length - 2}</span>}
                            </div>
                          </td>
                          <td className="p-3 text-xs">{fmtDate(m.joinedAt)}</td>
                          <td className="p-3 text-xs">{age < 7 ? <Badge tone="warn">{age} يوم</Badge> : `${nf(age)} يوم`}</td>
                          <td className="p-3 text-xs">{nf(m.messageCount)}{m.lastMessageAt && <div className="text-[10px] text-muted">{timeAgo(m.lastMessageAt)}</div>}</td>
                          <td className="p-3">
                            <div className="flex flex-wrap gap-1">
                              {m.timeoutUntil && <Badge tone="warn">مُسكت</Badge>}
                              {m.punishments > 0 && <Badge tone="danger">{m.punishments} عقوبة</Badge>}
                              {m.pending && <Badge tone="muted">لم يتحقق</Badge>}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {shown.length === 0 && <Empty icon={Users} text="لا يوجد أعضاء بهذا الفلتر" />}
              </div>
              {nextAfter && (
                <div className="border-t border-line/10 p-3 text-center">
                  <button className="btn-ghost" onClick={more} disabled={loadingMore}>{loadingMore && <Loader2 className="h-4 w-4 animate-spin" />} تحميل المزيد</button>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {open && (
        <MemberDrawer
          guildId={guildId}
          userId={open}
          roles={roles}
          canModerate={canModerate}
          onClose={() => setOpen(null)}
          onRemoved={() => { setMembers((m) => m?.filter((x) => x.id !== open) ?? null); setOpen(null); }}
        />
      )}
    </div>
  );
}

function MemberDrawer({ guildId, userId, roles, canModerate, onClose, onRemoved }: { guildId: string; userId: string; roles: Role[]; canModerate: boolean; onClose: () => void; onRemoved: () => void }) {
  const toast = useToast();
  const { confirm, dialog } = useConfirm();
  const [d, setD] = useState<Detail | null>(null);
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [nickOpen, setNickOpen] = useState(false);
  const [nick, setNick] = useState("");
  const [toOpen, setToOpen] = useState(false);
  const [toMin, setToMin] = useState(60);
  const [toReason, setToReason] = useState("");
  const [roleAdd, setRoleAdd] = useState("");
  const base = `/api/guilds/${guildId}/members/${userId}`;

  const load = useCallback(() => api<Detail>(base).then(setD).catch((e) => setErr(e.message)), [base]);
  useEffect(() => { load(); }, [load]);

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try {
      await fn();
      toast(ok);
      await load();
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  };

  const kick = async () => {
    const r = await confirm({ title: "طرد العضو", message: `سيتم طرد ${d?.member.globalName || d?.member.username} من السيرفر.`, danger: true, withReason: true, confirmText: "طرد" });
    if (!r.ok) return;
    setBusy(true);
    try {
      await api(base, { method: "DELETE", body: { reason: r.reason } });
      toast("تم طرد العضو");
      onRemoved();
    } catch (e) { toast((e as Error).message, "error"); } finally { setBusy(false); }
  };
  const ban = async () => {
    const r = await confirm({ title: "حظر العضو", message: "سيتم حظره ومنعه من العودة، وحذف رسائله لآخر يوم.", danger: true, withReason: true, confirmText: "حظر" });
    if (!r.ok) return;
    setBusy(true);
    try {
      await api(`${base}/ban`, { method: "PUT", body: { reason: r.reason, deleteMessageDays: 1 } });
      toast("تم حظر العضو");
      onRemoved();
    } catch (e) { toast((e as Error).message, "error"); } finally { setBusy(false); }
  };

  const m = d?.member;
  const roleMap = new Map(roles.map((r) => [r.id, r]));
  const assignable = roles.filter((r) => !r.managed && r.id !== guildId && !m?.roles.includes(r.id));
  const timedOut = m?.timeoutUntil && new Date(m.timeoutUntil) > new Date();

  return (
    <div className="fixed inset-0 z-[70] flex justify-start bg-black/50 backdrop-blur-sm" onClick={onClose}>
      {dialog}
      <div className="glass h-full w-full max-w-xl animate-fadeUp overflow-y-auto rounded-none p-6" onClick={(e) => e.stopPropagation()}>
        <button className="absolute left-4 top-4 rounded-lg p-1 text-muted hover:text-fg" onClick={onClose}><X className="h-5 w-5" /></button>
        {err ? <ErrorBox msg={err} /> : !m ? <Spinner /> : (
          <div className="space-y-5">
            <div className="flex items-center gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={avatar(m.id, m.avatar, 128)} alt="" className="h-20 w-20 rounded-2xl ring-2 ring-accent/50 shadow-glow" />
              <div>
                <h2 className="text-xl font-black">{m.nick || m.globalName || m.username}</h2>
                <div className="text-sm text-muted" dir="ltr">@{m.username}</div>
                <button onClick={() => copy(m.id, toast)} className="mt-1 flex items-center gap-1 font-mono text-xs text-accent2" dir="ltr"><Copy className="h-3 w-3" /> {m.id}</button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-sm">
              {[
                ["تاريخ الانضمام", fmtDate(m.joinedAt, true)],
                ["إنشاء الحساب", fmtDate(m.createdAt)],
                ["عمر الحساب", `${nf(Math.floor((Date.now() - new Date(m.createdAt).getTime()) / DAY))} يوم`],
                ["مدة العضوية", `${nf(Math.floor((Date.now() - new Date(m.joinedAt).getTime()) / DAY))} يوم`],
                ["عدد الرسائل", nf(m.messageCount)],
                ["آخر رسالة", m.lastMessageAt ? timeAgo(m.lastMessageAt) : "لا يوجد"],
                ["النوع", m.bot ? "بوت" : "عضو"],
                ["الإسكات", timedOut ? `حتى ${fmtDate(m.timeoutUntil, true)}` : "لا"],
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-line/5 p-3">
                  <div className="text-[11px] text-muted">{k}</div>
                  <div className="font-semibold">{v}</div>
                </div>
              ))}
            </div>

            <Card title="الرتب" icon={Gavel}>
              <div className="flex flex-wrap gap-2">
                {m.roles.map((id) => roleMap.get(id)).filter(Boolean).sort((a, b) => b!.position - a!.position).map((r) => (
                  <span key={r!.id} className="chip border border-line/10 py-1" style={{ color: hexColor(r!.color) }}>
                    ● {r!.name}
                    {canModerate && !r!.managed && (
                      <button disabled={busy} className="mr-1 text-muted hover:text-danger" title="سحب الرتبة"
                        onClick={() => run(() => api(`${base}/roles/${r!.id}`, { method: "DELETE" }), `تم سحب رتبة ${r!.name}`)}>
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </span>
                ))}
                {m.roles.length === 0 && <span className="text-sm text-muted">بدون رتب</span>}
              </div>
              {canModerate && (
                <div className="mt-3 flex gap-2">
                  <select className="input" value={roleAdd} onChange={(e) => setRoleAdd(e.target.value)}>
                    <option value="">اختر رتبة لإعطائها...</option>
                    {assignable.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                  </select>
                  <button className="btn-primary" disabled={!roleAdd || busy}
                    onClick={() => run(() => api(`${base}/roles/${roleAdd}`, { method: "PUT" }), "تم إعطاء الرتبة").then(() => setRoleAdd(""))}>
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              )}
            </Card>

            {canModerate && !m.bot && (
              <Card title="إجراءات إدارية" icon={ShieldOff}>
                <div className="grid grid-cols-2 gap-2">
                  <button className="btn-ghost" disabled={busy} onClick={() => { setNick(m.nick ?? ""); setNickOpen(true); }}><Pencil className="h-4 w-4" /> تغيير الاسم</button>
                  {timedOut ? (
                    <button className="btn-ghost text-ok" disabled={busy} onClick={() => run(() => api(base, { method: "PATCH", body: { timeoutMinutes: null } }), "تمت إزالة الإسكات")}><Clock className="h-4 w-4" /> إزالة الإسكات</button>
                  ) : (
                    <button className="btn-ghost text-warn" disabled={busy} onClick={() => setToOpen(true)}><MessageSquareOff className="h-4 w-4" /> إسكات (Timeout)</button>
                  )}
                  <button className="btn-ghost text-danger" disabled={busy} onClick={kick}><UserX className="h-4 w-4" /> طرد</button>
                  <button className="btn-danger" disabled={busy} onClick={ban}><Ban className="h-4 w-4" /> حظر</button>
                </div>
              </Card>
            )}

            <Card title={`الملاحظات الإدارية (${d!.notes.length})`} icon={StickyNote}>
              <form className="mb-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (note.trim()) run(() => api(`${base}/notes`, { method: "POST", body: { content: note } }), "تمت إضافة الملاحظة").then(() => setNote("")); }}>
                <input className="input" placeholder="اكتب ملاحظة لا يراها إلا الإدارة..." value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} />
                <button className="btn-primary" disabled={busy || !note.trim()}>إضافة</button>
              </form>
              <div className="space-y-2">
                {d!.notes.map((n) => (
                  <div key={n.id} className="rounded-xl bg-line/5 p-3 text-sm">
                    <div className="mb-1 flex items-center justify-between text-[11px] text-muted">
                      <span>{n.authorName} • {timeAgo(n.createdAt)}</span>
                      <button className="hover:text-danger" onClick={() => run(() => api(`${base}/notes`, { method: "DELETE", body: { id: n.id } }), "تم حذف الملاحظة")}><Trash2 className="h-3.5 w-3.5" /></button>
                    </div>
                    {n.content}
                  </div>
                ))}
              </div>
            </Card>

            <Card title={`تاريخ العقوبات (${d!.punishments.length})`} icon={Gavel}>
              {d!.punishments.length === 0 ? <Empty icon={Gavel} text="سجله نظيف ✨" /> : (
                <div className="space-y-2">
                  {d!.punishments.map((p) => (
                    <div key={p.id} className="flex items-start justify-between gap-2 rounded-xl bg-line/5 p-3 text-sm">
                      <div>
                        <Badge tone={PUN[p.type]?.tone ?? "info"}>{PUN[p.type]?.label ?? p.type}</Badge>
                        {p.durationSec && <span className="mr-2 text-xs text-muted">{Math.round(p.durationSec / 60)} دقيقة</span>}
                        <div className="mt-1 text-xs text-muted">{p.reason || "بدون سبب"} — بواسطة {p.moderatorName}</div>
                      </div>
                      <span className="shrink-0 text-[11px] text-muted">{fmtDate(p.createdAt, true)}</span>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card title="آخر نشاطاته في السجل" icon={History}>
              {d!.events.length === 0 ? <Empty icon={History} text="لا توجد أحداث" /> : d!.events.map((e) => <EventRow key={e.id} e={e} compact />)}
            </Card>
          </div>
        )}
      </div>

      <Modal open={nickOpen} onClose={() => setNickOpen(false)} title="تغيير الاسم">
        <input className="input mb-3" value={nick} onChange={(e) => setNick(e.target.value)} maxLength={32} placeholder="اتركه فارغاً لإزالة اللقب" />
        <button className="btn-primary w-full" disabled={busy} onClick={() => run(() => api(base, { method: "PATCH", body: { nick } }), "تم تغيير الاسم").then(() => setNickOpen(false))}>حفظ</button>
      </Modal>
      <Modal open={toOpen} onClose={() => setToOpen(false)} title="إسكات العضو (Timeout)">
        <div className="mb-3 grid grid-cols-4 gap-2">
          {TIMEOUTS.map((t) => (
            <button key={t.m} onClick={() => setToMin(t.m)} className={`rounded-xl border p-2 text-xs font-semibold ${toMin === t.m ? "border-accent bg-accent/15" : "border-line/10"}`}>{t.l}</button>
          ))}
        </div>
        <input className="input mb-3" placeholder="السبب (اختياري)" value={toReason} onChange={(e) => setToReason(e.target.value)} />
        <button className="btn-primary w-full" disabled={busy} onClick={() => run(() => api(base, { method: "PATCH", body: { timeoutMinutes: toMin, reason: toReason } }), "تم إسكات العضو").then(() => { setToOpen(false); setToReason(""); })}>إسكات</button>
      </Modal>
    </div>
  );
}

function Bans({ guildId }: { guildId: string }) {
  const toast = useToast();
  const { confirm, dialog } = useConfirm();
  const [bans, setBans] = useState<BanRow[] | null>(null);
  const [err, setErr] = useState("");
  const [banId, setBanId] = useState("");
  const [q, setQ] = useState("");

  const load = useCallback(() => {
    setErr("");
    // أي ID يصلح للمسار — نستخدم 0 لجلب القائمة
    api<{ bans: BanRow[] }>(`/api/guilds/${guildId}/members/0/ban`).then((d) => setBans(d.bans)).catch((e) => setErr(e.message));
  }, [guildId]);
  useEffect(() => { load(); }, [load]);

  const unban = async (b: BanRow) => {
    const r = await confirm({ title: "فك الحظر", message: `فك حظر ${b.user.global_name || b.user.username}؟`, withReason: true, confirmText: "فك الحظر" });
    if (!r.ok) return;
    try {
      await api(`/api/guilds/${guildId}/members/${b.user.id}/ban`, { method: "DELETE", body: { reason: r.reason } });
      toast("تم فك الحظر");
      setBans((x) => x?.filter((y) => y.user.id !== b.user.id) ?? null);
    } catch (e) { toast((e as Error).message, "error"); }
  };

  const banById = async () => {
    if (!/^\d{15,21}$/.test(banId)) return toast("أدخل ID صحيح", "error");
    const r = await confirm({ title: "حظر بالـ ID", message: "يمكن حظر أي مستخدم حتى لو لم يكن داخل السيرفر.", danger: true, withReason: true, confirmText: "حظر" });
    if (!r.ok) return;
    try {
      await api(`/api/guilds/${guildId}/members/${banId}/ban`, { method: "PUT", body: { reason: r.reason } });
      toast("تم الحظر");
      setBanId("");
      load();
    } catch (e) { toast((e as Error).message, "error"); }
  };

  const shown = (bans ?? []).filter((b) => !q || b.user.id.includes(q) || (b.user.global_name || b.user.username).toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="space-y-4">
      {dialog}
      <div className="glass flex flex-wrap gap-2 p-3">
        <input className="input max-w-xs" placeholder="بحث في المحظورين" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="flex flex-1 gap-2">
          <input className="input font-mono" dir="ltr" placeholder="User ID" value={banId} onChange={(e) => setBanId(e.target.value.trim())} />
          <button className="btn-danger shrink-0" onClick={banById}><Ban className="h-4 w-4" /> حظر بالـ ID</button>
        </div>
      </div>
      {err ? <ErrorBox msg={err} retry={load} /> : !bans ? <Spinner /> : (
        <div className="glass divide-y divide-line/5">
          {shown.length === 0 && <Empty icon={Ban} text="لا يوجد محظورون" />}
          {shown.map((b) => (
            <div key={b.user.id} className="flex items-center gap-3 p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={avatar(b.user.id, b.user.avatar)} alt="" className="h-9 w-9 rounded-full" />
              <div className="min-w-0 flex-1">
                <div className="font-semibold">{b.user.global_name || b.user.username}</div>
                <div className="truncate text-xs text-muted"><span className="font-mono" dir="ltr">{b.user.id}</span> • {b.reason || "بدون سبب"}</div>
              </div>
              <button className="btn-ghost text-ok" onClick={() => unban(b)}>فك الحظر</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
