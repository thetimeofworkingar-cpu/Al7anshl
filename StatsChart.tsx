"use client";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export function StatsChart({ data }: { data: { day: string; messages: number; joins: number }[] }) {
  const rows = data.map((d) => ({ ...d, label: new Date(d.day + "T12:00:00").toLocaleDateString("ar", { weekday: "short", day: "numeric" }) }));
  return (
    <div className="h-72" dir="ltr">
      <ResponsiveContainer>
        <AreaChart data={rows}>
          <defs>
            <linearGradient id="pg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="rgb(var(--accent2))" stopOpacity={0.55} />
              <stop offset="100%" stopColor="rgb(var(--accent2))" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="rgb(255 255 255 / 0.06)" vertical={false} />
          <XAxis dataKey="label" tick={{ fill: "rgb(165 160 170)", fontSize: 11 }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fill: "rgb(165 160 170)", fontSize: 11 }} axisLine={false} tickLine={false} width={40} />
          <Tooltip contentStyle={{ background: "rgb(18 16 22)", border: "1px solid rgb(255 255 255 / .1)", borderRadius: 12, direction: "rtl" }} />
          <Area type="monotone" dataKey="messages" name="الرسائل" stroke="rgb(var(--accent2))" strokeWidth={2.5} fill="url(#pg)" />
          <Area type="monotone" dataKey="joins" name="أعضاء جدد" stroke="rgb(var(--accent))" strokeWidth={2} fill="transparent" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
