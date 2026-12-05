"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  Users, Wifi, Bot, Hash, Shield, MessageSquare, ShieldCheck, ShieldAlert, Activity, UserPlus, UserMinus, Mic, Gavel, LayoutDashboard, Siren, Crown,
} from "lucide-react";
import { api, avatar, timeAgo } from "../api";
import { Badge, Card, Empty, ErrorBox, nf, PageHeader, Spinner, Stat } from "../ui";
import { EventRow, type Ev } from "../EventRow";
import { useLive, useLiveEvents } from "../Live";

type Overview = {
  guild: { id: string; name: string; icon: string | null; boosts: number; tier: number; verification: number };
  live: { memberCount: number; online: number; bots: number | null; humans: number | null; voiceUsers: number | null; channels: number | null; roles: number | null; updatedAt: string | null; fresh: boolean } | null;
  today: { messages: number; joins: number; leaves: number };
  week: { messages: number; joins: number; leaves: number };
  chart: { day: string; messages: number; joins: number; leaves: number }[];
  events: Ev[];
  joins: Ev[];
  protection: { enabled: number; total: number; hits7d: number; emergency: boolean };
  moderation: Record<string, number>;
  bot: { online: boolean; tag?: string; ping?: number };
};

const MOD_LABELS: Record<string, string> = { ban: "حظر", kick: "طرد", timeout: "إسكات", untimeout: "فك إسكات", unban: "فك حظر", strip: "سحب رتب" };
const dayLabel = (d: string) => new Date(d + "T12:00:00").toLocaleDateString("ar", { weekday: "short", day: "numeric" });

export default function Dashboard({ guildId }: { guildId: string }) {
  const [data, setData] = useState<Overview | null>(null);
  const [err, setErr] = useState("");
  const { live: wsLive } = useLive();

  const load = useCallback(() => {
    setErr("");
    api<Overview>(`/api/guilds/${guildId}/overview`).then(setData).catch((e) => setErr(e.message));
  }, [guildId]);
  useEffect(() => {
    load();
    const t = setInterval(load, 60_000);
    return () => clearInterval(t);
  }, [load]);

  // الأحداث الجديدة تظهر فوراً بدون إعادة تحميل
  useLiveEvents((e) => {
    setData((d) => {
      if (!d) return d;
      const next = { ...d, events: [e, ...d.events].slice(0, 15) };
      if (e.type === "member_join") {
        next.joins = [e, ...d.joins].slice(0, 8);
        next.today = { ...d.today, joins: d.today.joins + 1 };
      }
      if (e.type === "member_leave") next.today = { ...d.today, leaves: d.today.leaves + 1 };
      return next;
    });
  });

  if (err && !data) return <ErrorBox msg={err} retry={load} />;
  if (!data) return <Spinner />;

  const live = wsLive ?? data.live;
  const chart = data.chart.map((c) => ({ ...c, label: dayLabel(c.day) }));
  const modData = Object.entries(data.moderation).map(([k, v]) => ({ name: MOD_LABELS[k] ?? k, count: v }));

  return (
    <div className="space-y-5">
      <PageHeader title="لوحة التحكم" desc="نظرة شاملة ومباشرة على السيرفر" icon={LayoutDashboard} />

      {/* بطاقة السيرفر */}
      <div className="glass relative animate-fadeUp overflow-hidden p-5">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-l from-accent/15 via-transparent to-accent2/10" />
        <div className="relative flex flex-wrap items-center gap-4">
          {data.guild.icon ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`https://cdn.discordapp.com/icons/${data.guild.id}/${data.guild.icon}.png?size=128`} alt="" className="h-16 w-16 rounded-2xl ring-2 ring-accent/50 shadow-glow" />
          ) : (
            <div className="grid h-16 w-16 place-items-center rounded-2xl bg-accent/20 text-2xl font-black">{data.guild.name[0]}</div>
          )}
          <div className="flex-1">
            <h2 className="flex items-center gap-2 text-xl font-black"><Crown className="h-5 w-5 text-warn" /> {data.guild.name}</h2>
            <div className="mt-1 flex flex-wrap gap-2 text-xs">
              <Badge tone={data.bot.online ? "ok" : "danger"}>{data.bot.online ? `البوت يعمل • ${data.bot.ping ?? 0}ms` : "البوت متوقف"}</Badge>
              <Badge tone={data.protection.emergency ? "danger" : data.protection.enabled ? "ok" : "warn"}>
                {data.protection.emergency ? "🚨 وضع الطوارئ مفعّل" : `الحماية: ${data.protection.enabled}/${data.protection.total} أنظمة`}
              </Badge>
              <Badge tone="info">بوست مستوى {data.guild.tier} • {data.guild.boosts} بوست</Badge>
            </div>
          </div>
          {data.protection.emergency && (
            <Link href={`/g/${guildId}/emergency`} className="btn-danger"><Siren className="h-4 w-4" /> إدارة الطوارئ</Link>
          )}
        </div>
      </div>

      {!data.bot.online && (
        <div className="rounded-2xl border border-warn/30 bg-warn/10 p-4 text-sm text-warn">
          البوت غير شغّال الآن، لذلك الأرقام المباشرة والسجلات الجديدة متوقفة. شغّله بالأمر <code dir="ltr" className="rounded bg-black/30 px-1">npm run bot</code>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-8">
        <Stat label="الأعضاء" value={nf(live?.memberCount)} icon={Users} />
        <Stat label="المتصلون" value={nf(live?.online)} icon={Wifi} tone="ok" />
        <Stat label="البوتات" value={nf(live?.bots)} icon={Bot} tone="accent2" />
        <Stat label="في الصوتي" value={nf(live?.voiceUsers)} icon={Mic} tone="accent2" />
        <Stat label="الرومات" value={nf(live?.channels)} icon={Hash} />
        <Stat label="الرتب" value={nf(live?.roles)} icon={Shield} />
        <Stat label="رسائل اليوم" value={nf(data.today.messages)} icon={MessageSquare} tone="warn" hint={`الأسبوع: ${nf(data.week.messages)}`} />
        <Stat label="تدخلات الحماية" value={nf(data.protection.hits7d)} icon={data.protection.hits7d ? ShieldAlert : ShieldCheck} tone={data.protection.hits7d ? "danger" : "ok"} hint="آخر 7 أيام" />
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Card title="نشاط السيرفر — آخر 14 يوم" icon={Activity} className="xl:col-span-2">
          <div className="h-72" dir="ltr">
            <ResponsiveContainer>
              <AreaChart data={chart}>
                <defs>
                  <linearGradient id="gMsg" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="rgb(var(--accent))" stopOpacity={0.5} />
                    <stop offset="100%" stopColor="rgb(var(--accent))" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gJoin" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="rgb(var(--accent2))" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="rgb(var(--accent2))" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgb(var(--line) / 0.07)" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: "rgb(var(--muted))", fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis yAxisId="m" tick={{ fill: "rgb(var(--muted))", fontSize: 11 }} axisLine={false} tickLine={false} width={40} />
                <YAxis yAxisId="j" orientation="right" tick={{ fill: "rgb(var(--muted))", fontSize: 11 }} axisLine={false} tickLine={false} width={30} allowDecimals={false} />
                <Tooltip contentStyle={{ background: "rgb(var(--surface))", border: "1px solid rgb(var(--line) / .1)", borderRadius: 12, direction: "rtl" }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area yAxisId="m" type="monotone" dataKey="messages" name="الرسائل" stroke="rgb(var(--accent))" strokeWidth={2} fill="url(#gMsg)" />
                <Area yAxisId="j" type="monotone" dataKey="joins" name="دخول" stroke="rgb(var(--accent2))" strokeWidth={2} fill="url(#gJoin)" />
                <Area yAxisId="j" type="monotone" dataKey="leaves" name="خروج" stroke="rgb(239 68 68)" strokeWidth={2} fill="transparent" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center text-sm">
            <div className="rounded-xl bg-line/5 p-2"><UserPlus className="mx-auto mb-1 h-4 w-4 text-ok" />دخول اليوم <b>{nf(data.today.joins)}</b></div>
            <div className="rounded-xl bg-line/5 p-2"><UserMinus className="mx-auto mb-1 h-4 w-4 text-danger" />خروج اليوم <b>{nf(data.today.leaves)}</b></div>
            <div className="rounded-xl bg-line/5 p-2"><Users className="mx-auto mb-1 h-4 w-4 text-accent" />صافي الأسبوع <b>{nf(data.week.joins - data.week.leaves)}</b></div>
          </div>
        </Card>

        <Card title="آخر الأعضاء المنضمين" icon={UserPlus} action={<Link href={`/g/${guildId}/members`} className="text-xs text-accent">الكل</Link>}>
          {data.joins.length === 0 ? (
            <Empty icon={UserPlus} text="لا يوجد دخول مسجل بعد" />
          ) : (
            <div className="space-y-1">
              {data.joins.map((j) => {
                const d = (j.details ?? {}) as { avatar?: string | null; accountAgeDays?: number; username?: string };
                return (
                  <div key={j.id} className="flex items-center gap-3 rounded-xl p-2 transition hover:bg-line/5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={avatar(j.targetId ?? "0", d.avatar ?? null)} alt="" className="h-9 w-9 rounded-full" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold">{j.targetName}</div>
                      <div className="font-mono text-[10px] text-muted" dir="ltr">{j.targetId}</div>
                    </div>
                    <div className="text-left">
                      <div className="text-[11px] text-muted">{timeAgo(j.createdAt)}</div>
                      {d.accountAgeDays !== undefined && d.accountAgeDays < 7 && <Badge tone="warn">حساب جديد</Badge>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Card title="آخر الأحداث (مباشر)" icon={Activity} className="xl:col-span-2" action={<Link href={`/g/${guildId}/logs`} className="text-xs text-accent">كل السجلات</Link>}>
          {data.events.length === 0 ? <Empty icon={Activity} text="لا توجد أحداث بعد — ستظهر هنا فور حدوثها" /> : (
            <div className="space-y-0.5">{data.events.map((e) => <EventRow key={e.id} e={e} />)}</div>
          )}
        </Card>
        <Card title="إحصائيات الإدارة — 7 أيام" icon={Gavel}>
          {modData.length === 0 ? <Empty icon={Gavel} text="لا توجد عقوبات هذا الأسبوع" /> : (
            <div className="h-60" dir="ltr">
              <ResponsiveContainer>
                <BarChart data={modData} layout="vertical" margin={{ left: 10 }}>
                  <XAxis type="number" hide allowDecimals={false} />
                  <YAxis type="category" dataKey="name" tick={{ fill: "rgb(var(--muted))", fontSize: 12 }} axisLine={false} tickLine={false} width={70} orientation="right" />
                  <Tooltip cursor={{ fill: "rgb(var(--line) / .05)" }} contentStyle={{ background: "rgb(var(--surface))", border: "none", borderRadius: 12 }} />
                  <Bar dataKey="count" name="العدد" fill="rgb(var(--accent))" radius={[8, 8, 8, 8]} barSize={18} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
