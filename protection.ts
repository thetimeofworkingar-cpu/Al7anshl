import {
  AuditLogEvent,
  Events,
  PermissionFlagsBits as F,
  type Client,
  type Guild,
  type GuildAuditLogsEntry,
  type GuildMember,
  type Message,
} from "discord.js";
import { db } from "./db";
import { getConfig } from "./config";
import { record } from "./recorder";
import { userName } from "./logging";
import { activateEmergency } from "../src/core/emergency";
import { DEFAULT_EMERGENCY, PUNISH_LABELS, type NukePunish, type ProtectionConfig, type Punish } from "../src/core/protection";

const SYSTEM = { id: "system", name: "نظام الحماية" };
const DANGEROUS = F.Administrator | F.ManageGuild | F.ManageRoles | F.ManageChannels | F.BanMembers | F.KickMembers | F.ManageWebhooks | F.MentionEveryone;

const INVITE_RE = /(discord\.gg|discord(?:app)?\.com\/invite|dsc\.gg)\/[\w-]+/i;
const URL_RE = /https?:\/\/([^\s/<>]+)/gi;
const EVERYONE_RE = /@(everyone|here)/;

// ---------------- الثقة ----------------
function isTrustedId(guild: Guild, cfg: ProtectionConfig, userId: string | null | undefined) {
  if (!userId) return true;
  return (
    userId === guild.ownerId ||
    userId === guild.client.user.id ||
    userId === process.env.OWNER_DISCORD_ID ||
    cfg.whitelistUsers.includes(userId)
  );
}

function isTrusted(member: GuildMember, cfg: ProtectionConfig) {
  if (isTrustedId(member.guild, cfg, member.id)) return true;
  if (member.roles.cache.some((r) => cfg.whitelistRoles.includes(r.id))) return true;
  if (cfg.ignoreAdmins && (member.permissions.has(F.Administrator) || member.permissions.has(F.ManageGuild))) return true;
  return false;
}

async function trustedExecutor(guild: Guild, cfg: ProtectionConfig, userId: string | null) {
  if (isTrustedId(guild, cfg, userId)) return true;
  const m = await guild.members.fetch(userId!).catch(() => null);
  if (!m) return false;
  if (m.roles.cache.some((r) => cfg.whitelistRoles.includes(r.id))) return true;
  // في حماية التخريب لا نستثني المسؤولين تلقائياً — فقط القائمة البيضاء والمالك
  return false;
}

// ---------------- العقوبات ----------------
async function logPunish(guild: Guild, userId: string, userName_: string, type: string, reason: string, durationSec?: number) {
  await db.punishment
    .create({ data: { guildId: guild.id, userId, userName: userName_, type, reason, durationSec: durationSec ?? null, moderatorId: SYSTEM.id, moderatorName: SYSTEM.name } })
    .catch(() => {});
}

const recent = new Map<string, number>(); // منع العقاب المتكرر لنفس الشخص خلال ثوانٍ
function cooling(key: string, ms = 8000) {
  const t = recent.get(key);
  if (t && Date.now() - t < ms) return true;
  recent.set(key, Date.now());
  return false;
}

async function punishMember(member: GuildMember, action: Punish | "none", minutes: number, moduleTitle: string, extra: Record<string, unknown> = {}) {
  const guild = member.guild;
  const reason = `[نظام الحماية] ${moduleTitle}`;
  const name = member.nickname || member.user.globalName || member.user.username;
  let applied = action;
  try {
    if (action === "timeout" && member.moderatable) {
      await member.timeout(minutes * 60_000, reason);
      await logPunish(guild, member.id, name, "timeout", moduleTitle, minutes * 60);
    } else if (action === "kick" && member.kickable) {
      await member.kick(reason);
      await logPunish(guild, member.id, name, "kick", moduleTitle);
    } else if (action === "ban" && member.bannable) {
      await guild.members.ban(member.id, { reason, deleteMessageSeconds: 3600 });
      await logPunish(guild, member.id, name, "ban", moduleTitle);
    } else if (action === "timeout" || action === "kick" || action === "ban") {
      applied = "none";
      extra.note = "البوت لا يستطيع معاقبة هذا العضو (رتبته أعلى من رتبة البوت)";
    }
  } catch (e) {
    extra.error = (e as Error).message;
  }
  await record({
    guildId: guild.id,
    type: "protection_trigger",
    source: "protection",
    actorName: SYSTEM.name,
    targetId: member.id,
    targetName: name,
    details: { module: moduleTitle, action: PUNISH_LABELS[applied] ?? applied, ...extra },
  });
}

/** معاقبة المخرّب: سحب رتبه أو طرده أو حظره */
async function punishExecutor(guild: Guild, userId: string, action: NukePunish, moduleTitle: string, extra: Record<string, unknown> = {}) {
  if (cooling(`nuke:${guild.id}:${userId}`, 15000)) return;
  const m = await guild.members.fetch(userId).catch(() => null);
  const name = m ? m.nickname || m.user.globalName || m.user.username : userId;
  const reason = `[نظام الحماية] ${moduleTitle}`;
  let result = PUNISH_LABELS[action];
  try {
    if (!m) result = "العضو غير موجود";
    else if (action === "ban" || (m.user.bot && action === "strip")) {
      // البوتات رتبتها مُدارة ولا يمكن سحبها — نحظرها مباشرة
      if (m.bannable) await guild.members.ban(userId, { reason });
      else result = "البوت لا يستطيع حظره (رتبته أعلى)";
      if (m.bannable) await logPunish(guild, userId, name, "ban", moduleTitle);
    } else if (action === "kick") {
      if (m.kickable) await m.kick(reason);
      else result = "البوت لا يستطيع طرده (رتبته أعلى)";
      if (m.kickable) await logPunish(guild, userId, name, "kick", moduleTitle);
    } else {
      const me = guild.members.me!;
      const removable = m.roles.cache.filter((r) => !r.managed && r.id !== guild.id && r.position < me.roles.highest.position);
      await m.roles.remove(removable, reason);
      result = `سحب ${removable.size} رتبة`;
      await logPunish(guild, userId, name, "strip", `${moduleTitle} — ${result}`);
    }
  } catch (e) {
    result = `فشل: ${(e as Error).message}`;
  }
  await record({
    guildId: guild.id,
    type: "nuke_detected",
    source: "protection",
    actorName: SYSTEM.name,
    targetId: userId,
    targetName: name,
    details: { module: moduleTitle, action: result, ...extra },
  });
}

// ---------------- حماية الرسائل ----------------
type Track = { times: number[]; contents: string[]; ids: { ch: string; id: string }[] };
const tracks = new Map<string, Track>();

async function deleteSafe(msg: Message) {
  await msg.delete().catch(() => {});
}

async function warn(msg: Message, text: string) {
  if (!("send" in msg.channel)) return;
  const w = await msg.channel.send({ content: `⚠️ <@${msg.author.id}> ${text}`, allowedMentions: { users: [msg.author.id] } }).catch(() => null);
  if (w) setTimeout(() => void w.delete().catch(() => {}), 6000);
}

async function applyMessageAction(msg: Message, action: Punish, minutes: number, title: string, warnText: string, extra: Record<string, unknown>) {
  await deleteSafe(msg);
  if (cooling(`msg:${msg.guildId}:${msg.author.id}:${title}`)) return;
  if (action === "warn" || action === "timeout") await warn(msg, warnText);
  if (action === "delete" || action === "warn") {
    // نسجل التدخل بدون عقوبة
    await record({
      guildId: msg.guildId!,
      type: "protection_trigger",
      source: "protection",
      actorName: SYSTEM.name,
      targetId: msg.author.id,
      targetName: msg.member?.nickname || msg.author.globalName || msg.author.username,
      channelId: msg.channelId,
      details: { module: title, action: PUNISH_LABELS[action], ...extra },
    });
    return;
  }
  if (msg.member) await punishMember(msg.member, action, minutes, title, { channel: msg.channelId, ...extra });
}

async function onMessage(msg: Message) {
  if (!msg.guild || !msg.member || msg.author.bot || msg.webhookId) return;
  const { protection: cfg } = await getConfig(msg.guild.id);
  if (cfg.ignoredChannels.includes(msg.channelId)) return;
  if (isTrusted(msg.member, cfg)) return;
  const content = msg.content ?? "";
  const excerpt = content.slice(0, 300);

  if (cfg.antiInvites.enabled && INVITE_RE.test(content)) {
    return applyMessageAction(msg, cfg.antiInvites.action, cfg.antiInvites.timeoutMinutes, "روابط الدعوات", "يمنع نشر روابط دعوة لسيرفرات أخرى.", { content: excerpt });
  }

  if (cfg.antiLinks.enabled) {
    const hosts = [...content.matchAll(URL_RE)].map((m) => m[1].toLowerCase().replace(/^www\./, ""));
    const bad = hosts.find((h) => !cfg.antiLinks.allowedDomains.some((d) => h === d || h.endsWith("." + d)));
    if (bad) return applyMessageAction(msg, cfg.antiLinks.action, cfg.antiLinks.timeoutMinutes, "الروابط", "الروابط غير مسموحة هنا.", { content: excerpt, domain: bad });
  }

  if (cfg.antiMention.enabled) {
    const count = msg.mentions.users.size + msg.mentions.roles.size;
    const everyone = cfg.antiMention.blockEveryone && EVERYONE_RE.test(content) && !msg.member.permissions.has(F.MentionEveryone);
    if (count > cfg.antiMention.maxMentions || everyone) {
      return applyMessageAction(msg, cfg.antiMention.action, cfg.antiMention.timeoutMinutes, "المنشن الجماعي", "ممنوع المنشن الجماعي.", { count, content: excerpt });
    }
  }

  if (cfg.antiSpam.enabled) {
    const key = `${msg.guild.id}:${msg.author.id}`;
    const now = Date.now();
    const win = cfg.antiSpam.seconds * 1000;
    const t = tracks.get(key) ?? { times: [], contents: [], ids: [] };
    t.times.push(now);
    t.contents.push(content.trim().toLowerCase());
    t.ids.push({ ch: msg.channelId, id: msg.id });
    while (t.times.length && now - t.times[0] > win) {
      t.times.shift();
      t.contents.shift();
      t.ids.shift();
    }
    tracks.set(key, t);
    const last = t.contents[t.contents.length - 1];
    const dup = last ? t.contents.filter((c) => c === last).length : 0;
    if (t.times.length >= cfg.antiSpam.messages || (cfg.antiSpam.duplicates > 1 && dup >= cfg.antiSpam.duplicates)) {
      // حذف رسائل السبام الأخيرة
      const byChannel = new Map<string, string[]>();
      for (const x of t.ids) byChannel.set(x.ch, [...(byChannel.get(x.ch) ?? []), x.id]);
      for (const [chId, ids] of byChannel) {
        const ch = msg.guild.channels.cache.get(chId);
        if (ch && "bulkDelete" in ch) await ch.bulkDelete(ids, true).catch(() => {});
      }
      tracks.delete(key);
      return applyMessageAction(msg, cfg.antiSpam.action, cfg.antiSpam.timeoutMinutes, "السبام", "توقف عن السبام.", { messages: t.times.length, duplicates: dup, content: excerpt });
    }
  }
}

// ---------------- RAID والحسابات الجديدة ----------------
const joins = new Map<string, { at: number; id: string }[]>();
const raidUntil = new Map<string, number>();

async function onJoin(member: GuildMember) {
  const guild = member.guild;
  const { protection: cfg } = await getConfig(guild.id);
  if (member.user.bot) return; // البوتات تُعالج من سجل التدقيق (لمعرفة من أضافها)
  if (isTrustedId(guild, cfg, member.id)) return;

  if (cfg.antiRaid.enabled) {
    const now = Date.now();
    const list = (joins.get(guild.id) ?? []).filter((j) => now - j.at < cfg.antiRaid.seconds * 1000);
    list.push({ at: now, id: member.id });
    joins.set(guild.id, list);
    const inRaid = (raidUntil.get(guild.id) ?? 0) > now;

    if (!inRaid && list.length >= cfg.antiRaid.joins) {
      raidUntil.set(guild.id, now + 120_000);
      await record({
        guildId: guild.id,
        type: "raid_detected",
        source: "protection",
        actorName: SYSTEM.name,
        details: { count: list.length, seconds: cfg.antiRaid.seconds, action: PUNISH_LABELS[cfg.antiRaid.action], autoEmergency: cfg.antiRaid.autoEmergency },
      });
      if (cfg.antiRaid.autoEmergency) {
        try {
          const r = await activateEmergency(db, guild.id, SYSTEM, DEFAULT_EMERGENCY, "تفعيل تلقائي بسبب هجوم RAID");
          await record({ guildId: guild.id, type: "emergency_on", source: "protection", actorName: SYSTEM.name, details: { reason: "هجوم RAID", done: r.done, failed: r.failed } });
        } catch (e) {
          console.error("[raid emergency]", (e as Error).message);
        }
      }
      // معاقبة كل من دخل ضمن موجة الهجوم
      if (cfg.antiRaid.action !== "none") {
        for (const j of list) {
          const m = await guild.members.fetch(j.id).catch(() => null);
          if (m) await punishMember(m, cfg.antiRaid.action, 0, "هجوم RAID");
        }
      }
      return;
    }
    if (inRaid && cfg.antiRaid.action !== "none") return punishMember(member, cfg.antiRaid.action, 0, "هجوم RAID");
  }

  if (cfg.newAccounts.enabled) {
    const ageDays = (Date.now() - member.user.createdTimestamp) / 86400000;
    if (ageDays < cfg.newAccounts.minAgeDays) {
      await punishMember(member, cfg.newAccounts.action, cfg.newAccounts.timeoutMinutes, "حساب جديد", { accountAgeDays: Math.floor(ageDays) });
    }
  }
}

// ---------------- التخريب والصلاحيات (من سجل التدقيق) ----------------
const nukeCounters = new Map<string, number[]>();

function bump(key: string, windowMs: number) {
  const now = Date.now();
  const arr = (nukeCounters.get(key) ?? []).filter((t) => now - t < windowMs);
  arr.push(now);
  nukeCounters.set(key, arr);
  return arr.length;
}

type Change = { key: string; old?: unknown; new?: unknown };

export async function protectAudit(entry: GuildAuditLogsEntry, guild: Guild) {
  const { protection: cfg } = await getConfig(guild.id);
  const executor = entry.executorId;
  if (!executor || (await trustedExecutor(guild, cfg, executor))) return;
  const changes = entry.changes as unknown as Change[];

  switch (entry.action) {
    case AuditLogEvent.BotAdd: {
      if (!cfg.antiBots.enabled || !entry.targetId) return;
      const bot = await guild.members.fetch(entry.targetId).catch(() => null);
      if (bot) {
        if (cfg.antiBots.action === "ban") await guild.members.ban(bot.id, { reason: "[نظام الحماية] بوت مشبوه" }).catch(() => {});
        else await bot.kick("[نظام الحماية] بوت مشبوه").catch(() => {});
      }
      await record({
        guildId: guild.id, type: "protection_trigger", source: "protection", actorName: SYSTEM.name,
        targetId: entry.targetId, targetName: bot?.user.username ?? entry.targetId,
        details: { module: "البوتات المشبوهة", action: PUNISH_LABELS[cfg.antiBots.action], addedBy: await userName(guild, executor) },
      });
      if (cfg.antiBots.punishAdder) await punishExecutor(guild, executor, "strip", "إضافة بوت بدون إذن");
      return;
    }

    case AuditLogEvent.ChannelDelete:
    case AuditLogEvent.RoleDelete:
    case AuditLogEvent.MemberBanAdd:
    case AuditLogEvent.MemberKick: {
      if (!cfg.antiNuke.enabled) return;
      const n = cfg.antiNuke;
      const [kind, limit, label] =
        entry.action === AuditLogEvent.ChannelDelete ? ["ch", n.channelDeletes, "حذف رومات"]
        : entry.action === AuditLogEvent.RoleDelete ? ["role", n.roleDeletes, "حذف رتب"]
        : entry.action === AuditLogEvent.MemberBanAdd ? ["ban", n.bans, "حظر جماعي"]
        : ["kick", n.kicks, "طرد جماعي"];
      const count = bump(`${guild.id}:${executor}:${kind}`, n.seconds * 1000);
      if (count >= (limit as number)) await punishExecutor(guild, executor, n.action, `الحماية من التخريب (${label})`, { count, seconds: n.seconds });
      return;
    }

    case AuditLogEvent.RoleUpdate: {
      if (!cfg.antiPermAbuse.enabled || !entry.targetId) return;
      const p = changes.find((c) => c.key === "permissions");
      if (!p) return;
      const before = BigInt((p.old as string) ?? "0");
      const after = BigInt((p.new as string) ?? "0");
      const added = after & ~before & DANGEROUS;
      if (!added) return;
      if (cfg.antiPermAbuse.revert) {
        const role = guild.roles.cache.get(entry.targetId);
        await role?.setPermissions(before, "[نظام الحماية] إرجاع صلاحيات خطيرة").catch(() => {});
      }
      await punishExecutor(guild, executor, cfg.antiPermAbuse.action, "التلاعب بالصلاحيات", { role: guild.roles.cache.get(entry.targetId)?.name, reverted: cfg.antiPermAbuse.revert });
      return;
    }

    case AuditLogEvent.MemberRoleUpdate: {
      if (!cfg.antiPermAbuse.enabled || !entry.targetId) return;
      const added = (changes.find((c) => c.key === "$add")?.new as { id: string }[] | undefined) ?? [];
      const dangerous = added.map((r) => guild.roles.cache.get(r.id)).filter((r) => r && (r.permissions.bitfield & DANGEROUS) !== 0n);
      if (!dangerous.length) return;
      if (cfg.antiPermAbuse.revert) {
        const target = await guild.members.fetch(entry.targetId).catch(() => null);
        await target?.roles.remove(dangerous.map((r) => r!.id), "[نظام الحماية] رتبة خطيرة بدون إذن").catch(() => {});
      }
      await punishExecutor(guild, executor, cfg.antiPermAbuse.action, "إعطاء رتبة خطيرة بدون إذن", { roles: dangerous.map((r) => r!.name), reverted: cfg.antiPermAbuse.revert });
      return;
    }

    case AuditLogEvent.WebhookCreate: {
      if (!cfg.antiWebhook.enabled || !entry.targetId) return;
      const hooks = await guild.fetchWebhooks().catch(() => null);
      await hooks?.get(entry.targetId)?.delete("[نظام الحماية] Webhook بدون إذن").catch(() => {});
      await punishExecutor(guild, executor, cfg.antiWebhook.action, "إساءة استخدام Webhook");
      return;
    }
  }
}

export function registerProtection(client: Client) {
  client.on(Events.MessageCreate, (m) => void onMessage(m).catch((e) => console.error("[protect:msg]", e)));
  client.on(Events.GuildMemberAdd, (m) => void onJoin(m).catch((e) => console.error("[protect:join]", e)));
  // تنظيف الذاكرة
  setInterval(() => {
    const now = Date.now();
    for (const [k, t] of tracks) if (!t.times.length || now - t.times[t.times.length - 1] > 60_000) tracks.delete(k);
    for (const [k, t] of recent) if (now - t > 60_000) recent.delete(k);
    for (const [k, a] of nukeCounters) if (!a.length || now - a[a.length - 1] > 600_000) nukeCounters.delete(k);
  }, 60_000);
}
