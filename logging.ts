import { AuditLogEvent, Events, type Client, type Guild, type GuildAuditLogsEntry, type GuildMember, type PartialGuildMember } from "discord.js";
import { record } from "./recorder";
import { bumpDaily, countMessage, snapshot } from "./stats";

const nameOfMember = (m: GuildMember | PartialGuildMember) => m.nickname || m.user?.globalName || m.user?.username || m.id;
const clip = (s: string | null | undefined, n = 900) => (s ? (s.length > n ? s.slice(0, n) + "…" : s) : "");

export async function userName(guild: Guild, id: string | null | undefined) {
  if (!id) return null;
  const m = guild.members.cache.get(id);
  if (m) return nameOfMember(m);
  const u = await guild.client.users.fetch(id).catch(() => null);
  return u ? u.globalName || u.username : id;
}

/** تسجيل كل ما يحدث في السيرفر */
export function registerLogging(client: Client) {
  // -------- دخول وخروج --------
  client.on(Events.GuildMemberAdd, async (m) => {
    const ageDays = Math.floor((Date.now() - m.user.createdTimestamp) / 86400000);
    await record({
      guildId: m.guild.id,
      type: "member_join",
      targetId: m.id,
      targetName: m.user.globalName || m.user.username,
      details: { username: m.user.username, avatar: m.user.avatar, bot: m.user.bot, accountCreated: m.user.createdAt.toISOString(), accountAgeDays: ageDays, memberCount: m.guild.memberCount },
    });
    await bumpDaily(m.guild.id, "joins");
  });

  client.on(Events.GuildMemberRemove, async (m) => {
    await record({
      guildId: m.guild.id,
      type: "member_leave",
      targetId: m.id,
      targetName: nameOfMember(m),
      details: {
        username: m.user?.username,
        joinedAt: m.joinedAt?.toISOString() ?? null,
        roles: m.roles?.cache.filter((r) => r.id !== m.guild.id).map((r) => r.name).slice(0, 20) ?? [],
        memberCount: m.guild.memberCount,
      },
    });
    await bumpDaily(m.guild.id, "leaves");
  });

  // -------- الرسائل --------
  client.on(Events.MessageCreate, (msg) => {
    if (!msg.guild || msg.author.bot || msg.webhookId) return;
    countMessage(msg.guild.id, msg.author.id);
  });

  client.on(Events.MessageDelete, async (msg) => {
    if (!msg.guild || msg.author?.bot) return;
    await record({
      guildId: msg.guild.id,
      type: "message_delete",
      targetId: msg.author?.id ?? null,
      targetName: msg.author ? msg.member?.nickname || msg.author.globalName || msg.author.username : "غير معروف",
      channelId: msg.channelId,
      details: {
        content: msg.partial ? "غير متاح (الرسالة أقدم من تشغيل البوت)" : clip(msg.content) || "(بدون نص)",
        attachments: msg.attachments?.size ?? 0,
        messageId: msg.id,
      },
    });
  });

  client.on(Events.MessageBulkDelete, async (msgs, channel) => {
    await record({ guildId: channel.guild.id, type: "message_delete", channelId: channel.id, targetName: "حذف جماعي", details: { count: msgs.size } });
  });

  client.on(Events.MessageUpdate, async (before, after) => {
    if (!after.guild || after.author?.bot) return;
    if (before.partial || before.content === after.content) return;
    await record({
      guildId: after.guild.id,
      type: "message_update",
      targetId: after.author?.id ?? null,
      targetName: after.member?.nickname || after.author?.globalName || after.author?.username || null,
      channelId: after.channelId,
      details: { before: clip(before.content, 500), after: clip(after.content, 500), url: after.url },
    });
  });

  // -------- الصوتي --------
  client.on(Events.VoiceStateUpdate, async (b, a) => {
    if (b.channelId === a.channelId) return;
    const m = a.member ?? b.member;
    const base = { guildId: a.guild.id, targetId: a.id, targetName: m ? nameOfMember(m) : a.id };
    if (!b.channelId && a.channelId) await record({ ...base, type: "voice_join", channelId: a.channelId, details: { channelName: a.channel?.name } });
    else if (b.channelId && !a.channelId) await record({ ...base, type: "voice_leave", channelId: b.channelId, details: { channelName: b.channel?.name } });
    else await record({ ...base, type: "voice_move", channelId: a.channelId, details: { from: b.channel?.name, to: a.channel?.name } });
  });

  // تحديث الأرقام المباشرة بعد تغيّر الرومات أو الرتب
  const snap = (g: Guild | null | undefined) => g && void snapshot(g).catch(() => {});
  client.on(Events.ChannelCreate, (c) => snap(c.guild));
  client.on(Events.ChannelDelete, (c) => snap("guild" in c ? c.guild : null));
  client.on(Events.GuildRoleCreate, (r) => snap(r.guild));
  client.on(Events.GuildRoleDelete, (r) => snap(r.guild));
}

// -------- العمليات الإدارية (من سجل التدقيق — يعرف من نفّذ) --------
type Change = { key: string; old?: unknown; new?: unknown };
const targetName = (entry: GuildAuditLogsEntry) => {
  const t = entry.target as { name?: string; username?: string; globalName?: string } | null;
  const ch = (entry.changes as unknown as Change[]).find((c) => c.key === "name");
  return t?.name ?? t?.globalName ?? t?.username ?? (ch?.old as string) ?? (ch?.new as string) ?? null;
};

export async function logAuditEntry(entry: GuildAuditLogsEntry, guild: Guild) {
  // العمليات المنفذة من اللوحة مسجلة مسبقاً بتفاصيل أكثر
  if (entry.reason?.startsWith("[NEXUS ADMIN")) return;
  const changes = entry.changes as unknown as Change[];
  const base = {
    guildId: guild.id,
    actorId: entry.executorId,
    actorName: await userName(guild, entry.executorId),
    targetId: entry.targetId,
  };
  const ch = (key: string) => changes.find((c) => c.key === key);
  const diff = () => Object.fromEntries(changes.filter((c) => c.key !== "$add" && c.key !== "$remove").map((c) => [c.key, { from: c.old ?? null, to: c.new ?? null }]));
  const reason = entry.reason ?? undefined;

  switch (entry.action) {
    case AuditLogEvent.ChannelCreate:
      return record({ ...base, type: "channel_create", targetName: targetName(entry), channelId: entry.targetId, details: { type: ch("type")?.new } });
    case AuditLogEvent.ChannelUpdate:
      return record({ ...base, type: "channel_update", targetName: targetName(entry), channelId: entry.targetId, details: diff() });
    case AuditLogEvent.ChannelDelete:
      return record({ ...base, type: "channel_delete", targetName: targetName(entry), details: { name: ch("name")?.old } });
    case AuditLogEvent.ChannelOverwriteCreate:
    case AuditLogEvent.ChannelOverwriteUpdate:
    case AuditLogEvent.ChannelOverwriteDelete:
      return record({ ...base, type: "channel_update", targetName: targetName(entry), channelId: entry.targetId, details: { permissions: "تعديل صلاحيات الروم", ...diff() } });
    case AuditLogEvent.MemberKick:
      return record({ ...base, type: "member_kick", targetName: targetName(entry), details: { reason } });
    case AuditLogEvent.MemberBanAdd:
      return record({ ...base, type: "member_ban", targetName: targetName(entry), details: { reason } });
    case AuditLogEvent.MemberBanRemove:
      return record({ ...base, type: "member_unban", targetName: targetName(entry), details: { reason } });
    case AuditLogEvent.MemberUpdate: {
      const nick = ch("nick");
      const to = ch("communication_disabled_until");
      if (nick) return record({ ...base, type: "member_nick", targetName: targetName(entry), details: { from: nick.old ?? null, to: nick.new ?? null } });
      if (to) return record({ ...base, type: to.new ? "member_timeout" : "member_untimeout", targetName: targetName(entry), details: { until: to.new ?? null, reason } });
      return;
    }
    case AuditLogEvent.MemberRoleUpdate: {
      const add = (ch("$add")?.new as { id: string; name: string }[] | undefined) ?? [];
      const rem = (ch("$remove")?.new as { id: string; name: string }[] | undefined) ?? [];
      for (const r of add) await record({ ...base, type: "member_role_add", targetName: targetName(entry), details: { roleId: r.id, roleName: r.name } });
      for (const r of rem) await record({ ...base, type: "member_role_remove", targetName: targetName(entry), details: { roleId: r.id, roleName: r.name } });
      return;
    }
    case AuditLogEvent.RoleCreate:
      return record({ ...base, type: "role_create", targetName: targetName(entry), details: diff() });
    case AuditLogEvent.RoleUpdate:
      return record({ ...base, type: "role_update", targetName: targetName(entry), details: diff() });
    case AuditLogEvent.RoleDelete:
      return record({ ...base, type: "role_delete", targetName: targetName(entry), details: { name: ch("name")?.old, permissions: ch("permissions")?.old } });
    case AuditLogEvent.BotAdd:
      return record({ ...base, type: "bot_add", targetName: targetName(entry) });
    case AuditLogEvent.WebhookCreate:
      return record({ ...base, type: "webhook_create", targetName: targetName(entry), details: { channelId: ch("channel_id")?.new } });
  }
}
