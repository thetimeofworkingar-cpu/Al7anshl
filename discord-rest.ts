const API = "https://discord.com/api/v10";

export class DiscordError extends Error {
  constructor(public status: number, public code: number | undefined, message: string) {
    super(message);
  }
}

const ARABIC_ERRORS: Record<number, string> = {
  10003: "الروم غير موجود",
  10004: "السيرفر غير موجود أو البوت ليس داخله",
  10007: "العضو غير موجود في السيرفر",
  10011: "الرتبة غير موجودة",
  10013: "المستخدم غير موجود",
  10026: "هذا العضو غير محظور",
  50001: "البوت لا يملك وصولاً لهذا المورد",
  50013: "البوت لا يملك الصلاحية الكافية، أو رتبته أقل من رتبة الهدف",
  50035: "البيانات المرسلة غير صالحة",
  30005: "تم الوصول للحد الأقصى لعدد الرتب",
  30013: "تم الوصول للحد الأقصى لعدد الرومات",
};

type Opts = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  reason?: string;
  query?: Record<string, string | number | boolean | undefined>;
  /** استخدم توكن المستخدم (OAuth) بدلاً من توكن البوت */
  bearer?: string;
};

export async function discord<T = unknown>(path: string, opts: Opts = {}, attempt = 0): Promise<T> {
  const token = process.env.DISCORD_BOT_TOKEN;
  if (!opts.bearer && !token) throw new DiscordError(500, undefined, "DISCORD_BOT_TOKEN غير مضبوط في ملف .env");

  const url = new URL(API + path);
  for (const [k, val] of Object.entries(opts.query ?? {})) if (val !== undefined) url.searchParams.set(k, String(val));

  const headers: Record<string, string> = {
    Authorization: opts.bearer ? `Bearer ${opts.bearer}` : `Bot ${token}`,
    "User-Agent": "NexusAdmin (https://localhost, 0.4)",
  };
  if (opts.body !== undefined) headers["Content-Type"] = "application/json";
  if (opts.reason) headers["X-Audit-Log-Reason"] = encodeURIComponent(opts.reason.slice(0, 500));

  const res = await fetch(url, {
    method: opts.method ?? "GET",
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    cache: "no-store",
  });

  if (res.status === 429 && attempt < 2) {
    const data = (await res.json().catch(() => ({}))) as { retry_after?: number };
    const wait = Math.min((data.retry_after ?? 1) * 1000, 8000);
    await new Promise((r) => setTimeout(r, wait));
    return discord<T>(path, opts, attempt + 1);
  }

  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const code = (data as { code?: number } | null)?.code;
    const msg = (code && ARABIC_ERRORS[code]) || (data as { message?: string } | null)?.message || `خطأ من Discord (${res.status})`;
    throw new DiscordError(res.status, code, msg);
  }
  return data as T;
}

// ---------- أنواع مختصرة ----------
export type DUser = { id: string; username: string; global_name: string | null; avatar: string | null; bot?: boolean };
export type DMember = {
  user: DUser;
  nick: string | null;
  avatar: string | null;
  roles: string[];
  joined_at: string;
  communication_disabled_until?: string | null;
  pending?: boolean;
};
export type DRole = {
  id: string;
  name: string;
  color: number;
  hoist: boolean;
  position: number;
  permissions: string;
  managed: boolean;
  mentionable: boolean;
};
export type DChannel = {
  id: string;
  type: number;
  name: string;
  position: number;
  parent_id: string | null;
  topic?: string | null;
  nsfw?: boolean;
  user_limit?: number;
  rate_limit_per_user?: number;
  permission_overwrites?: { id: string; type: 0 | 1; allow: string; deny: string }[];
};
export type DGuild = {
  id: string;
  name: string;
  icon: string | null;
  owner_id: string;
  roles: DRole[];
  approximate_member_count?: number;
  approximate_presence_count?: number;
  premium_subscription_count?: number;
  premium_tier?: number;
  verification_level?: number;
};

export const avatarUrl = (u: { id: string; avatar: string | null }, size = 64) =>
  u.avatar
    ? `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.png?size=${size}`
    : `https://cdn.discordapp.com/embed/avatars/${Number((BigInt(u.id) >> 22n) % 6n)}.png`;

export const guildIconUrl = (g: { id: string; icon: string | null }, size = 128) =>
  g.icon ? `https://cdn.discordapp.com/icons/${g.id}/${g.icon}.png?size=${size}` : null;

/** تاريخ إنشاء حساب Discord من الـ Snowflake */
export const snowflakeDate = (id: string) => new Date(Number((BigInt(id) >> 22n) + 1420070400000n));
