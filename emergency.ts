// وضع الطوارئ — يُستخدم من اللوحة (زر الطوارئ) ومن البوت (تفعيل تلقائي عند RAID)
import type { PrismaClient } from "@prisma/client";
import { discord, type DGuild } from "./discord-rest";
import type { EmergencyOptions } from "./protection";

const B = (n: number) => 1n << BigInt(n);
/** الصلاحيات التي تُسحب من everyone@ أثناء الطوارئ */
export const LOCK_BITS =
  B(0) /* إنشاء دعوات */ | B(6) /* تفاعلات */ | B(11) /* إرسال رسائل */ | B(35) | B(36) /* إنشاء ثريدات */ | B(38) /* إرسال في الثريدات */;

type Previous = { everyonePerms: string; verificationLevel: number };
type By = { id: string; name: string };

const reasonOf = (by: By, r?: string | null) => `[NEXUS ADMIN • ${by.name}] وضع الطوارئ${r ? `: ${r}` : ""}`;

export async function activateEmergency(db: PrismaClient, guildId: string, by: By, opts: EmergencyOptions, reason?: string | null) {
  const existing = await db.emergencyState.findUnique({ where: { guildId } });
  if (existing?.active) throw new Error("وضع الطوارئ مفعّل بالفعل");

  const guild = await discord<DGuild>(`/guilds/${guildId}`);
  const everyone = guild.roles.find((r) => r.id === guildId);
  if (!everyone) throw new Error("تعذر قراءة رتبة everyone@");
  const previous: Previous = { everyonePerms: everyone.permissions, verificationLevel: guild.verification_level ?? 0 };
  const audit = reasonOf(by, reason);
  const done: string[] = [];
  const failed: string[] = [];

  if (opts.lockMessages) {
    const next = (BigInt(everyone.permissions) & ~LOCK_BITS).toString();
    await discord(`/guilds/${guildId}/roles/${guildId}`, { method: "PATCH", body: { permissions: next }, reason: audit })
      .then(() => done.push("إيقاف إرسال الرسائل لـ everyone@"))
      .catch((e) => failed.push(`قفل الرسائل: ${e.message}`));
  }
  if (opts.maxVerification && previous.verificationLevel < 4) {
    await discord(`/guilds/${guildId}`, { method: "PATCH", body: { verification_level: 4 }, reason: audit })
      .then(() => done.push("رفع مستوى التحقق للأعلى"))
      .catch((e) => failed.push(`مستوى التحقق: ${e.message}`));
  }
  if (opts.pauseInvites || opts.pauseDMs) {
    const until = new Date(Date.now() + 24 * 3600_000).toISOString();
    await discord(`/guilds/${guildId}/incident-actions`, {
      method: "PUT",
      body: { invites_disabled_until: opts.pauseInvites ? until : null, dms_disabled_until: opts.pauseDMs ? until : null },
      reason: audit,
    })
      .then(() => done.push(opts.pauseInvites ? "إيقاف الدعوات (24 ساعة كحد أقصى)" : "إيقاف الرسائل الخاصة"))
      .catch((e) => failed.push(`إيقاف الدعوات: ${e.message}`));
  }

  await db.emergencyState.upsert({
    where: { guildId },
    create: { guildId, active: true, previous, options: opts, reason: reason ?? null, startedById: by.id, startedBy: by.name },
    update: { active: true, previous, options: opts, reason: reason ?? null, startedById: by.id, startedBy: by.name, startedAt: new Date() },
  });
  return { done, failed };
}

export async function deactivateEmergency(db: PrismaClient, guildId: string, by: By) {
  const st = await db.emergencyState.findUnique({ where: { guildId } });
  if (!st?.active) throw new Error("وضع الطوارئ غير مفعّل");
  const prev = st.previous as unknown as Previous;
  const opts = st.options as unknown as EmergencyOptions;
  const audit = `[NEXUS ADMIN • ${by.name}] إنهاء وضع الطوارئ`;
  const done: string[] = [];
  const failed: string[] = [];

  if (opts.lockMessages) {
    // نعيد فقط الصلاحيات التي سحبناها، مع الإبقاء على أي تعديل آخر حصل أثناء الطوارئ
    const guild = await discord<DGuild>(`/guilds/${guildId}`);
    const now = BigInt(guild.roles.find((r) => r.id === guildId)?.permissions ?? "0");
    const restored = (now | (BigInt(prev.everyonePerms) & LOCK_BITS)).toString();
    await discord(`/guilds/${guildId}/roles/${guildId}`, { method: "PATCH", body: { permissions: restored }, reason: audit })
      .then(() => done.push("إعادة إرسال الرسائل"))
      .catch((e) => failed.push(`الرسائل: ${e.message}`));
  }
  if (opts.maxVerification) {
    await discord(`/guilds/${guildId}`, { method: "PATCH", body: { verification_level: prev.verificationLevel }, reason: audit })
      .then(() => done.push("إعادة مستوى التحقق السابق"))
      .catch((e) => failed.push(`مستوى التحقق: ${e.message}`));
  }
  if (opts.pauseInvites || opts.pauseDMs) {
    await discord(`/guilds/${guildId}/incident-actions`, { method: "PUT", body: { invites_disabled_until: null, dms_disabled_until: null }, reason: audit })
      .then(() => done.push("إعادة تفعيل الدعوات"))
      .catch((e) => failed.push(`الدعوات: ${e.message}`));
  }
  await db.emergencyState.update({ where: { guildId }, data: { active: false } });
  return { done, failed };
}
