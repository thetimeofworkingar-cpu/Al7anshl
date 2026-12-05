export function AuthFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden p-4">
      <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-accent/25 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -left-32 h-96 w-96 rounded-full bg-accent2/20 blur-3xl" />
      <div className="glass relative w-full max-w-md animate-fadeUp p-8 shadow-2xl">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-accent to-accent2 text-3xl font-black text-white shadow-glow">N</div>
          <h1 className="text-3xl font-black tracking-widest">NEXUS ADMIN</h1>
          <p className="mt-1 text-sm text-muted">نظام الإدارة والتحكم الكامل بسيرفر Discord</p>
        </div>
        {children}
      </div>
    </div>
  );
}
