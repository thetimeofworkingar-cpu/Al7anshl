// توقيع تذاكر قصيرة العمر للاتصال المباشر (WebSocket) بين اللوحة والبوت.
// هذا الملف لا يعتمد على Next.js لأن البوت يستورده أيضاً.
import { createHmac, timingSafeEqual } from "node:crypto";

function secret() {
  const s = process.env.INTERNAL_SECRET;
  if (!s || s.length < 32) throw new Error("INTERNAL_SECRET غير مضبوط أو قصير جداً (32 حرفاً على الأقل)");
  return s;
}

export function signTicket(guildId: string, userId: string, ttlSec = 60): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSec;
  const payload = `${guildId}.${userId}.${exp}`;
  const sig = createHmac("sha256", secret()).update(payload).digest("base64url");
  return `${Buffer.from(payload).toString("base64url")}.${sig}`;
}

export function verifyTicket(ticket: string): { guildId: string; userId: string } | null {
  const [p, sig] = ticket.split(".");
  if (!p || !sig) return null;
  const payload = Buffer.from(p, "base64url").toString();
  const expected = createHmac("sha256", secret()).update(payload).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  const [guildId, userId, exp] = payload.split(".");
  if (!guildId || !userId || Number(exp) < Date.now() / 1000) return null;
  return { guildId, userId };
}
