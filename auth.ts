import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import type { Session } from "@prisma/client";
import { db } from "./db";
import { discord, DiscordError, type DGuild, type DMember } from "./discord";
import { P } from "./permissions";
import { randomToken } from "./password";
import { ALL_PERMS, type PanelPerm } from "@/core/access";

export const COOKIE = "nx_session";
const SESSION_HOURS = 12;

export type SessionGuild = { id: string; name: string; icon: string | null; owner: boolean; permissions: string; botIn: boolean };

export async function createSession(data: { userId: string; username: string; avatar: string | null; guilds: SessionGuild[] }) {
  const id = randomToken(32);
  const h = headers();
  await db.session.create({
    data: {
      id,
      ...data,
      guilds: data.guilds,
      ip: h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
      userAgent: h.get("user-agent")?.slice(0, 300) ?? null,
      expiresAt: new Date(Date.now() + SESSION_HOURS * 3600_000),
    },
  });
  return id;
}

export async function getSession(): Promise<Session | null> {
  const id = cookies().get(COOKIE)?.value;
  if (!id) return null;
  const s = await db.session.findUnique({ where: { id } });
  if (!s) return null;
  if (s.expiresAt < new Date()) {
    await db.session.delete({ where: { id } }).catch(() => {});
    return null;
  }
  if (Date.now() - s.lastSeenAt.getTime() > 60_000) {
    await db.session.update({ where: { id }, data: { lastSeenAt: new Date() } }).catch(() => {});
  }
  return s;
}

export const sessionGuilds = (s: Session) => s.guilds as unknown as SessionGuild[];

// ---------------- صلاحيات اللوحة (موافقة المالك) ----------------
export const isAppOwner = (userId: string) => !!process.env.OWNER_DISCORD_ID && userId === process.env.OWNER_DISCORD_ID;

export type Access = { owner: boolean; status: "approved" | "pending" | "blocked" | "unknown"; perms: PanelPerm[] };

export async function getAccess(userId: string): Promise<Access> {
  if (isAppOwner(userId)) return { owner: true, status: "approved", perms: [...ALL_PERMS] };
  const u = await db.panelUser.findUnique({ where: { discordId: userId } });
  if (!u) return { owner: false, status: "unknown", perms: [] };
  return { owner: false, status: u.status as Access["status"], perms: u.status === "approved" ? (u.perms as PanelPerm[]) : [] };
}

/** للصفحات: يتطلب جلسة + موافقة المالك + كلمة مرور اللوحة */
export async function requirePageSession() {
  const s = await getSession();
  if (!s) redirect("/login");
  const access = await getAccess(s.userId);
  if (access.status !== "approved") redirect("/pending");
  if (!s.unlocked) redirect("/unlock");
  return { session: s, access };
}

export async function requirePageGuild(guildId: string) {
  const { session, access } = await requirePageSession();
  const g = sessionGuilds(session).find((x) => x.id === guildId);
  if (!g || !g.botIn) redirect("/servers");
  return { session, guild: access.owner ? { ...g, owner: true } : g, access };
}

// ---------------- API ----------------
export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

// تحويل صلاحية Discord المطلوبة إلى صلاحية اللوحة المقابلة
const PERM_MAP: [bigint, PanelPerm][] = [
  [P.KICK_MEMBERS, "moderate"],
  [P.BAN_MEMBERS, "moderate"],
  [P.MODERATE_MEMBERS, "moderate"],
  [P.MANAGE_NICKNAMES, "moderate"],
  [P.MANAGE_ROLES, "roles"],
  [P.MANAGE_CHANNELS, "channels"],
  [P.MANAGE_GUILD, "settings"],
];

const PERM_ERR: Record<PanelPerm, string> = {
  dashboard: "لا تملك صلاحية عرض لوحة التحكم",
  members: "لا تملك صلاحية عرض الأعضاء",
  moderate: "لا تملك صلاحية معاقبة الأعضاء",
  roles: "لا تملك صلاحية إدارة الرتب",
  channels: "لا تملك صلاحية إدارة الرومات",
  logs: "لا تملك صلاحية مراجعة السجلات",
  protection: "لا تملك صلاحية إدارة الحماية",
  emergency: "لا تملك صلاحية وضع الطوارئ",
  settings: "لا تملك صلاحية إعدادات السيرفر",
  applications: "لا تملك صلاحية مراجعة التقديمات",
  site: "لا تملك صلاحية تعديل صفحة العصابة",
};

/** جلسة صالحة + موافقة المالك + كلمة المرور (بدون سيرفر محدد) */
export async function apiSession() {
  const s = await getSession();
  if (!s) throw new ApiError(401, "يجب تسجيل الدخول");
  const access = await getAccess(s.userId);
  if (access.status !== "approved") throw new ApiError(403, "حسابك بانتظار موافقة مالك التطبيق");
  if (!s.unlocked) throw new ApiError(401, "يجب إدخال كلمة مرور اللوحة");
  return { session: s, access };
}

/** يتحقق من الجلسة ومن الصلاحية التي منحها المالك لهذا المستخدم */
export async function apiGuard(guildId: string, perm?: bigint | PanelPerm) {
  const { session: s, access } = await apiSession();
  const found = sessionGuilds(s).find((x) => x.id === guildId);
  if (!found) throw new ApiError(403, "لا تملك وصولاً لهذا السيرفر");
  if (!found.botIn) throw new ApiError(400, "البوت غير موجود في هذا السيرفر");
  const need: PanelPerm | undefined = typeof perm === "bigint" ? PERM_MAP.find(([b]) => b === perm)?.[1] ?? "settings" : perm;
  if (need && !access.perms.includes(need)) throw new ApiError(403, PERM_ERR[need]);
  // مالك التطبيق يُعامل كمالك للسيرفر داخل اللوحة
  const guild = access.owner ? { ...found, owner: true } : found;
  return { session: s, guild, access };
}

export async function apiOwner() {
  const r = await apiSession();
  if (!r.access.owner) throw new ApiError(403, "هذه الصفحة لمالك التطبيق فقط");
  return r;
}

export function handle<Ctx>(fn: (req: Request, ctx: Ctx) => Promise<Response>) {
  return async (req: Request, ctx: Ctx) => {
    try {
      if (req.method !== "GET") {
        // حماية CSRF: الطلبات المعدِّلة يجب أن تأتي من نفس الموقع
        const origin = req.headers.get("origin");
        const app = process.env.APP_URL;
        if (origin && app && new URL(app).origin !== origin) throw new ApiError(403, "طلب من مصدر غير موثوق");
      }
      return await fn(req, ctx);
    } catch (e) {
      if (e instanceof ApiError) return NextResponse.json({ error: e.message }, { status: e.status });
      if (e instanceof DiscordError) return NextResponse.json({ error: e.message, code: e.code }, { status: e.status >= 500 ? 502 : e.status });
      console.error("[API]", e);
      return NextResponse.json({ error: "حدث خطأ غير متوقع في الخادم" }, { status: 500 });
    }
  };
}

// ---------------- التسلسل الهرمي للرتب ----------------
async function highestPosition(guild: DGuild, member: DMember) {
  const pos = new Map(guild.roles.map((r) => [r.id, r.position]));
  return Math.max(0, ...member.roles.map((r) => pos.get(r) ?? 0));
}

/** يمنع المشرف من معاقبة شخص رتبته مساوية أو أعلى منه (كما يفعل Discord) */
export async function assertCanActOn(guildId: string, actorId: string, targetId: string) {
  if (actorId === targetId) throw new ApiError(400, "لا يمكنك تنفيذ هذه العملية على نفسك");
  const guild = await discord<DGuild>(`/guilds/${guildId}`);
  if (targetId === guild.owner_id) throw new ApiError(403, "لا يمكن تنفيذ إجراء على مالك السيرفر");
  const [actor, target] = await Promise.all([
    actorId === guild.owner_id ? Promise.resolve(null) : discord<DMember>(`/guilds/${guildId}/members/${actorId}`),
    discord<DMember>(`/guilds/${guildId}/members/${targetId}`).catch((e) => {
      if (e instanceof DiscordError && e.code === 10007) return null; // ليس عضواً (مثلاً حظر مستخدم خارج السيرفر)
      throw e;
    }),
  ]);
  if (actor && target && (await highestPosition(guild, actor)) <= (await highestPosition(guild, target)))
    throw new ApiError(403, "رتبة هذا العضو مساوية لرتبتك أو أعلى منها");
  return { guild, target };
}

/** يمنع التعامل مع رتبة أعلى أو مساوية لأعلى رتبة يملكها المشرف */
export async function assertRoleBelowActor(guildId: string, actorId: string, roleId: string) {
  const guild = await discord<DGuild>(`/guilds/${guildId}`);
  if (actorId === guild.owner_id) return guild;
  const role = guild.roles.find((r) => r.id === roleId);
  if (!role) throw new ApiError(404, "الرتبة غير موجودة");
  const actor = await discord<DMember>(`/guilds/${guildId}/members/${actorId}`);
  if ((await highestPosition(guild, actor)) <= role.position) throw new ApiError(403, "هذه الرتبة أعلى من رتبتك أو مساوية لها");
  return guild;
}

export const auditReason = (s: Session, reason?: string | null) =>
  `[NEXUS ADMIN • ${s.username}] ${reason?.trim() || "بدون سبب"}`;

export { P };
