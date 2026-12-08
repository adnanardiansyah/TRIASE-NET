export default function Loading() {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className="relative min-h-[100svh] overflow-hidden bg-[#f4f8f6] text-emerald-950">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_55%_at_50%_-10%,rgba(16,110,75,.16),transparent_70%),linear-gradient(180deg,#f7fbf9,#f2f7f5)]" />
      <div className="relative mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 animate-pulse rounded-2xl bg-emerald-900/10" />
            <div className="space-y-2">
              <div className="h-3 w-28 animate-pulse rounded bg-emerald-900/10" />
              <div className="h-2.5 w-20 animate-pulse rounded bg-emerald-900/8" />
            </div>
          </div>
          <div className="hidden gap-3 sm:flex">
            <div className="h-9 w-20 animate-pulse rounded-full bg-emerald-900/8" />
            <div className="h-9 w-24 animate-pulse rounded-full bg-emerald-900/8" />
          </div>
        </div>

        <div className="grid gap-10 py-14 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,.95fr)] lg:items-center lg:py-20">
          <div className="space-y-5">
            <div className="inline-flex items-center gap-3 rounded-full border border-emerald-900/10 bg-white/70 px-4 py-2 shadow-sm backdrop-blur">
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500/60" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-600" />
              </span>
              <span className="text-[11px] font-semibold tracking-[0.18em] text-emerald-900/70">MEMUAT HALAMAN</span>
            </div>
            <div className="space-y-3">
              <div className="h-10 w-[min(34rem,92%)] animate-pulse rounded-xl bg-emerald-950/10" />
              <div className="h-10 w-[min(26rem,76%)] animate-pulse rounded-xl bg-emerald-950/10" />
            </div>
            <div className="space-y-2 pt-2">
              <div className="h-3.5 w-[min(38rem,100%)] animate-pulse rounded bg-zinc-900/8" />
              <div className="h-3.5 w-[min(32rem,88%)] animate-pulse rounded bg-zinc-900/8" />
              <div className="h-3.5 w-[min(24rem,68%)] animate-pulse rounded bg-zinc-900/8" />
            </div>
            <div className="flex gap-3 pt-4">
              <div className="h-11 w-36 animate-pulse rounded-xl bg-emerald-800/15" />
              <div className="h-11 w-32 animate-pulse rounded-xl bg-emerald-900/8" />
            </div>
          </div>
          <div className="rounded-[2rem] border border-emerald-900/10 bg-white/60 p-5 shadow-[0_20px_60px_rgba(15,46,35,.06)] backdrop-blur">
            <div className="aspect-[4/3] animate-pulse rounded-[1.4rem] bg-[linear-gradient(135deg,rgba(16,110,75,.10),rgba(16,110,75,.03),rgba(255,255,255,.5))]" />
            <div className="mt-5 grid grid-cols-3 gap-3">
              <div className="h-16 animate-pulse rounded-2xl bg-emerald-900/6" />
              <div className="h-16 animate-pulse rounded-2xl bg-emerald-900/6" />
              <div className="h-16 animate-pulse rounded-2xl bg-emerald-900/6" />
            </div>
          </div>
        </div>
        <p className="text-center text-[11px] tracking-wide text-emerald-900/45">Menyiapkan tampilan yang aman…</p>
      </div>
    </div>
  );
}
