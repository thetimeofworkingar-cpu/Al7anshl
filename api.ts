"use client";

/** طلب للـ API الداخلي — يرمي خطأً برسالة عربية واضحة عند الفشل */
export async function api<T = unknown>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(path, {
    method: opts.method ?? "GET",
    headers: opts.body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) {
    window.location.href = "/login";
    throw new Error("انتهت الجلسة");
  }
  if (!res.ok) throw new Error((data as { error?: string }).error || "فشلت العملية");
  return data as T;
}

export const fmtDate = (d: string | Date | null | undefined, withTime = false) =>
  d
    ? new Date(d).toLocaleString("ar", {
        year: "numeric", month: "short", day: "numeric",
        ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
      })
    : "—";

export function timeAgo(d: string | Date) {
  const s = Math.floor((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return "الآن";
  if (s < 3600) return `قبل ${Math.floor(s / 60)} د`;
  if (s < 86400) return `قبل ${Math.floor(s / 3600)} س`;
  return `قبل ${Math.floor(s / 86400)} يوم`;
}

export const avatar = (id: string, hash: string | null, size = 64) =>
  hash
    ? `https://cdn.discordapp.com/avatars/${id}/${hash}.png?size=${size}`
    : `https://cdn.discordapp.com/embed/avatars/${Number((BigInt(id) >> 22n) % 6n)}.png`;

export const hexColor = (n: number) => (n ? `#${n.toString(16).padStart(6, "0")}` : "#99aab5");
