import { EmbedBuilder, type Client, type TextBasedChannel } from "discord.js";
import type { EventLog } from "@prisma/client";
import { db } from "./db";
import { getConfig } from "./config";
import { broadcast } from "./server";
import { SOURCE_LABELS, eventLabel, eventTone } from "../src/lib/events";

export type NewEvent = {
  guildId: string;
  type: string;
  source?: "discord" | "panel" | "protection";
  actorId?: string | null;
  actorName?: string | null;
  targetId?: string | null;
  targetName?: string | null;
  channelId?: string | null;
  details?: Record<string, unknown>;
};

let client: Client | null = null;
export const bindRecorder = (c: Client) => (client = c);

/** يحفظ الحدث في قاعدة البيانات، يبثه مباشرة للوحة، ويرسله لقناة التقارير */
export async function record(e: NewEvent) {
  try {
    const ev = await db.eventLog.create({
      data: {
        guildId: e.guildId,
        type: e.type,
        source: e.source ?? "discord",
        actorId: e.actorId ?? null,
        actorName: e.actorName ?? null,
        targetId: e.targetId ?? null,
        targetName: e.targetName ?? null,
        channelId: e.channelId ?? null,
        details: (e.details ?? undefined) as object | undefined,
      },
    });
    publish(ev);
    return ev;
  } catch (err) {
    console.error("[record]", err);
    return null;
  }
}

/** بث حدث محفوظ مسبقاً (مثل أحداث اللوحة) */
export function publish(ev: EventLog) {
  broadcast(ev.guildId, { type: "event", event: ev });
  void queueReport(ev);
}

// ---------------- قناة التقارير في Discord ----------------
const COLORS = { ok: 0x22c55e, danger: 0xef4444, warn: 0xeab308, info: 0x60a5fa };
const queues = new Map<string, EmbedBuilder[]>();

function fmtValue(v: unknown): string {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "object") {
    const o = v as Record<string, unknown>;
    if ("from" in o || "to" in o) return `${fmtValue(o.from)} ← ${fmtValue(o.to)}`;
    return JSON.stringify(v).slice(0, 200);
  }
  return String(v).slice(0, 300);
}

const DETAIL_LABELS: Record<string, string> = {
  reason: "السبب", content: "المحتوى", before: "قبل", after: "بعد", module: "النظام", action: "الإجراء",
  minutes: "المدة (دقائق)", roleName: "الرتبة", accountAgeDays: "عمر الحساب (أيام)", channelName: "الروم",
  from: "من", to: "إلى", name: "الاسم", count: "العدد",
};

async function queueReport(ev: EventLog) {
  if (!client || ev.guildId === "panel") return;
  const cfg = await getConfig(ev.guildId);
  if (!cfg.logChannelId) return;
  if (cfg.logTypes.length && !cfg.logTypes.includes(ev.type)) return;

  const tone = eventTone(ev.type);
  const em = new EmbedBuilder()
    .setColor(COLORS[tone])
    .setTitle(eventLabel(ev.type))
    .setTimestamp(ev.createdAt)
    .setFooter({ text: `NEXUS ADMIN • ${SOURCE_LABELS[ev.source] ?? ev.source}` });
  const lines: string[] = [];
  if (ev.actorId) lines.push(`**المنفذ:** ${ev.actorName ?? ""} (<@${ev.actorId}>)`);
  if (ev.targetId || ev.targetName) lines.push(`**الهدف:** ${ev.targetName ?? ""}${ev.targetId ? ` \`${ev.targetId}\`` : ""}`);
  if (ev.channelId) lines.push(`**الروم:** <#${ev.channelId}>`);
  const d = (ev.details ?? {}) as Record<string, unknown>;
  for (const [k, v] of Object.entries(d).slice(0, 8)) lines.push(`**${DETAIL_LABELS[k] ?? k}:** ${fmtValue(v)}`);
  em.setDescription(lines.join("\n").slice(0, 4000) || "—");

  const q = queues.get(ev.guildId) ?? [];
  q.push(em);
  queues.set(ev.guildId, q);
}

/** يرسل التقارير على دفعات (10 في الرسالة) لتجنب حدود Discord */
export function startReportFlusher() {
  setInterval(async () => {
    if (!client) return;
    for (const [guildId, q] of queues) {
      if (!q.length) continue;
      const batch = q.splice(0, 10);
      const cfg = await getConfig(guildId);
      if (!cfg.logChannelId) continue;
      const ch = (await client.channels.fetch(cfg.logChannelId).catch(() => null)) as TextBasedChannel | null;
      if (ch && "send" in ch) await ch.send({ embeds: batch }).catch((e) => console.error("[report]", e.message));
    }
  }, 3000);
}
