"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2, Send, CheckCircle2 } from "lucide-react";
import type { Question } from "@/core/site";

export function ApplyForm({ questions, inviteUrl, requireMember }: { questions: Question[]; inviteUrl: string | null; requireMember: boolean }) {
  const router = useRouter();
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState<number | null>(null);
  const set = (id: string, v: string) => setAnswers((a) => ({ ...a, [id]: v }));
  const filled = questions.filter((q) => q.required).every((q) => (answers[q.id] ?? "").trim());
  const progress = Math.round((questions.filter((q) => (answers[q.id] ?? "").trim()).length / Math.max(1, questions.length)) * 100);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setBusy(true);
    try {
      const r = await fetch("/api/apply", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ answers, agree }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "فشل إرسال الطلب");
      setDone(d.id);
      window.scrollTo({ top: 0, behavior: "smooth" });
      setTimeout(() => router.refresh(), 2500);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (done)
    return (
      <div className="glass mx-auto max-w-xl animate-fadeUp p-10 text-center">
        <CheckCircle2 className="mx-auto mb-4 h-16 w-16 text-ok" />
        <h2 className="text-2xl font-black">تم إرسال طلبك بنجاح ✨</h2>
        <p className="mt-2 text-muted">رقم طلبك <b>#{done}</b>. الرد بيوصلك على الخاص بالديسكورد.</p>
      </div>
    );

  return (
    <form onSubmit={submit} className="mx-auto max-w-3xl space-y-4">
      <div className="glass sticky top-[72px] z-30 flex items-center gap-3 p-3 md:top-20">
        <span className="text-xs font-bold text-muted">التقدّم</span>
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
          <div className="h-full rounded-full bg-gradient-to-l from-accent to-accent2 transition-all duration-500" style={{ width: `${progress}%` }} />
        </div>
        <span className="text-xs font-black tabular-nums text-accent2">{progress}%</span>
      </div>

      {requireMember && (
        <div className="rounded-2xl border border-accent2/20 bg-accent2/5 p-3 text-center text-sm">
          لازم تكون عضو في سيرفر الديسكورد قبل التقديم.{" "}
          {inviteUrl && <a href={inviteUrl} target="_blank" rel="noreferrer" className="font-bold text-accent2 underline">انضم من هون</a>}
        </div>
      )}

      {questions.map((q, i) => (
        <div key={q.id} className="glass animate-fadeUp p-5" style={{ animationDelay: `${i * 40}ms` }}>
          <label className="mb-3 flex items-start gap-3 font-bold">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-accent to-accent2 text-xs font-black text-black">{i + 1}</span>
            <span className="pt-0.5">{q.label}{q.required && <span className="mr-1 text-danger">*</span>}</span>
          </label>
          {q.type === "long" ? (
            <textarea className="input min-h-[120px] leading-7" maxLength={2000} placeholder={q.placeholder} value={answers[q.id] ?? ""} onChange={(e) => set(q.id, e.target.value)} />
          ) : q.type === "select" ? (
            <div className="grid gap-2 sm:grid-cols-2">
              {q.options?.map((o) => (
                <button type="button" key={o} onClick={() => set(q.id, o)}
                  className={`rounded-xl border p-3 text-sm font-semibold transition ${answers[q.id] === o ? "border-accent2 bg-accent2/15 text-accent2 shadow-[0_0_20px_-6px_rgb(var(--accent2))]" : "border-white/10 hover:bg-white/5"}`}>
                  {o}
                </button>
              ))}
            </div>
          ) : (
            <input className="input" type={q.type === "number" ? "number" : "text"} min={0} maxLength={q.type === "number" ? 10 : 200} placeholder={q.placeholder} value={answers[q.id] ?? ""} onChange={(e) => set(q.id, e.target.value)} />
          )}
        </div>
      ))}

      <label className="glass flex cursor-pointer items-center gap-3 p-5">
        <input type="checkbox" className="h-5 w-5 accent-[rgb(var(--accent2))]" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
        <span className="text-sm">قرأت <Link href="/rules" target="_blank" className="font-bold text-accent2 underline">الشروط والقوانين</Link> وأوافق عليها، وأتعهد بالالتزام فيها.</span>
      </label>

      {err && <div className="rounded-2xl border border-danger/30 bg-danger/10 p-3 text-center text-sm text-danger">{err}</div>}

      <button className="btn-gold w-full py-4 text-lg" disabled={busy || !agree || !filled}>
        {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />} إرسال الطلب
      </button>
    </form>
  );
}
