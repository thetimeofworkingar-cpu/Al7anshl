// إعدادات نظام الحماية — مشتركة بين البوت واللوحة

export type Punish = "delete" | "warn" | "timeout" | "kick" | "ban";
export type NukePunish = "strip" | "kick" | "ban";

export type ProtectionConfig = {
  /** لا تُطبق الحماية على المسؤولين (Administrator / Manage Server) */
  ignoreAdmins: boolean;
  whitelistUsers: string[];
  whitelistRoles: string[];
  /** رومات لا تُطبق فيها حماية الرسائل */
  ignoredChannels: string[];

  antiSpam: { enabled: boolean; messages: number; seconds: number; duplicates: number; action: Punish; timeoutMinutes: number };
  antiMention: { enabled: boolean; maxMentions: number; blockEveryone: boolean; action: Punish; timeoutMinutes: number };
  antiLinks: { enabled: boolean; allowedDomains: string[]; action: Punish; timeoutMinutes: number };
  antiInvites: { enabled: boolean; action: Punish; timeoutMinutes: number };
  antiRaid: { enabled: boolean; joins: number; seconds: number; action: "none" | "kick" | "ban"; autoEmergency: boolean };
  newAccounts: { enabled: boolean; minAgeDays: number; action: "timeout" | "kick" | "ban"; timeoutMinutes: number };
  antiBots: { enabled: boolean; action: "kick" | "ban"; punishAdder: boolean };
  antiNuke: { enabled: boolean; channelDeletes: number; roleDeletes: number; bans: number; kicks: number; seconds: number; action: NukePunish };
  antiPermAbuse: { enabled: boolean; revert: boolean; action: NukePunish };
  antiWebhook: { enabled: boolean; action: NukePunish };
};

export const DEFAULT_PROTECTION: ProtectionConfig = {
  ignoreAdmins: true,
  whitelistUsers: [],
  whitelistRoles: [],
  ignoredChannels: [],
  antiSpam: { enabled: true, messages: 6, seconds: 5, duplicates: 4, action: "timeout", timeoutMinutes: 10 },
  antiMention: { enabled: true, maxMentions: 5, blockEveryone: true, action: "timeout", timeoutMinutes: 10 },
  antiLinks: { enabled: false, allowedDomains: ["youtube.com", "youtu.be", "tenor.com", "giphy.com"], action: "delete", timeoutMinutes: 5 },
  antiInvites: { enabled: true, action: "delete", timeoutMinutes: 5 },
  antiRaid: { enabled: true, joins: 10, seconds: 10, action: "kick", autoEmergency: false },
  newAccounts: { enabled: false, minAgeDays: 7, action: "kick", timeoutMinutes: 60 },
  antiBots: { enabled: true, action: "kick", punishAdder: false },
  antiNuke: { enabled: true, channelDeletes: 3, roleDeletes: 3, bans: 5, kicks: 5, seconds: 30, action: "strip" },
  antiPermAbuse: { enabled: true, revert: true, action: "strip" },
  antiWebhook: { enabled: false, action: "strip" },
};

/** يدمج الإعدادات المحفوظة مع الافتراضية (حتى لا تنكسر عند إضافة خيارات جديدة) */
export function mergeProtection(saved: unknown): ProtectionConfig {
  const s = (saved && typeof saved === "object" ? saved : {}) as Record<string, unknown>;
  const out = structuredClone(DEFAULT_PROTECTION) as unknown as Record<string, unknown>;
  for (const [k, def] of Object.entries(out)) {
    const v = s[k];
    if (v === undefined) continue;
    if (def && typeof def === "object" && !Array.isArray(def) && v && typeof v === "object") out[k] = { ...def, ...(v as object) };
    else if (typeof def === typeof v || (Array.isArray(def) && Array.isArray(v))) out[k] = v;
  }
  return out as unknown as ProtectionConfig;
}

export const PUNISH_LABELS: Record<string, string> = {
  none: "تنبيه فقط",
  delete: "حذف الرسالة",
  warn: "حذف + تحذير",
  timeout: "حذف + إسكات",
  kick: "طرد",
  ban: "حظر",
  strip: "سحب كل رتبه",
};

export const MODULES: { key: keyof ProtectionConfig; title: string; desc: string }[] = [
  { key: "antiSpam", title: "الحماية من السبام", desc: "رسائل كثيرة بوقت قصير أو رسائل مكررة" },
  { key: "antiMention", title: "المنشن الجماعي", desc: "منشن عدد كبير من الأعضاء أو everyone و here" },
  { key: "antiLinks", title: "الحماية من الروابط", desc: "حذف أي رابط غير موجود في القائمة المسموحة" },
  { key: "antiInvites", title: "روابط الدعوات", desc: "منع نشر روابط دعوة لسيرفرات Discord أخرى" },
  { key: "antiRaid", title: "الحماية من RAID", desc: "دخول جماعي لعدد كبير من الحسابات بوقت قصير" },
  { key: "newAccounts", title: "الحسابات الجديدة", desc: "التعامل مع الحسابات التي عمرها أقل من المدة المحددة" },
  { key: "antiBots", title: "البوتات المشبوهة", desc: "طرد أي بوت يضيفه شخص غير موثوق" },
  { key: "antiNuke", title: "الحماية من التخريب", desc: "حذف رومات أو رتب أو حظر جماعي من شخص واحد" },
  { key: "antiPermAbuse", title: "التلاعب بالصلاحيات", desc: "إعطاء رتبة صلاحيات خطيرة من شخص غير موثوق" },
  { key: "antiWebhook", title: "إساءة استخدام Webhook", desc: "حذف أي Webhook ينشئه شخص غير موثوق" },
];

// ---------- وضع الطوارئ ----------
export type EmergencyOptions = { lockMessages: boolean; pauseInvites: boolean; maxVerification: boolean; pauseDMs: boolean };
export const DEFAULT_EMERGENCY: EmergencyOptions = { lockMessages: true, pauseInvites: true, maxVerification: true, pauseDMs: false };
