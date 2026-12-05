import "server-only";

/** إشعار البوت (نفس الجهاز) بحدث جديد أو بتغيير الإعدادات. لا يوقف العملية إذا كان البوت متوقفاً. */
export async function notifyBot(payload: unknown) {
  const port = process.env.BOT_WS_PORT ?? "4001";
  const host = process.env.BOT_INTERNAL_HOST ?? "127.0.0.1";
  try {
    await fetch(`http://${host}:${port}/internal/notify`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-internal-secret": process.env.INTERNAL_SECRET ?? "" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(1500),
      cache: "no-store",
    });
  } catch {
    /* البوت غير متصل — الحدث محفوظ في قاعدة البيانات على أي حال */
  }
}

/** هل البوت شغّال؟ */
export async function botHealth(): Promise<{ online: boolean; tag?: string; ping?: number; guilds?: number }> {
  const port = process.env.BOT_WS_PORT ?? "4001";
  const host = process.env.BOT_INTERNAL_HOST ?? "127.0.0.1";
  try {
    const r = await fetch(`http://${host}:${port}/internal/health`, {
      headers: { "x-internal-secret": process.env.INTERNAL_SECRET ?? "" },
      signal: AbortSignal.timeout(1500),
      cache: "no-store",
    });
    if (!r.ok) return { online: false };
    return { online: true, ...(await r.json()) };
  } catch {
    return { online: false };
  }
}

/** الموجودون في الرومات الصوتية (من ذاكرة البوت) */
export async function botVoice(guildId: string): Promise<Record<string, { id: string; name: string; avatar: string | null; mute: boolean; deaf: boolean; streaming: boolean }[]> | null> {
  const port = process.env.BOT_WS_PORT ?? "4001";
  const host = process.env.BOT_INTERNAL_HOST ?? "127.0.0.1";
  try {
    const r = await fetch(`http://${host}:${port}/internal/voice?guildId=${encodeURIComponent(guildId)}`, {
      headers: { "x-internal-secret": process.env.INTERNAL_SECRET ?? "" },
      signal: AbortSignal.timeout(1500),
      cache: "no-store",
    });
    if (!r.ok) return null;
    return ((await r.json()) as { voice: Record<string, never[]> }).voice;
  } catch {
    return null;
  }
}

/** عدد أعضاء رتبة (من ذاكرة البوت) */
export async function botRoleCount(guildId: string, roleId: string): Promise<number | null> {
  const port = process.env.BOT_WS_PORT ?? "4001";
  const host = process.env.BOT_INTERNAL_HOST ?? "127.0.0.1";
  try {
    const r = await fetch(`http://${host}:${port}/internal/rolecount?guildId=${encodeURIComponent(guildId)}&roleId=${encodeURIComponent(roleId)}`, {
      headers: { "x-internal-secret": process.env.INTERNAL_SECRET ?? "" },
      signal: AbortSignal.timeout(1500),
      cache: "no-store",
    });
    if (!r.ok) return null;
    return ((await r.json()) as { count: number | null }).count;
  } catch {
    return null;
  }
}
