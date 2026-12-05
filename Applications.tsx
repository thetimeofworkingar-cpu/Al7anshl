"use client";
import { useCallback, useEffect, useState } from "react";
import { Inbox, Search, Check, X, Clock, CheckCircle2, XCircle, Copy, History, Gavel, Loader2, MailWarning, Mail, Crown } from "lucide-react";
import { api, avatar, fmtDate, timeAgo } from "../api";
import { Badge, Card, Empty, ErrorBox, Modal, nf, PageHeader, Spinner } from "../ui";
import { useToast } from "../Toast";
import { useLiveEvents } from "../Live";
import type { Answer } from "@/core/site";

type App = {
  id: number; userId: string; username: string; avatar: string | null; answers: Answer[]; status: "pending" | "accepted" | "rejected";
  reviewerName: string | null; reviewNote: string | null; dmSent: boolean | null; roleGiven: boolean | null; createdAt: string; reviewedAt: string | null;
};
type Detail = { app: App; member: { joinedAt: string; roles: number; nick: string | null } | null; accountCreated: string; history: App[]; punishments: number };
type Tab = "pending" | "accepted" | "rejected" | "";

const TABS: { key: Tab; label: string; icon: typeof Clock }[] = [
  { key: "pending", label: "بانتظار المراجعة", icon: Clock },
  { key: "accepted", label: "مقبول", icon: CheckCircle2 },
  { key: "rejected", label: "مرفوض", icon: XCircle },
  { key: "", label: "الكل", icon: Inbox },
];
const ST = { pending: { l: "قيد المراجعة", t: "warn" as const }, accepted: { l: "مقبول", t: "ok" as const }, rejected: { l: "مرفوض", t: "danger" as const } };
const DAY = 86400000;

export default function Applications({ guildId }: { guildId: string }) {
  const [tab, setTab] = useState<Tab>("pending");
  const [q, setQ] = useState("");
  const [data, setData] = useState<{ apps: App[]; counts: Record<string, number> } | null>(null);
  const [err, setErr] = useState("");
  const [open, setOpen] = useState<number | null>(null);

  const load = useCallback(() => {
    setErr("");
    const u = new URLSearchParams();
    if (tab) u.set("status", tab);
    if (q.trim()) u.set("q", q.trim());
    api<{ apps: App[]; counts: Record<string, number> }>(`/api/guilds/${guildId}/applications?${u}`).then(setData).catch((e) => setErr(e.message));
  }, [guildId, tab, q]);
  useEffect(() => { load(); }, [tab]); // eslint-disable-line react-hooks/exhaustive-deps

  // طلب جديد يظهر فوراً
  useLiveEvents((e) => { if (e.type.startsWith("application_")) load(); });

  return (
    <div>
      <PageHeader title="التقديمات" desc="طلبات الانضمام للعصابة من الموقع العام — القرار يوصل للمتقدم على الخاص فوراً" icon={Inbox} />

      <div className="mb-4 grid grid-cols-2 gap-2 md:grid-cols-4">
        {TABS.map((t) => {
          const n = t.key ? data?.counts[t.key] ?? 0 : Object.values(data?.counts ?? {}).reduce((a, b) => a + b, 0);
          return (
            <button key={t.key || "all"} onClick={() => setTab(t.key)}
              className={`glass flex items-center gap-3 p-4 text-right transition hover:-translate-y-0.5 ${tab === t.key ? "border-accent/50 shadow-glow" : ""}`}>
              <div className={`rounded-xl p-2 ${t.key === "pending" ? "bg-warn/15 text-warn" : t.key === "accepted" ? "bg-ok/15 text-ok" : t.key === "rejected" ? "bg-danger/15 text-danger" : "bg-accent/15 text-accent"}`}>
                <t.icon className="h-5 w-5" />
              </div>
              <div>
                <div className="text-2xl font-black tabular-nums">{nf(n)}</div>
                <div className="text-xs text-muted">{t.label}</div>
              </div>
            </button>
          );
        })}
      </div>

      <form className="glass mb-4 flex gap-2 p-3" onSubmit={(e) => { e.preventDefault(); load(); }}>
        <div className="relative flex-1">
          <Search className="absolute right-3 top-2.5 h-4 w-4 text-muted" />
          <input className="input pr-9" placeholder="ابحث بالاسم أو الـ ID" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <button className="btn-primary">بحث</button>
      </form>

      {err ? <ErrorBox msg={err} retry={load} /> : !data ? <Spinner /> : data.apps.length === 0 ? (
        <div className="glass"><Empty icon={Inbox} text={tab === "pending" ? "ما في طلبات جديدة — كل شي مراجَع ✨" : "لا توجد طلبات"} /></div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {data.apps.map((a) => (
            <button key={a.id} onClick={() => setOpen(a.id)} className="glass group animate-fadeUp p-4 text-right transition hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-glow">
              <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={avatar(a.userId, a.avatar)} alt="" className="h-12 w-12 rounded-2xl ring-2 ring-accent/30" />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-bold">{a.username}</div>
                  <div className="text-[11px] text-muted">طلب #{a.id} • {timeAgo(a.createdAt)}</div>
                </div>
                <Badge tone={ST[a.status].t}>{ST[a.status].l}</Badge>
              </div>
              <div className="mt-3 line-clamp-2 text-xs text-muted">
                {a.answers.filter((x) => x.answer).slice(0, 2).map((x) => `${x.label}: ${x.answer}`).join(" • ")}
              </div>
              {a.status !== "pending" && a.reviewerName && <div className="mt-2 text-[11px] text-muted">راجعه {a.reviewerName}</div>}
            </button>
          ))}
        </div>
      )}

      {open !== null && <Review guildId={guildId} id={open} onClose={() => setOpen(null)} onDone={() => { setOpen(null); load(); }} />}
    </div>
  );
}

function Review({ guildId, id, onClose, onDone }: { guildId: string; id: number; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [d, setD] = useState<Detail | null>(null);
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<"" | "accept" | "reject">("");
  const [sure, setSure] = useState<"" | "accept" | "reject">("");

  useEffect(() => {
    api<Detail>(`/api/guilds/${guildId}/applications/${id}`).then(setD).catch((e) => setErr(e.message));
  }, [guildId, id]);

  const decide = async (action: "accept" | "reject") => {
    setBusy(action);
    try {
      const r = await api<{ dmSent: boolean; dmError: string | null; roleGiven: boolean | null; roleError: string | null }>(
        `/api/guilds/${guildId}/applications/${id}`, { method: "PATCH", body: { action, note } });
      toast(action === "accept" ? "👑 تم قبول الطلب" : "تم رفض الطلب");
      if (!r.dmSent) toast(`ما وصلت الرسالة الخاصة: ${r.dmError ?? ""}`, "error");
      if (r.roleGiven === false) toast(`ما انعطت الرتبة: ${r.roleError ?? ""}`, "error");
      onDone();
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy("");
      setSure("");
    }
  };

  const a = d?.app;
  const age = d ? Math.floor((Date.now() - new Date(d.accountCreated).getTime()) / DAY) : 0;

  return (
    <Modal open onClose={onClose} title={a ? `طلب #${a.id}` : "الطلب"} wide>
      {err ? <ErrorBox msg={err} /> : !d || !a ? <Spinner /> : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-gradient-to-l from-accent/15 to-accent2/10 p-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={avatar(a.userId, a.avatar, 128)} alt="" className="h-16 w-16 rounded-2xl ring-2 ring-accent/50" />
            <div className="flex-1">
              <div className="text-lg font-black">{a.username}</div>
              <button className="flex items-center gap-1 font-mono text-xs text-accent2" dir="ltr" onClick={() => navigator.clipboard.writeText(a.userId).then(() => toast("تم النسخ"))}><Copy className="h-3 w-3" />{a.userId}</button>
              <div className="text-xs text-muted">قدّم {fmtDate(a.createdAt, true)}</div>
            </div>
            <Badge tone={ST[a.status].t}>{ST[a.status].l}</Badge>
          </div>

          <div className="grid grid-cols-2 gap-2 text-sm md:grid-cols-4">
            {[
              ["عمر الحساب", <span key="a" className={age < 30 ? "text-warn" : ""}>{nf(age)} يوم</span>],
              ["عضو بالسيرفر", d.member ? `منذ ${nf(Math.floor((Date.now() - new Date(d.member.joinedAt).getTime()) / DAY))} يوم` : <span key="m" className="text-danger">ليس عضواً</span>],
              ["العقوبات", d.punishments ? <span key="p" className="text-danger">{d.punishments}</span> : "لا يوجد"],
              ["طلبات سابقة", nf(d.history.length)],
            ].map(([k, v]) => (
              <div key={String(k)} className="rounded-xl bg-line/5 p-3">
                <div className="text-[11px] text-muted">{k}</div>
                <div className="font-bold">{v}</div>
              </div>
            ))}
          </div>

          <Card title="الإجابات" icon={Inbox}>
            <div className="space-y-3">
              {a.answers.map((x) => (
                <div key={x.id}>
                  <div className="text-xs font-bold text-accent">{x.label}</div>
                  <div className="mt-1 whitespace-pre-wrap rounded-xl bg-line/5 p-3 text-sm">{x.answer || <span className="text-muted">— بدون إجابة —</span>}</div>
                </div>
              ))}
            </div>
          </Card>

          {d.history.length > 0 && (
            <Card title="طلباته السابقة" icon={History}>
              {d.history.map((h) => (
                <div key={h.id} className="flex items-center justify-between border-b border-line/5 py-2 text-sm last:border-0">
                  <span>#{h.id} • {fmtDate(h.createdAt)}</span>
                  <span className="flex items-center gap-2">{h.reviewNote && <span className="text-xs text-muted">{h.reviewNote}</span>}<Badge tone={ST[h.status].t}>{ST[h.status].l}</Badge></span>
                </div>
              ))}
            </Card>
          )}

          {a.status === "pending" ? (
            <div className="rounded-2xl border border-line/10 p-4">
              <label className="label flex items-center gap-1"><Gavel className="h-3.5 w-3.5" /> ملاحظة للمتقدم (اختياري — تظهر له بالرسالة الخاصة)</label>
              <textarea className="input mb-3 min-h-[70px]" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="مثلاً: سبب الرفض، أو ترحيب خاص" />
              {sure ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold">{sure === "accept" ? "متأكد من القبول؟ بيوصله الرد فوراً" : "متأكد من الرفض؟ بيوصله الرد فوراً"}</span>
                  <button className={sure === "accept" ? "btn bg-ok text-white" : "btn-danger"} disabled={!!busy} onClick={() => decide(sure)}>
                    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} نعم
                  </button>
                  <button className="btn-ghost" onClick={() => setSure("")}>تراجع</button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button className="btn bg-ok py-3 text-base text-white hover:brightness-110" onClick={() => setSure("accept")}><Crown className="h-5 w-5" /> قبول</button>
                  <button className="btn-danger py-3 text-base" onClick={() => setSure("reject")}><X className="h-5 w-5" /> رفض</button>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-2xl bg-line/5 p-4 text-sm">
              <div><b>{ST[a.status].l}</b> بواسطة {a.reviewerName} • {fmtDate(a.reviewedAt, true)}</div>
              {a.reviewNote && <div className="mt-1 text-muted">الملاحظة: {a.reviewNote}</div>}
              <div className="mt-2 flex flex-wrap gap-2">
                {a.dmSent ? <Badge tone="ok"><Mail className="h-3 w-3" /> وصلته الرسالة الخاصة</Badge> : <Badge tone="danger"><MailWarning className="h-3 w-3" /> ما وصلته الرسالة (الخاص مسكّر)</Badge>}
                {a.roleGiven === true && <Badge tone="ok">انعطى رتبة العصابة</Badge>}
                {a.roleGiven === false && <Badge tone="danger">فشل إعطاء الرتبة</Badge>}
              </div>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
