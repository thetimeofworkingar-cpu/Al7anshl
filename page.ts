import "server-only";
import { requirePageGuild } from "./auth";
import type { PanelPerm } from "@/core/access";

/** يتحقق من صلاحية الصفحة ويعيد بيانات المستخدم */
export async function pageAccess(guildId: string, perm?: PanelPerm) {
  const r = await requirePageGuild(guildId);
  return { ...r, allowed: !perm || r.access.perms.includes(perm) };
}
