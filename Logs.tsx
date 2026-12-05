"use client";
import { useCallback, useEffect, useState } from "react";
import { ScrollText, Search, Download, ChevronRight, ChevronLeft, X } from "lucide-react";
import { api, fmtDate } from "../api";
import { Badge, Empty, ErrorBox, Modal, nf, PageHeader, Spinner } from "../ui";
import { EventRow, type Ev } from "../EventRow";
import { useLiveEvents } from "../Live";
import { EVENT_LABELS, SOURCE_LABELS, eventLabel } from "@/lib/events";

type Res = { events: Ev[]; total: number; page: number; pages: number };
type F = { type: string; source: string; q: string; from: string; to: string };
const EMPTY: F = { type: "", source: "", q: "", from: "", to: "" };

const GROUPS: { label: string; types: string[] }[] = [
  { label: "الأعضاء", types: ["member_join", "member_leave", "member_nick", "member_role_add", "member_role_remove", "member_note"] },
  { label: "العقوبات", types: ["member_ban", "member_unban", "member_kick", "member_timeout", "member_untimeout"] },
  { label: "الرسائل", types: ["message_delete", "message_update"] },
  { label: "الرتب والرومات", types: ["role_create", "role_update", "role_delete", "channel_create", "channel_update", "channel_delete"] },
  { label: "الصوتي", types: ["voice_join", "voice_leave", "voice_move"] },
  { label: "الحماية", types: ["protection_trigger", "nuke_detected", "raid_detected", "bot_add", "webhook_create", "emergency_on", "emergency_off"] },
  { label: "الإعدادات", types: ["protection_update", "settings_update"] },
];

export default function Logs({ guildId }: { guildId: string }) {
  const [f, setF] = useState<F>(EMPTY);
  const [applied, setApplied] = useState<F>(EMPTY);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Res | null>(null);
  const [err, setErr] = useState("");
  const [open, setOpen] = useState<Ev | null>(null);

  const qs = useCallback((x: F, p: number) => {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries(x)) if (v) u.set(k, v);
    u.set("page", String(p));
    return u.toString();
  }, []);

  const load = useCallback(() => {
    setErr("");
    setData(null);
    api<Res>(`/api/guilds/${guildId}/logs?${qs(applied, page)}`).then(setData).catch((e) => setErr(e.message));
  }, [guildId, applied, page, qs]);
  useEffect(() => { load(); }, [load]);

  const noFilter = !Object.values(applied).some(Boolean);
  useLiveEvents((e) => {
    if (page !== 1 || !noFilter) return;
    setData((d) => (d ? { ...d, total: d.total + 1, events: [e, ...d.events].slice(0, 50) } : d));
  });

  const exportCsv = async () => {
    // تصدير كل النتائج المطابقة (حتى 20 صفحة)
    const rows: Ev[] = [];
    for (let p = 1; p <= Math.min(data?.pages ?? 1, 20); p++) {
      const r = await api<Res>(`/api/guilds/${guildId}/logs?${qs(applied, p)}`);
      rows.push(...r.events);
    }
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const csv = ["التاريخ,الحدث,المصدر,المنفذ,ID المنفذ,الهدف,ID الهدف,الروم,التفاصيل"]
      .concat(rows.map((e) => [fmtDate(e.createdAt, true), eventLabel(e.type), SOURCE_LABELS[e.source] ?? e.source, e.actorName, e.actorId, e.targetName, e.targetId, e.channelId, JSON.stringify(e.details ?? {})].map(esc).join(",")))
      .join("\n");
    const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `nexus-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  return (
    <div>
      <PageHeader title="السجلات والتقارير" desc="كل ما حصل في السيرفر وفي اللوحة، مع البحث والفلترة" icon={ScrollText}
        actions={<button className="btn-ghost" onClick={exportCsv} disabled={!data?.total}><Download className="h-4 w-4" /> تصدير تقرير Excel</button>} />

      <form className="glass mb-4 grid gap-3 p-4 md:grid-cols-6" onSubmit={(e) => { e.preventDefault(); setPage(1); setApplied(f); }}>
        <div className="relative md:col-span-2">
          <Search className="absolute right-3 top-2.5 h-4 w-4 text-muted" />
          <input className="input pr-9" placeholder="اسم أو ID عضو / روم" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
        </div>
        <select className="input" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>
          <option value="">كل الأحداث</option>
          {GROUPS.map((g) => (
            <optgroup key={g.label} label={g.label}>
              {g.types.map((t) => <option key={t} value={t}>{EVENT_LABELS[t]?.label ?? t}</option>)}
            </optgroup>
          ))}
        </select>
        <select className="input" value={f.source} onChange={(e) => setF({ ...f, source: e.target.value })}>
          <option value="">كل المصادر</option>
          {Object.entries(SOURCE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <input type="date" className="input" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} title="من تاريخ" />
        <input type="date" className="input" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} title="إلى تاريخ" />
        <div className="flex gap-2 md:col-span-6">
          <button className="btn-primary"><Search className="h-4 w-4" /> بحث</button>
          {!noFilter && <button type="button" className="btn-ghost" onClick={() => { setF(EMPTY); setApplied(EMPTY); setPage(1); }}><X className="h-4 w-4" /> مسح الفلاتر</button>}
        </div>
      </form>

      {err ? <ErrorBox msg={err} retry={load} /> : !data ? <Spinner /> : (
        <div className="glass p-3">
          <div className="mb-2 flex items-center justify-between px-2 text-xs text-muted">
            <span>{nf(data.total)} حدث {noFilter && page === 1 && <Badge tone="ok">مباشر</Badge>}</span>
            <span>صفحة {nf(data.page)} من {nf(data.pages)}</span>
          </div>
          {data.events.length === 0 ? <Empty icon={ScrollText} text="لا توجد سجلات مطابقة" /> : (
            <div className="divide-y divide-line/5">
              {data.events.map((e) => (
                <button key={e.id} className="block w-full text-right" onClick={() => setOpen(e)}><EventRow e={e} /></button>
              ))}
            </div>
          )}
          {data.pages > 1 && (
            <div className="mt-3 flex items-center justify-center gap-2">
              <button className="btn-ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronRight className="h-4 w-4" /> السابق</button>
              <button className="btn-ghost" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>التالي <ChevronLeft className="h-4 w-4" /></button>
            </div>
          )}
        </div>
      )}

      <Modal open={!!open} onClose={() => setOpen(null)} title={open ? eventLabel(open.type) : ""}>
        {open && (
          <div className="space-y-2 text-sm">
            {[
              ["الوقت", fmtDate(open.createdAt, true)],
              ["المصدر", SOURCE_LABELS[open.source] ?? open.source],
              ["المنفذ", open.actorName ? `${open.actorName} ${open.actorId ? `(${open.actorId})` : ""}` : "—"],
              ["الهدف", open.targetName || open.targetId ? `${open.targetName ?? ""} ${open.targetId ? `(${open.targetId})` : ""}` : "—"],
              ["الروم", open.channelId ?? "—"],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 rounded-lg bg-line/5 p-2"><span className="text-muted">{k}</span><span className="text-left font-semibold">{v}</span></div>
            ))}
            {open.details && (
              <pre className="max-h-72 overflow-auto rounded-xl bg-black/30 p-3 text-xs" dir="ltr">{JSON.stringify(open.details, null, 2)}</pre>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
