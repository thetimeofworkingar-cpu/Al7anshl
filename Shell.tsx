"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  LayoutDashboard, Users, Shield, Hash, ScrollText, ShieldAlert, Siren, Settings, KeyRound, Inbox, Globe, Menu, X, LogOut, ArrowRightLeft, Crown, Moon, Sun,
} from "lucide-react";
import type { PanelPerm } from "@/core/access";
import { LiveProvider, useLive } from "./Live";
import { useTheme } from "./Theme";

type Guild = { id: string; name: string; icon: string | null };
type User = { id: string; username: string; avatar: string | null };

const NAV: { href: string; label: string; icon: typeof Users; perm?: PanelPerm; owner?: boolean }[] = [
  { href: "", label: "لوحة التحكم", icon: LayoutDashboard, perm: "dashboard" },
  { href: "/applications", label: "التقديمات", icon: Inbox, perm: "applications" },
  { href: "/members", label: "الأعضاء", icon: Users, perm: "members" },
  { href: "/roles", label: "الرتب", icon: Shield, perm: "roles" },
  { href: "/channels", label: "الرومات", icon: Hash, perm: "channels" },
  { href: "/logs", label: "السجلات والتقارير", icon: ScrollText, perm: "logs" },
  { href: "/protection", label: "مركز الحماية", icon: ShieldAlert, perm: "protection" },
  { href: "/emergency", label: "وضع الطوارئ", icon: Siren, perm: "emergency" },
  { href: "/site", label: "صفحة العصابة", icon: Globe, perm: "site" },
  { href: "/settings", label: "الإعدادات والمظهر", icon: Settings },
  { href: "/access", label: "مستخدمو اللوحة", icon: KeyRound, owner: true },
];

function LiveDot() {
  const { connected } = useLive();
  return (
    <span className="flex items-center gap-1.5 text-xs font-semibold" title={connected ? "متصل بالبوت مباشرة" : "غير متصل بالبوت — شغّل البوت"}>
      <span className={`relative h-2.5 w-2.5 rounded-full ${connected ? "bg-ok" : "bg-danger"}`}>
        {connected && <span className="absolute inset-0 animate-ping rounded-full bg-ok/70" />}
      </span>
      <span className="hidden sm:inline">{connected ? "مباشر" : "البوت غير متصل"}</span>
    </span>
  );
}

export function Shell({ guild, user, perms, owner, pendingApps = 0, children }: { guild: Guild; user: User; perms: PanelPerm[]; owner: boolean; pendingApps?: number; children: React.ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const { theme, update } = useTheme();
  const base = `/g/${guild.id}`;
  const items = NAV.filter((n) => (n.owner ? owner : !n.perm || perms.includes(n.perm)));

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  };

  const sidebar = (
    <aside className="glass flex h-full flex-col rounded-none border-y-0 border-r-0 p-4 lg:rounded-2xl lg:border">
      <div className="mb-6 flex items-center gap-3 px-1">
        <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-accent to-accent2 text-lg font-black text-white shadow-glow">N</div>
        <div>
          <div className="font-black tracking-wider">NEXUS ADMIN</div>
          <div className="text-[11px] text-muted">نظام الإدارة والتحكم الكامل</div>
        </div>
      </div>

      <Link href="/servers" className="mb-4 flex items-center gap-3 rounded-xl border border-line/10 bg-line/5 p-2 transition hover:border-accent/40">
        {guild.icon ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`https://cdn.discordapp.com/icons/${guild.id}/${guild.icon}.png?size=64`} alt="" className="h-9 w-9 rounded-xl" />
        ) : (
          <div className="grid h-9 w-9 place-items-center rounded-xl bg-accent/20 font-bold">{guild.name[0]}</div>
        )}
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-bold">{guild.name}</div>
          <div className="text-[11px] text-muted">تغيير السيرفر</div>
        </div>
        <ArrowRightLeft className="h-4 w-4 text-muted" />
      </Link>

      <nav className="flex-1 space-y-1 overflow-y-auto">
        {items.map((n) => {
          const href = base + n.href;
          const active = n.href === "" ? path === base : path.startsWith(href);
          return (
            <Link
              key={n.href}
              href={href}
              onClick={() => setOpen(false)}
              className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                active ? "bg-gradient-to-l from-accent/25 to-accent/5 text-fg shadow-glow" : "text-muted hover:bg-line/5 hover:text-fg"
              }`}
            >
              <n.icon className={`h-[18px] w-[18px] transition ${active ? "text-accent" : "group-hover:text-accent"}`} />
              {n.label}
              {n.owner && <Crown className="mr-auto h-3.5 w-3.5 text-warn" />}
              {n.href === "/applications" && pendingApps > 0 && <span className="mr-auto rounded-full bg-danger px-2 py-0.5 text-[10px] font-black text-white">{pendingApps}</span>}
            </Link>
          );
        })}
      </nav>

      <div className="mt-4 flex items-center gap-3 border-t border-line/10 pt-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={user.avatar ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=64` : `https://cdn.discordapp.com/embed/avatars/0.png`}
          alt=""
          className="h-9 w-9 rounded-full ring-2 ring-accent/40"
        />
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-bold">{user.username}</div>
          <div className="text-[11px] text-muted">{owner ? "👑 مالك التطبيق" : "مستخدم معتمد"}</div>
        </div>
        <button onClick={logout} className="rounded-lg p-2 text-muted transition hover:bg-danger/15 hover:text-danger" title="تسجيل الخروج">
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    </aside>
  );

  return (
    <LiveProvider guildId={guild.id}>
      <div className="flex min-h-screen gap-4 lg:p-4">
        <div className="sticky top-4 hidden h-[calc(100vh-2rem)] w-72 shrink-0 lg:block">{sidebar}</div>
        {open && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm lg:hidden" onClick={() => setOpen(false)}>
            <div className="h-full w-72 animate-fadeUp" onClick={(e) => e.stopPropagation()}>{sidebar}</div>
          </div>
        )}
        <div className="min-w-0 flex-1">
          <header className="glass sticky top-0 z-40 mb-4 flex items-center justify-between rounded-none px-4 py-3 lg:top-4 lg:rounded-2xl">
            <div className="flex items-center gap-3">
              <button className="rounded-lg p-1.5 hover:bg-line/10 lg:hidden" onClick={() => setOpen(true)} aria-label="القائمة">
                {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
              <span className="text-sm font-bold">{guild.name}</span>
            </div>
            <div className="flex items-center gap-3">
              <LiveDot />
              <button
                className="rounded-lg p-2 text-muted transition hover:bg-line/10 hover:text-fg"
                onClick={() => update({ mode: theme.mode === "dark" ? "light" : "dark" })}
                title="الوضع الليلي / النهاري"
              >
                {theme.mode === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
            </div>
          </header>
          <main className="px-4 pb-10 lg:px-0">{children}</main>
        </div>
      </div>
    </LiveProvider>
  );
}
