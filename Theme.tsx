"use client";
import { useEffect, useState } from "react";
import { Moon, Sun, Check } from "lucide-react";

export type Theme = { mode: "dark" | "light"; bg: "aurora" | "chrome" | "solid" | "grid"; accent: string; accent2: string };

export const ACCENTS: { name: string; accent: string; accent2: string }[] = [
  { name: "بنفسجي نيون", accent: "168 85 247", accent2: "96 165 250" },
  { name: "أحمر ملكي", accent: "239 68 68", accent2: "251 146 60" },
  { name: "أزرق سماوي", accent: "59 130 246", accent2: "34 211 238" },
  { name: "أخضر زمردي", accent: "16 185 129", accent2: "132 204 22" },
  { name: "ذهبي فخم", accent: "234 179 8", accent2: "249 115 22" },
  { name: "وردي", accent: "236 72 153", accent2: "168 85 247" },
  { name: "فضي", accent: "148 163 184", accent2: "203 213 225" },
];

export const BGS: { key: Theme["bg"]; name: string }[] = [
  { key: "aurora", name: "توهج" },
  { key: "chrome", name: "كروم" },
  { key: "grid", name: "شبكة" },
  { key: "solid", name: "سادة" },
];

const DEFAULT: Theme = { mode: "dark", bg: "aurora", accent: ACCENTS[0].accent, accent2: ACCENTS[0].accent2 };

function apply(t: Theme) {
  const d = document.documentElement;
  d.classList.toggle("light", t.mode === "light");
  d.classList.toggle("dark", t.mode !== "light");
  if (t.bg === "aurora") delete d.dataset.bg;
  else d.dataset.bg = t.bg;
  d.style.setProperty("--accent", t.accent);
  d.style.setProperty("--accent2", t.accent2);
}

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(DEFAULT);
  useEffect(() => {
    try {
      setTheme({ ...DEFAULT, ...JSON.parse(localStorage.getItem("nx-theme") || "{}") });
    } catch {}
  }, []);
  const update = (p: Partial<Theme>) => {
    const t = { ...theme, ...p };
    setTheme(t);
    apply(t);
    try {
      localStorage.setItem("nx-theme", JSON.stringify(t));
    } catch {}
  };
  return { theme, update };
}

const hexToRgb = (h: string) => {
  const n = parseInt(h.replace("#", ""), 16);
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
};
const rgbToHex = (s: string) => "#" + s.split(" ").map((x) => Number(x).toString(16).padStart(2, "0")).join("");

/** محرر المظهر الكامل: الوضع، الخلفية، الألوان الجاهزة، وألوان مخصصة */
export function ThemeEditor() {
  const { theme, update } = useTheme();
  return (
    <div className="space-y-5">
      <div>
        <div className="label">الوضع</div>
        <div className="flex gap-2">
          <button className={theme.mode === "dark" ? "btn-primary" : "btn-ghost"} onClick={() => update({ mode: "dark" })}><Moon className="h-4 w-4" /> ليلي</button>
          <button className={theme.mode === "light" ? "btn-primary" : "btn-ghost"} onClick={() => update({ mode: "light" })}><Sun className="h-4 w-4" /> نهاري</button>
        </div>
      </div>
      <div>
        <div className="label">الخلفية</div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {BGS.map((b) => (
            <button key={b.key} onClick={() => update({ bg: b.key })} className={`rounded-xl border p-3 text-sm font-semibold transition ${theme.bg === b.key ? "border-accent bg-accent/15 shadow-glow" : "border-line/10 hover:bg-line/5"}`}>
              {b.name}
            </button>
          ))}
        </div>
      </div>
      <div>
        <div className="label">ألوان جاهزة</div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {ACCENTS.map((a) => {
            const on = theme.accent === a.accent && theme.accent2 === a.accent2;
            return (
              <button key={a.name} onClick={() => update({ accent: a.accent, accent2: a.accent2 })} className={`flex items-center gap-2 rounded-xl border p-2 text-xs font-semibold transition ${on ? "border-accent bg-accent/10" : "border-line/10 hover:bg-line/5"}`}>
                <span className="flex">
                  <span className="h-5 w-5 rounded-full" style={{ background: `rgb(${a.accent})` }} />
                  <span className="-mr-2 h-5 w-5 rounded-full ring-2 ring-bg" style={{ background: `rgb(${a.accent2})` }} />
                </span>
                {a.name}
                {on && <Check className="mr-auto h-4 w-4 text-accent" />}
              </button>
            );
          })}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="label">اللون الأساسي (مخصص)</span>
          <input type="color" className="h-10 w-full cursor-pointer rounded-xl bg-transparent" value={rgbToHex(theme.accent)} onChange={(e) => update({ accent: hexToRgb(e.target.value) })} />
        </label>
        <label className="block">
          <span className="label">اللون الثانوي (مخصص)</span>
          <input type="color" className="h-10 w-full cursor-pointer rounded-xl bg-transparent" value={rgbToHex(theme.accent2)} onChange={(e) => update({ accent2: hexToRgb(e.target.value) })} />
        </label>
      </div>
    </div>
  );
}
