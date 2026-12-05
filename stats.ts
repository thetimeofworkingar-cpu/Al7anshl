import type { Client, Guild } from "discord.js";
import { db } from "./db";
import { broadcast } from "./server";
import { discord } from "../src/core/discord-rest";

const TZ = process.env.STATS_TIMEZONE || "Asia/Amman";

/** تاريخ اليوم حسب المنطقة الزمنية للسيرفر */
export function today() {
  const ymd = new Date().toLocaleDateString("en-CA", { timeZone: TZ });
  return new Date(`${ymd}T00:00:00Z`);
}

const msgCounts = new Map<string, number>();
const activity = new Map<string, { guildId: string; userId: string; count: number; last: Date }>();

export function countMessage(guildId: string, userId: string) {
  msgCounts.set(guildId, (msgCounts.get(guildId) ?? 0) + 1);
  const k = `${guildId}:${userId}`;
  const a = activity.get(k) ?? { guildId, userId, count: 0, last: new Date() };
  a.count++;
  a.last = new Date();
  activity.set(k, a);
}

export async function bumpDaily(guildId: string, field: "joins" | "leaves") {
  const day = today();
  await db.dailyStat
    .upsert({ where: { guildId_day: { guildId, day } }, create: { guildId, day, [field]: 1 }, update: { [field]: { increment: 1 } } })
    .catch((e) => console.error("[stats]", e.message));
}

/** حفظ عدادات الرسائل كل 20 ثانية (بدل كتابة كل رسالة على حدة) */
async function flush() {
  const day = today();
  const counts = [...msgCounts];
  msgCounts.clear();
  const acts = [...activity.values()];
  activity.clear();
  for (const [guildId, n] of counts) {
    await db.dailyStat
      .upsert({ where: { guildId_day: { guildId, day } }, create: { guildId, day, messages: n }, update: { messages: { increment: n } } })
      .catch((e) => console.error("[stats]", e.message));
  }
  for (const a of acts) {
    await db.memberActivity
      .upsert({
        where: { guildId_userId: { guildId: a.guildId, userId: a.userId } },
        create: { guildId: a.guildId, userId: a.userId, messageCount: a.count, lastMessageAt: a.last },
        update: { messageCount: { increment: a.count }, lastMessageAt: a.last },
      })
      .catch((e) => console.error("[activity]", e.message));
  }
}

/** لقطة مباشرة لأرقام السيرفر */
export async function snapshot(guild: Guild) {
  let online = guild.presences.cache.filter((p) => p.status !== "offline").size;
  if (!online) {
    const g = await discord<{ approximate_presence_count?: number }>(`/guilds/${guild.id}`, { query: { with_counts: true } }).catch(() => null);
    online = g?.approximate_presence_count ?? 0;
  }
  const bots = guild.members.cache.filter((m) => m.user.bot).size;
  const data = {
    name: guild.name,
    icon: guild.icon,
    memberCount: guild.memberCount,
    online,
    bots,
    humans: Math.max(0, guild.memberCount - bots),
    voiceUsers: guild.voiceStates.cache.filter((v) => !!v.channelId).size,
    channels: guild.channels.cache.size,
    roles: guild.roles.cache.size,
  };
  const live = await db.guildLive.upsert({ where: { guildId: guild.id }, create: { guildId: guild.id, ...data }, update: data });
  broadcast(guild.id, { type: "live", live });
}

export function startStats(client: Client) {
  setInterval(() => void flush(), 20_000);
  setInterval(() => {
    for (const g of client.guilds.cache.values()) void snapshot(g).catch((e) => console.error("[snapshot]", e.message));
  }, 60_000);
  process.on("SIGINT", async () => {
    await flush();
    process.exit(0);
  });
}
