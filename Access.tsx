"use client";
import { useCallback, useEffect, useState } from "react";
import { KeyRound, Check, Ban, Trash2, Crown, Clock, Monitor, UserCheck, Copy } from "lucide-react";
import { api, avatar, fmtDate, timeAgo } from "../api";
import { Badge, Card, Empty, ErrorBox, PageHeader, Spinner, Toggle } from "../ui";
import { useToast } from "../Toast";
import { useConfirm } from "../ConfirmDialog";
import { EventRow, type Ev } from "../EventRow";
import { PANEL_PERMS, PERM_PRESETS, type PanelPerm } from "@/core/access";

type U = { discordId: string; username: string; avatar: string | null; status: "pending" | "approved" | "blocked"; perms: PanelPerm[]; note: string | null; requestedAt: string; approvedAt: string | null; approvedBy: string | null; lastLoginAt: string | null };
type S = { id: string; userId: string; username: string; ip: string | null; userAgent: string | null; createdAt: string; lastSeenAt: string; unlocked: boolean };
type Res = { owner: string; users: U[]; sessions: S[]; logins: Ev[] };

const STATUS = { pending: { label: "بانتظار الموافقة", tone: "warn" as const }, approved: { label: "معتمد", tone: "ok" as const }, blocked: { label: "محظور", tone: "danger" as const } };

export default function Access() {
  const toast = useToast();
  const { confirm, dialog } = useConfirm();
  const [data, setData] = useState<Res | null>(null);
  const [err, setErr] = useState("");
  const [edit, setEdit] = useState<Record<string, PanelPerm[]>>({});

  const load = useCallback(() => {
    api<Res>("/api/admin/users").then((d) => { setData(d); setEdit({}); }).catch((e) => setErr(e.message));
  }, []);
  useEffect(() => { load(); }, [load]);

  const patch = async (u: U, body: Record<string, unknown>, msg: string) => {
    try {
      await api(`/api/admin/users/${u.discordId}`, { method: "PATCH", body });
      toast(msg);
      load();
    } catch (e) { toast((e as Error).message, "error"); }
  };

  const remove = async (u: U) => {
    const r = await confirm({ title: "حذف المستخدم", message: `حذف ${u.username} من قائمة اللوحة؟ إذا دخل مرة أخرى سيظهر كطلب جديد.`, danger: true, confirmText: "حذف" });
    if (!r.ok) return;
    try { await api(`/api/admin/users/${u.discordId}`, { method: "DELETE" }); toast("تم الحذف"); load(); } catch (e) { toast((e as Error).message, "error"); }
  };

  if (err) return <ErrorBox msg={err} retry={load} />;
  if (!data) return <Spinner />;

  const others = data.users.filter((u) => u.discordId !== data.owner);
  const pending = others.filter((u) => u.status === "pending");
  const rest = others.filter((u) => u.status !== "pending");

  const userCard = (u: U) => {
    const perms = edit[u.discordId] ?? u.perms;
    const changed = edit[u.discordId] !== undefined;
    return (
      <div key={u.discordId} className={`glass animate-fadeUp p-4 ${u.status === "pending" ? "border-warn/40" : ""}`}>
        <div className="flex flex-wrap items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={avatar(u.discordId, u.avatar)} alt="" className="h-11 w-11 rounded-full" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 font-bold">{u.username} <Badge tone={STATUS[u.status].tone}>{STATUS[u.status].label}</Badge></div>
            <button className="flex items-center gap-1 font-mono text-[11px] text-muted" dir="ltr" onClick={() => navigator.clipboard.writeText(u.discordId).then(() => toast("تم النسخ"))}><Copy className="h-3 w-3" />{u.discordId}</button>
            <div className="text-[11px] text-muted">
              طلب {timeAgo(u.requestedAt)}{u.lastLoginAt && ` • آخر دخول ${timeAgo(u.lastLoginAt)}`}{u.approvedBy && ` • وافق عليه ${u.approvedBy}`}
            </div>
          </div>
          <div className="flex gap-1">
            {u.status !== "approved" && <button className="btn-primary" onClick={() => patch(u, { status: "approved", perms }, `تمت الموافقة على ${u.username}`)}><Check className="h-4 w-4" /> موافقة</button>}
            {u.status !== "blocked" && <button className="btn-ghost text-danger" onClick={() => patch(u, { status: "blocked" }, "تم حظر المستخدم من اللوحة")}><Ban className="h-4 w-4" /> {u.status === "pending" ? "رفض" : "حظر"}</button>}
            <button className="rounded-lg p-2 text-muted hover:bg-danger/15 hover:text-danger" onClick={() => remove(u)} title="حذف"><Trash2 className="h-4 w-4" /></button>
          </div>
        </div>

        {u.status !== "blocked" && (
          <div className="mt-4 border-t border-line/10 pt-3">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="label mb-0">الصلاحيات:</span>
              {PERM_PRESETS.map((p) => (
                <button key={p.name} className="chip border border-line/10 text-muted hover:border-accent hover:text-accent" onClick={() => setEdit({ ...edit, [u.discordId]: [...p.perms] })}>{p.name}</button>
              ))}
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {PANEL_PERMS.map((p) => {
                const on = perms.includes(p.key);
                return (
                  <label key={p.key} className={`flex items-start justify-between gap-2 rounded-xl border p-2.5 transition ${on ? "border-accent/40 bg-accent/10" : "border-line/10"}`}>
                    <span>
                      <span className="block text-sm font-semibold">{p.label}</span>
                      <span className="text-[11px] text-muted">{p.desc}</span>
                    </span>
                    <Toggle checked={on} onChange={(v) => setEdit({ ...edit, [u.discordId]: v ? [...perms, p.key] : perms.filter((x) => x !== p.key) })} />
                  </label>
                );
              })}
            </div>
            {changed && u.status === "approved" && (
              <button className="btn-primary mt-3" onClick={() => patch(u, { perms }, "تم تحديث الصلاحيات")}>حفظ الصلاحيات</button>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {dialog}
      <PageHeader title="مستخدمو اللوحة" desc="لا أحد يدخل التطبيق إلا بموافقتك، وأنت تحدد ماذا يرى وماذا يفعل" icon={KeyRound} />

      <div className="glass flex items-center gap-3 border-warn/30 p-4">
        <Crown className="h-6 w-6 text-warn" />
        <div className="text-sm">
          <b>أنت مالك التطبيق</b> — تملك كل الصلاحيات دائماً.
          <div className="text-xs text-muted">شارك رابط اللوحة مع من تريد؛ عند دخوله لأول مرة يظهر طلبه هنا فوراً.</div>
        </div>
      </div>

      <Card title={`طلبات بانتظار موافقتك (${pending.length})`} icon={Clock}>
        {pending.length === 0 ? <Empty icon={UserCheck} text="لا توجد طلبات جديدة" /> : <div className="space-y-3">{pending.map(userCard)}</div>}
        {pending.length > 0 && <p className="mt-2 text-[11px] text-muted">اختر الصلاحيات أولاً ثم اضغط موافقة.</p>}
      </Card>

      <Card title={`المستخدمون (${rest.length})`} icon={UserCheck}>
        {rest.length === 0 ? <Empty icon={UserCheck} text="لم توافق على أحد بعد" /> : <div className="space-y-3">{rest.map(userCard)}</div>}
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="الجلسات النشطة" icon={Monitor}>
          {data.sessions.length === 0 ? <Empty icon={Monitor} text="لا توجد جلسات" /> : (
            <div className="space-y-2">
              {data.sessions.map((s) => (
                <div key={s.id} className="rounded-xl bg-line/5 p-3 text-xs">
                  <div className="flex items-center justify-between"><b className="text-sm">{s.username}</b>{s.unlocked ? <Badge tone="ok">داخل اللوحة</Badge> : <Badge tone="muted">لم يدخل كلمة المرور</Badge>}</div>
                  <div className="mt-1 text-muted">IP: <span dir="ltr">{s.ip ?? "—"}</span> • آخر نشاط {timeAgo(s.lastSeenAt)} • منذ {fmtDate(s.createdAt, true)}</div>
                  <div className="truncate text-muted" dir="ltr">{s.userAgent}</div>
                </div>
              ))}
            </div>
          )}
        </Card>
        <Card title="سجل الدخول للوحة" icon={Clock}>
          {data.logins.length === 0 ? <Empty icon={Clock} text="لا يوجد" /> : data.logins.map((e) => <EventRow key={e.id} e={e} compact />)}
        </Card>
      </div>
    </div>
  );
}
