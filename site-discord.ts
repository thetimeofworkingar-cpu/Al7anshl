import "server-only";
import type { Application } from "@prisma/client";
import { discord, guildIconUrl, type DGuild } from "./discord";
import { db } from "./db";
import { botRoleCount } from "./botlink";
import type { Answer } from "@/core/site";
import type { SiteConfig } from "./site";

const GOLD = 0xeab308;
const RED = 0xdc2626;
const PURPLE = 0xa855f7;

let guildCache: { id: string; at: number; g: DGuild } | null = null;
export async function guildInfo(guildId: string) {
  if (guildCache && guildCache.id === guildId && Date.now() - guildCache.at < 60_000) return guildCache.g;
  const g = await discord<DGuild>(`/guilds/${guildId}`, { query: { with_counts: true } });
  guildCache = { id: guildId, at: Date.now(), g };
  return g;
}

const avatarOf = (id: string, hash: string | null) =>
  hash ? `https://cdn.discordapp.com/avatars/${id}/${hash}.png?size=256` : `https://cdn.discordapp.com/embed/avatars/${Number((BigInt(id) >> 22n) % 6n)}.png`;

/** رسالة خاصة فخمة للمتقدم عند القبول أو الرفض */
export async function dmDecision(site: SiteConfig, app: Application, accepted: boolean, reviewer: string, note?: string | null) {
  const g = await guildInfo(site.guildId).catch(() => null);
  const icon = g ? guildIconUrl(g, 256) : null;
  const now = Math.floor(Date.now() / 1000);
  const msg = accepted ? site.acceptMessage : site.rejectMessage;

  const embed = {
    author: { name: g?.name ?? site.name, ...(icon ? { icon_url: icon } : {}) },
    title: accepted ? `👑 تم قبولك في ${site.name}` : `⛔ لم يتم قبولك في ${site.name}`,
    description: [
      `أهلاً **${app.username}**،`,
      "",
      msg,
      note ? `\n> 📝 **ملاحظة الإدارة:** ${note}` : "",
      !accepted && site.cooldownDays > 0 ? `\n⏳ تقدر تقدّم مرة ثانية بعد **${site.cooldownDays}** يوم.` : "",
    ].join("\n").slice(0, 4000),
    color: accepted ? GOLD : RED,
    ...(icon ? { thumbnail: { url: icon } } : {}),
    fields: [
      { name: "📋 رقم الطلب", value: `\`#${app.id}\``, inline: true },
      { name: "🛡️ راجعه", value: reviewer.slice(0, 100), inline: true },
      { name: accepted ? "✅ الحالة" : "❌ الحالة", value: accepted ? "**مقبول**" : "**مرفوض**", inline: true },
      { name: "📅 التاريخ", value: `<t:${now}:F>`, inline: false },
    ],
    ...(site.bannerUrl && accepted ? { image: { url: site.bannerUrl } } : {}),
    footer: { text: `${site.name} • NEXUS ADMIN` },
    timestamp: new Date().toISOString(),
  };

  const ch = await discord<{ id: string }>("/users/@me/channels", { method: "POST", body: { recipient_id: app.userId } });
  await discord(`/channels/${ch.id}/messages`, { method: "POST", body: { embeds: [embed] } });
}

/** تنبيه الإدارة في روم Discord عند وصول تقديم جديد */
export async function notifyNewApplication(site: SiteConfig, app: Application) {
  if (!site.notifyChannelId) return;
  const answers = (app.answers as unknown as Answer[]).slice(0, 6);
  const panel = `${process.env.APP_URL ?? "http://localhost:3000"}/g/${site.guildId}/applications`;
  await discord(`/channels/${site.notifyChannelId}/messages`, {
    method: "POST",
    body: {
      embeds: [
        {
          author: { name: app.username, icon_url: avatarOf(app.userId, app.avatar) },
          title: `📨 تقديم جديد على ${site.name}`,
          description: `<@${app.userId}> • \`${app.userId}\`\nرقم الطلب: **#${app.id}**\n\nراجع الطلب من لوحة NEXUS ADMIN ← التقديمات\n${panel}`,
          color: PURPLE,
          thumbnail: { url: avatarOf(app.userId, app.avatar) },
          fields: answers.map((a) => ({ name: a.label.slice(0, 256), value: (a.answer || "—").slice(0, 300) })),
          timestamp: new Date().toISOString(),
        },
      ],
      allowed_mentions: { parse: [] },
    },
  });
}

/** إحصائيات عامة لأي زائر — أرقام حقيقية فقط */
let statsCache: { id: string; at: number; data: unknown } | null = null;
export async function publicStats(site: SiteConfig) {
  if (statsCache && statsCache.id === site.guildId && Date.now() - statsCache.at < 30_000) return statsCache.data as Awaited<ReturnType<typeof computeStats>>;
  const data = await computeStats(site);
  statsCache = { id: site.guildId, at: Date.now(), data };
  return data;
}

async function computeStats(site: SiteConfig) {
  const guildId = site.guildId;
  const TZ = process.env.STATS_TIMEZONE || "Asia/Amman";
  const ymd = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: TZ });
  const days = 14;
  const start = new Date(`${ymd(new Date(Date.now() - (days - 1) * 86400000))}T00:00:00Z`);

  const [g, live, daily, accepted, gangMembers, totalMessages] = await Promise.all([
    guildInfo(guildId).catch(() => null),
    db.guildLive.findUnique({ where: { guildId } }),
    db.dailyStat.findMany({ where: { guildId, day: { gte: start } } }),
    db.application.count({ where: { guildId, status: "accepted" } }),
    site.acceptRoleId ? botRoleCount(guildId, site.acceptRoleId) : Promise.resolve(null),
    db.memberActivity.aggregate({ where: { guildId }, _sum: { messageCount: true } }),
  ]);
  const map = new Map(daily.map((d) => [d.day.toISOString().slice(0, 10), d]));
  const chart = Array.from({ length: days }, (_, i) => {
    const key = ymd(new Date(start.getTime() + i * 86400000 + 12 * 3600000));
    const d = map.get(key);
    return { day: key, messages: d?.messages ?? 0, joins: d?.joins ?? 0 };
  });
  return {
    name: g?.name ?? live?.name ?? site.name,
    icon: g ? guildIconUrl(g, 256) : null,
    members: live?.memberCount ?? g?.approximate_member_count ?? null,
    online: live?.online ?? g?.approximate_presence_count ?? null,
    voice: live?.voiceUsers ?? null,
    channels: live?.channels ?? null,
    roles: live?.roles ?? g?.roles.length ?? null,
    bots: live?.bots ?? null,
    boosts: g?.premium_subscription_count ?? 0,
    tier: g?.premium_tier ?? 0,
    gangMembers: gangMembers ?? accepted,
    messagesToday: chart[chart.length - 1].messages,
    messagesWeek: chart.slice(-7).reduce((a, d) => a + d.messages, 0),
    joinsWeek: chart.slice(-7).reduce((a, d) => a + d.joins, 0),
    totalMessages: totalMessages._sum.messageCount ?? 0,
    chart,
    updatedAt: live?.updatedAt ?? null,
  };
}
export type PublicStats = Awaited<ReturnType<typeof computeStats>>;
