// صلاحيات Discord (bit flags)
export const P = {
  KICK_MEMBERS: 1n << 1n,
  BAN_MEMBERS: 1n << 2n,
  ADMINISTRATOR: 1n << 3n,
  MANAGE_CHANNELS: 1n << 4n,
  MANAGE_GUILD: 1n << 5n,
  VIEW_AUDIT_LOG: 1n << 7n,
  MANAGE_MESSAGES: 1n << 13n,
  MENTION_EVERYONE: 1n << 17n,
  MANAGE_NICKNAMES: 1n << 27n,
  MANAGE_ROLES: 1n << 28n,
  MANAGE_WEBHOOKS: 1n << 29n,
  MODERATE_MEMBERS: 1n << 40n,
} as const;

export type PermKey = keyof typeof P;

export function hasPerm(perms: string | bigint, flag: bigint): boolean {
  const p = typeof perms === "bigint" ? perms : BigInt(perms || "0");
  if ((p & P.ADMINISTRATOR) === P.ADMINISTRATOR) return true;
  return (p & flag) === flag;
}

/** قائمة الصلاحيات المعروضة في محرر الرتب */
export const PERMISSION_LABELS: { key: string; bit: bigint; label: string; danger?: boolean }[] = [
  { key: "ADMINISTRATOR", bit: 1n << 3n, label: "مسؤول (كل الصلاحيات)", danger: true },
  { key: "MANAGE_GUILD", bit: 1n << 5n, label: "إدارة السيرفر", danger: true },
  { key: "MANAGE_ROLES", bit: 1n << 28n, label: "إدارة الرتب", danger: true },
  { key: "MANAGE_CHANNELS", bit: 1n << 4n, label: "إدارة الرومات", danger: true },
  { key: "MANAGE_WEBHOOKS", bit: 1n << 29n, label: "إدارة الويب هوك", danger: true },
  { key: "BAN_MEMBERS", bit: 1n << 2n, label: "حظر الأعضاء", danger: true },
  { key: "KICK_MEMBERS", bit: 1n << 1n, label: "طرد الأعضاء", danger: true },
  { key: "MODERATE_MEMBERS", bit: 1n << 40n, label: "إسكات الأعضاء (Timeout)" },
  { key: "VIEW_AUDIT_LOG", bit: 1n << 7n, label: "عرض سجل التدقيق" },
  { key: "MANAGE_MESSAGES", bit: 1n << 13n, label: "إدارة الرسائل" },
  { key: "MANAGE_NICKNAMES", bit: 1n << 27n, label: "إدارة الألقاب" },
  { key: "MENTION_EVERYONE", bit: 1n << 17n, label: "منشن everyone و here", danger: true },
  { key: "VIEW_CHANNEL", bit: 1n << 10n, label: "عرض الرومات" },
  { key: "SEND_MESSAGES", bit: 1n << 11n, label: "إرسال الرسائل" },
  { key: "EMBED_LINKS", bit: 1n << 14n, label: "تضمين الروابط" },
  { key: "ATTACH_FILES", bit: 1n << 15n, label: "إرفاق الملفات" },
  { key: "ADD_REACTIONS", bit: 1n << 6n, label: "إضافة التفاعلات" },
  { key: "CREATE_INSTANT_INVITE", bit: 1n << 0n, label: "إنشاء دعوات" },
  { key: "CHANGE_NICKNAME", bit: 1n << 26n, label: "تغيير اللقب الشخصي" },
  { key: "CONNECT", bit: 1n << 20n, label: "الاتصال بالصوتي" },
  { key: "SPEAK", bit: 1n << 21n, label: "التحدث في الصوتي" },
  { key: "MUTE_MEMBERS", bit: 1n << 22n, label: "كتم الأعضاء صوتياً" },
  { key: "MOVE_MEMBERS", bit: 1n << 24n, label: "نقل الأعضاء صوتياً" },
];
