import { db } from "./db";
import { mergeProtection, type ProtectionConfig } from "../src/core/protection";

type Cached = { protection: ProtectionConfig; logChannelId: string | null; logTypes: string[]; at: number };
const cache = new Map<string, Cached>();
const TTL = 60_000;

/** إعدادات السيرفر مع كاش لمدة دقيقة (ويُمسح فوراً عند الحفظ من اللوحة) */
export async function getConfig(guildId: string): Promise<Cached> {
  const c = cache.get(guildId);
  if (c && Date.now() - c.at < TTL) return c;
  const row = await db.guildConfig.findUnique({ where: { guildId } }).catch(() => null);
  const v: Cached = {
    protection: mergeProtection(row?.protection),
    logChannelId: row?.logChannelId ?? null,
    logTypes: row?.logTypes ?? [],
    at: Date.now(),
  };
  cache.set(guildId, v);
  return v;
}

export const invalidateConfig = (guildId: string) => cache.delete(guildId);
