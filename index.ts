import "dotenv/config";
import { ActivityType, Client, Events, GatewayIntentBits, Partials } from "discord.js";
import { db } from "./db";
import { invalidateConfig } from "./config";
import { bindRecorder, publish, startReportFlusher } from "./recorder";
import { startServer } from "./server";
import { snapshot, startStats } from "./stats";
import { logAuditEntry, registerLogging } from "./logging";
import { protectAudit, registerProtection } from "./protection";

const token = process.env.DISCORD_BOT_TOKEN;
if (!token) {
  console.error("❌ DISCORD_BOT_TOKEN غير موجود في ملف .env");
  process.exit(1);
}
if (!process.env.INTERNAL_SECRET || process.env.INTERNAL_SECRET.length < 32) {
  console.error("❌ INTERNAL_SECRET غير مضبوط في ملف .env (32 حرفاً على الأقل)");
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers, // مميز: فعّله من Developer Portal
    GatewayIntentBits.GuildPresences, // مميز: لعدد المتصلين
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent, // مميز: للحماية من السبام والروابط وسجل الرسائل
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildModeration, // سجل التدقيق والحظر
  ],
  partials: [Partials.Message, Partials.Channel, Partials.GuildMember, Partials.User],
});

bindRecorder(client);
registerLogging(client);
registerProtection(client);

client.on(Events.GuildAuditLogEntryCreate, async (entry, guild) => {
  await logAuditEntry(entry, guild).catch((e) => console.error("[audit log]", e));
  await protectAudit(entry, guild).catch((e) => console.error("[protect:audit]", e));
});

client.once(Events.ClientReady, async (c) => {
  console.log(`✅ البوت متصل: ${c.user.tag} — في ${c.guilds.cache.size} سيرفر`);
  c.user.setPresence({ activities: [{ name: "NEXUS ADMIN | حماية السيرفر", type: ActivityType.Watching }], status: "online" });
  for (const g of c.guilds.cache.values()) {
    try {
      await g.members.fetch(); // لعدد البوتات والأعضاء
      await snapshot(g);
      const me = g.members.me;
      if (me && !me.permissions.has("Administrator")) {
        console.warn(`⚠️ البوت في "${g.name}" بدون صلاحية Administrator — بعض الوظائف قد لا تعمل`);
      }
    } catch (e) {
      console.error(`[ready] ${g.name}:`, (e as Error).message);
    }
  }
  startStats(c);
  startReportFlusher();
});

client.on(Events.GuildCreate, (g) => void g.members.fetch().then(() => snapshot(g)).catch(() => {}));

startServer({
  onEvent: (ev) => publish(ev),
  onConfig: (guildId) => invalidateConfig(guildId),
  health: () => ({
    tag: client.user?.tag ?? null,
    ready: client.isReady(),
    ping: client.ws.ping,
    guilds: client.guilds.cache.size,
    uptime: client.uptime,
  }),
  roleCount: (guildId, roleId) => client.guilds.cache.get(guildId)?.roles.cache.get(roleId)?.members.size ?? null,
  voice: (guildId) => {
    const g = client.guilds.cache.get(guildId);
    if (!g) return {};
    const out: Record<string, { id: string; name: string; avatar: string | null; mute: boolean; deaf: boolean; streaming: boolean }[]> = {};
    for (const v of g.voiceStates.cache.values()) {
      if (!v.channelId) continue;
      (out[v.channelId] ??= []).push({
        id: v.id,
        name: v.member?.displayName ?? v.id,
        avatar: v.member?.user.avatar ?? null,
        mute: !!(v.selfMute || v.serverMute),
        deaf: !!(v.selfDeaf || v.serverDeaf),
        streaming: !!v.streaming,
      });
    }
    return out;
  },
});

process.on("unhandledRejection", (e) => console.error("[unhandled]", e));

client.login(token).catch(async (e) => {
  console.error("❌ فشل تسجيل دخول البوت:", e.message);
  if (String(e.message).includes("disallowed intents")) {
    console.error("   فعّل SERVER MEMBERS و PRESENCE و MESSAGE CONTENT من Developer Portal → Bot → Privileged Gateway Intents");
  }
  await db.$disconnect();
  process.exit(1);
});
