"use client";
import { useEffect, useState } from "react";
import { Settings as Gear, Palette, Send, KeyRound, Save, MonitorDown } from "lucide-react";
import { api } from "../api";
import { Card, PageHeader, Spinner } from "../ui";
import { useToast } from "../Toast";
import { ThemeEditor } from "../Theme";
import { EVENT_LABELS } from "@/lib/events";

type Channel = { id: string; name: string; type: number };

export default function Settings({ guildId, canSettings, owner }: { guildId: string; canSettings: boolean; owner: boolean }) {
  return (
    <div className="space-y-5">
      <PageHeader title="الإعدادات والمظهر" desc="خصّص شكل اللوحة وإعدادات التقارير" icon={Gear} />
      <div className="grid gap-5 xl:grid-cols-2">
        <Card title="المظهر والألوان" icon={Palette}><ThemeEditor /></Card>
        <div className="space-y-5">
          {canSettings && <ReportSettings guildId={guildId} />}
          {owner && <PasswordCard />}
          <InstallCard />
        </div>
      </div>
    </div>
  );
}

function ReportSettings({ guildId }: { guildId: string }) {
  const toast = useToast();
  const [channels, setChannels] = useState<Channel[] | null>(null);
  const [logChannelId, setLog] = useState("");
  const [types, setTypes] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ channels: Channel[] }>(`/api/guilds/${guildId}/channels`).then((d) => setChannels(d.channels.filter((c) => c.type === 0))).catch(() => setChannels([]));
    api<{ logChannelId: string | null; logTypes: string[] }>(`/api/guilds/${guildId}/settings`).then((d) => { setLog(d.logChannelId ?? ""); setTypes(d.logTypes); }).catch(() => {});
  }, [guildId]);

  const save = async () => {
    setBusy(true);
    try {
      await api(`/api/guilds/${guildId}/settings`, { method: "PUT", body: { logChannelId: logChannelId || null, logTypes: types } });
      toast("تم الحفظ — التقارير ستصل للروم المختار");
    } catch (e) { toast((e as Error).message, "error"); } finally { setBusy(false); }
  };

  if (!channels) return <Card title="تقارير Discord" icon={Send}><Spinner /></Card>;
  return (
    <Card title="إرسال التقارير لروم في Discord" icon={Send}>
      <p className="mb-3 text-xs text-muted">البوت يرسل تقريراً فورياً لكل حدث في الروم الذي تختاره (دخول، خروج، عقوبات، حذف رسائل، تدخلات الحماية...).</p>
      <label className="label">روم التقارير</label>
      <select className="input mb-3" value={logChannelId} onChange={(e) => setLog(e.target.value)}>
        <option value="">— إيقاف الإرسال —</option>
        {channels.map((c) => <option key={c.id} value={c.id}># {c.name}</option>)}
      </select>
      <div className="label">الأحداث المرسلة {types.length === 0 && "(الكل)"}</div>
      <div className="mb-4 flex max-h-44 flex-wrap gap-1 overflow-y-auto">
        {Object.entries(EVENT_LABELS).filter(([k]) => !["panel_login", "access_update"].includes(k)).map(([k, v]) => (
          <button key={k} onClick={() => setTypes((t) => (t.includes(k) ? t.filter((x) => x !== k) : [...t, k]))}
            className={`chip border ${types.includes(k) ? "border-accent bg-accent/20 text-accent" : "border-line/10 text-muted"}`}>{v.label}</button>
        ))}
      </div>
      <button className="btn-primary" disabled={busy} onClick={save}><Save className="h-4 w-4" /> حفظ</button>
    </Card>
  );
}

function PasswordCard() {
  const toast = useToast();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      await api("/api/admin/password", { method: "POST", body: { current, next } });
      toast("تم تغيير كلمة المرور — الجميع سيحتاج إدخالها من جديد");
      setCurrent(""); setNext("");
    } catch (e) { toast((e as Error).message, "error"); } finally { setBusy(false); }
  };
  return (
    <Card title="كلمة مرور اللوحة" icon={KeyRound}>
      <div className="grid gap-2 sm:grid-cols-2">
        <input type="password" className="input" placeholder="كلمة المرور الحالية" value={current} onChange={(e) => setCurrent(e.target.value)} />
        <input type="password" className="input" placeholder="الجديدة (8 أحرف+)" value={next} onChange={(e) => setNext(e.target.value)} />
      </div>
      <button className="btn-primary mt-3" disabled={busy || !current || next.length < 8} onClick={save}>تغيير</button>
    </Card>
  );
}

function InstallCard() {
  return (
    <Card title="تثبيت التطبيق على الكمبيوتر أو الجوال" icon={MonitorDown}>
      <ul className="space-y-1 text-sm text-muted">
        <li>• <b className="text-fg">كروم / إيدج:</b> اضغط أيقونة التثبيت ⊕ في شريط العنوان ← تثبيت. يظهر NEXUS ADMIN كبرنامج مستقل على سطح المكتب.</li>
        <li>• <b className="text-fg">آيفون:</b> سفاري ← مشاركة ← إضافة إلى الشاشة الرئيسية.</li>
        <li>• <b className="text-fg">أندرويد:</b> كروم ← القائمة ⋮ ← تثبيت التطبيق.</li>
      </ul>
    </Card>
  );
}
