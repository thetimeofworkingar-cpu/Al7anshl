import "server-only";
import { ApiError, P, type SessionGuild } from "./auth";

export type RoleInput = { name?: string; color?: number; hoist?: boolean; mentionable?: boolean; permissions?: string };

/** لا يمكن للمشرف منح صلاحيات لا يملكها هو */
export function assertPermsSubset(g: SessionGuild, perms: string | undefined) {
  if (!perms || g.owner) return;
  const mine = BigInt(g.permissions);
  if ((mine & P.ADMINISTRATOR) === P.ADMINISTRATOR) return;
  const want = BigInt(perms);
  if ((want & ~mine) !== 0n) throw new ApiError(403, "لا يمكنك منح صلاحيات لا تملكها أنت");
}

export function cleanRole(b: RoleInput) {
  const out: RoleInput = {};
  if (b.name !== undefined) {
    const n = String(b.name).trim();
    if (!n || n.length > 100) throw new ApiError(400, "اسم الرتبة يجب أن يكون بين 1 و100 حرف");
    out.name = n;
  }
  if (b.color !== undefined) out.color = Math.max(0, Math.min(0xffffff, Number(b.color) || 0));
  if (b.hoist !== undefined) out.hoist = !!b.hoist;
  if (b.mentionable !== undefined) out.mentionable = !!b.mentionable;
  if (b.permissions !== undefined) {
    if (!/^\d+$/.test(String(b.permissions))) throw new ApiError(400, "صلاحيات غير صالحة");
    out.permissions = String(b.permissions);
  }
  return out;
}

