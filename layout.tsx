import type { Metadata } from "next";
import { Cairo } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/Toast";

const cairo = Cairo({ subsets: ["arabic", "latin"], variable: "--font-cairo", weight: ["400", "500", "600", "700", "800"] });

export const metadata: Metadata = {
  title: "NEXUS ADMIN — لوحة إدارة سيرفر Discord",
  description: "نظام الإدارة والتحكم الكامل بسيرفر Discord",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/favicon.png", apple: "/icon-192.png" },
  appleWebApp: { capable: true, title: "NEXUS ADMIN", statusBarStyle: "black-translucent" },
};

export const viewport = { themeColor: "#a855f7" };

// يطبّق الثيم المحفوظ قبل ظهور الصفحة لتجنب الوميض
const themeScript = `try{var t=JSON.parse(localStorage.getItem('nx-theme')||'{}');var d=document.documentElement;
if(t.mode==='light')d.classList.add('light');else d.classList.add('dark');
if(t.bg&&t.bg!=='aurora')d.dataset.bg=t.bg;if(t.accent)d.style.setProperty('--accent',t.accent);if(t.accent2)d.style.setProperty('--accent2',t.accent2);}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning className={cairo.variable}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script dangerouslySetInnerHTML={{ __html: `if('serviceWorker' in navigator)window.addEventListener('load',function(){navigator.serviceWorker.register('/sw.js').catch(function(){})})` }} />
      </head>
      <body className="min-h-screen font-sans antialiased">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
