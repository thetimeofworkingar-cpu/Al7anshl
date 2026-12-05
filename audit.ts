import "server-only";
import type { Session } from "@prisma/client";
import { db } from "./db";
import { notifyBot } from "./botlink";

/** تسجيل كل عملية إدارية تتم من اللوحة */
export async function logPanel(
  s: Session,
  guildId: string,
  type: string,
  target?: { id?: string; name?: string },
  details?: Record<string, unknown>,
) {
  const ev = await db.eventLog
    .create({
      data: {
        guildId,
        type,
        source: "panel",
        actorId: s.userId,
        actorName: s.username,
        targetId: target?.id,
        targetName: target?.name,
        details: (details ?? undefined) as object | undefined,
      },
    })
    .catch((e) => {
      console.error("[audit]", e);
      return null;
    });
  // البوت يبث الحدث مباشرة للوحة ويرسله لقناة التقارير في Discord
  if (ev) notifyBot({ type: "event", event: ev });
}

/** تسجيل حدث عام (مثل التقديمات من الموقع) وبثه مباشرة */
export async function logEvent(data: {
  guildId: string;
  type: string;
  source: string;
  actorId?: string | null;
  actorName?: string | null;
  targetId?: string | null;
  targetName?: string | null;
  details?: Record<string, unknown>;
}) {
  const ev = await db.eventLog
    .create({ data: { ...data, details: (data.details ?? undefined) as object | undefined } })
    .catch((e) => {
      console.error("[audit]", e);
      return null;
    });
  if (ev) notifyBot({ type: "event", event: ev });
  return ev;
}

export async function readJson<T>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    return {} as T;
  }
}
