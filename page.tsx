import Link from "next/link";
import { Users, Wifi, Crown, ScrollText, BarChart3, ShieldCheck, Mic, ArrowLeft, Lock, MonitorDown } from "lucide-react";
import { getPublicSite, publicView } from "@/lib/site";
import { publicStats } from "@/lib/site-discord";
import { PublicShell, RichText } from "@/components/public/Shell";

export const dynamic = "force-dynamic";

const nf = (n: number | null | undefined) => (n === null || n === undefined ? "—" : n.toLocaleString("ar"));

export default async function Home() {
  const site = await getPublicSite();

  // الموقع العام غير مفعّل بعد: صفحة دخول الإدارة فقط
  if (!site) {
    return (
      <PublicShell site={null}>
        <div className="mx-auto max-w-lg py-20 text-center">
          <div className="mx-auto mb-6 grid h-20 w-20 place-items-center rounded-3xl bg-gradient-to-br from-accent to-accent2 text-4xl font-black text-black ring-glow">N</div>
          <h1 className="text-4xl font-black tracking-widest">NEXUS ADMIN</h1>
          <p className="mt-3 text-muted">الموقع العام غير مفعّل بعد. فعّله من لوحة الإدارة ← صفحة العصابة.</p>
          <Link href="/admin" className="btn-gold mt-8"><Lock className="h-4 w-4" /> دخول الإدارة</Link>
        </div>
      </PublicShell>
    );
  }

  const s = await publicStats(site).catch(() => null);
  const view = publicView(site);
  const preview = (t: string, n: number) => t.split(/\r?\n/).filter((l) => l.trim()).slice(0, n).join("\n");

  return (
    <PublicShell site={view} icon={s?.icon} active="/">
      {/* البطل */}
      <section className="relative animate-fadeUp py-10 text-center md:py-20">
        {site.bannerUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={site.bannerUrl} alt="" className="pointer-events-none absolute inset-0 -z-10 h-full w-full rounded-[2rem] object-cover opacity-20 [mask-image:radial-gradient(closest-side,black,transparent)]" />
        )}
        <div className="relative mx-auto mb-8 h-32 w-32 animate-floaty">
          <div className="absolute inset-0 rounded-[2rem] bg-gradient-to-br from-accent to-accent2 blur-2xl opacity-60" />
          {s?.icon ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={s.icon} alt="" className="relative h-32 w-32 rounded-[2rem] ring-glow" />
          ) : (
            <div className="relative grid h-32 w-32 place-items-center rounded-[2rem] bg-gradient-to-br from-accent to-accent2 text-black ring-glow"><Crown className="h-14 w-14" /></div>
          )}
        </div>
        <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-accent2/30 bg-accent2/10 px-4 py-1.5 text-xs font-bold text-accent2">
          <span className="relative h-2 w-2 rounded-full bg-ok"><span className="absolute inset-0 animate-ping rounded-full bg-ok" /></span>
          {nf(s?.online)} متصل الآن • {nf(s?.members)} عضو
        </div>
        <h1 className="text-gradient text-5xl font-black leading-tight md:text-7xl">{site.name}</h1>
        {site.tagline && <p className="mx-auto mt-4 max-w-2xl text-lg text-muted md:text-xl">{site.tagline}</p>}
        <div className="mt-10 flex flex-wrap justify-center gap-3">
          {site.open ? (
            <Link href="/apply" className="btn-gold"><Crown className="h-5 w-5" /> قدّم للعصابة الآن</Link>
          ) : (
            <span className="btn-ghost cursor-default px-6 py-3 text-base">🔒 التقديم مغلق حالياً</span>
          )}
          <Link href="/rules" className="btn-ghost px-6 py-3 text-base"><ScrollText className="h-5 w-5" /> الشروط والقوانين</Link>
        </div>
      </section>

      {/* أرقام */}
      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { icon: Users, label: "أعضاء السيرفر", value: nf(s?.members) },
          { icon: Wifi, label: "متصل الآن", value: nf(s?.online) },
          { icon: Crown, label: "أفراد العصابة", value: nf(s?.gangMembers) },
          { icon: Mic, label: "في الرومات الصوتية", value: nf(s?.voice) },
        ].map((x) => (
          <div key={x.label} className="glass group animate-fadeUp p-5 text-center transition hover:-translate-y-1 hover:border-accent2/30">
            <x.icon className="mx-auto mb-2 h-6 w-6 text-accent2 transition group-hover:scale-110" />
            <div className="text-3xl font-black tabular-nums">{x.value}</div>
            <div className="mt-1 text-xs text-muted">{x.label}</div>
          </div>
        ))}
      </section>

      {site.about && (
        <section className="glass mt-10 animate-fadeUp p-8">
          <h2 className="mb-4 flex items-center gap-2 text-2xl font-black"><ShieldCheck className="h-6 w-6 text-accent2" /> من نحن</h2>
          <RichText text={site.about} numbered={false} />
        </section>
      )}

      <section className="mt-10 grid gap-5 md:grid-cols-2">
        {[
          { title: "شروط القبول", text: site.conditions, href: "/rules#conditions" },
          { title: "قوانين العصابة", text: site.rules, href: "/rules#rules" },
        ].map((b) => (
          <div key={b.title} className="glass animate-fadeUp p-6">
            <h2 className="mb-4 text-xl font-black">{b.title}</h2>
            <RichText text={preview(b.text.replace(/^#.*$/m, ""), 4)} />
            <Link href={b.href} className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-accent2 hover:underline">اقرأ الكل <ArrowLeft className="h-4 w-4" /></Link>
          </div>
        ))}
      </section>

      <section className="mt-10 overflow-hidden rounded-[2rem] border border-accent2/20 bg-gradient-to-l from-accent/20 via-black/40 to-accent2/15 p-10 text-center">
        <h2 className="text-3xl font-black">جاهز تصير واحد منّا؟</h2>
        <p className="mx-auto mt-2 max-w-xl text-muted">قدّم طلبك خلال دقيقتين، والإدارة بتراجعه وبيوصلك الرد على الخاص بالديسكورد.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {site.open && <Link href="/apply" className="btn-gold">قدّم الآن</Link>}
          <Link href="/stats" className="btn-ghost px-6 py-3"><BarChart3 className="h-5 w-5" /> إحصائيات السيرفر</Link>
          <Link href="/download" className="btn-ghost px-6 py-3"><MonitorDown className="h-5 w-5" /> حمّل التطبيق</Link>
          {site.inviteUrl && <a href={site.inviteUrl} target="_blank" rel="noreferrer" className="btn-ghost px-6 py-3">انضم للديسكورد</a>}
        </div>
      </section>
    </PublicShell>
  );
}
