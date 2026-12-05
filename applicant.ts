import "server-only";
import { cookies } from "next/headers";
import { createHmac, timingSafeEqual } from "node:crypto";

/** جلسة المتقدم للعصابة — منفصلة تماماً عن جلسة الإدارة (كوكي موقّع، بدون صلاحيات) */
export const APPLICANT_COOKIE = "nx_applicant";
export type Applicant = { id: string; username: string; avatar: string | null; createdAt: number };
const DAYS = 7;

const key = () => {
  const s = process.env.INTERNAL_SECRET;
  if (!s || s.length < 32) throw new Error("INTERNAL_SECRET غير مضبوط");
  return s + ":applicant";
};

export function signApplicant(a: Omit<Applicant, "createdAt">) {
  const payload = Buffer.from(JSON.stringify({ ...a, createdAt: Date.now(), exp: Date.now() + DAYS * 86400000 })).toString("base64url");
  const sig = createHmac("sha256", key()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function getApplicant(): Applicant | null {
  const raw = cookies().get(APPLICANT_COOKIE)?.value;
  if (!raw) return null;
  const [payload, sig] = raw.split(".");
  if (!payload || !sig) return null;
  const expected = createHmac("sha256", key()).update(payload).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString()) as Applicant & { exp: number };
    if (data.exp < Date.now()) return null;
    return { id: data.id, username: data.username, avatar: data.avatar, createdAt: data.createdAt };
  } catch {
    return null;
  }
}

export const applicantCookieOpts = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  maxAge: DAYS * 86400,
  path: "/",
};
