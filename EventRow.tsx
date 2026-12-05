"use client";
import { eventLabel, eventTone, SOURCE_LABELS } from "@/lib/events";
import { Badge } from "./ui";
import { fmtDate, timeAgo } from "./api";

export type Ev = {
  id: number;
  type: string;
  source: string;
  actorId: string | null;
  actorName: string | null;
  targetId: string | null;
  targetName: string | null;
  channelId: string | null;
  details: Record<string, unknown> | null;
  createdAt: string;
};

const DOT = { ok: "bg-ok", danger: "bg-danger", warn: "bg-warn", info: "bg-accent2" };

function summary(e: Ev) {
  const d = e.details ?? {};
  const s = (k: string) => (d[k] === undefined || d[k] === null ? null : String(d[k]));
  switch (e.type) {
    case "message_delete": return s("content");
    case "message_update": return s("before") && `${s("before")} ← ${s("after")}`;
    case "member_role_add":
    case "member_role_remove": return s("roleName");
    case "member_join": return d.accountAgeDays !== undefined ? `عمر الحساب: ${s("accountAgeDays")} يوم` : null;
    case "protection_trigger":
    case "nuke_detected": return [s("module"), s("action")].filter(Boolean).join(" • ");
    case "raid_detected": return `${s("count")} حساب خلال ${s("seconds")} ثانية`;
    case "voice_join":
    case "voice_leave": return s("channelName");
    case "voice_move": return `${s("from")} ← ${s("to")}`;
    default: return s("reason");
  }
}

export function EventRow({ e, compact }: { e: Ev; compact?: boolean }) {
  const tone = eventTone(e.type);
  const sum = summary(e);
  return (
    <div className="flex items-start gap-3 rounded-xl px-2 py-2 transition hover:bg-line/5">
      <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${DOT[tone]}`} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <span className="font-semibold">{eventLabel(e.type)}</span>
          {e.targetName && <span className="text-muted">— {e.targetName}</span>}
          {!compact && <Badge tone={e.source === "protection" ? "danger" : e.source === "panel" ? "info" : "muted"}>{SOURCE_LABELS[e.source] ?? e.source}</Badge>}
        </div>
        {(e.actorName || sum) && (
          <div className="mt-0.5 truncate text-xs text-muted">
            {e.actorName && <>بواسطة {e.actorName}</>}
            {e.actorName && sum && " • "}
            {sum}
          </div>
        )}
      </div>
      <span className="shrink-0 text-[11px] text-muted" title={fmtDate(e.createdAt, true)}>{timeAgo(e.createdAt)}</span>
    </div>
  );
}
