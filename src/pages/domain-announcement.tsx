import { ArrowUpRight, CheckCircle2, Globe2, ShieldCheck, Sparkles, ArrowRight, ExternalLink } from "lucide-react";

const NEW_DOMAIN = "https://www.m-safety.web.id";
const LEGACY_DOMAIN = "https://m-safe.vercel.app/?legacy=1";

export default function DomainAnnouncement() {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#f4f6fa] px-4 py-10 text-slate-900">
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div className="absolute -left-28 -top-32 h-96 w-96 rounded-full bg-red-200/40 blur-3xl" />
        <div className="absolute -bottom-40 -right-20 h-[30rem] w-[30rem] rounded-full bg-blue-200/50 blur-3xl" />
        <div className="absolute inset-0 opacity-[0.22]" style={{ backgroundImage: "radial-gradient(#94a3b8 0.8px, transparent 0.8px)", backgroundSize: "22px 22px" }} />
      </div>

      <section className="relative w-full max-w-3xl overflow-hidden rounded-[2rem] border border-white/80 bg-white/90 shadow-[0_28px_90px_-35px_rgba(15,23,42,0.28)] backdrop-blur-xl">
        <div className="relative overflow-hidden bg-gradient-to-br from-[#151d32] via-[#202c48] to-[#354767] px-7 pb-12 pt-8 text-white sm:px-12 sm:pt-10">
          <div className="absolute -right-12 -top-24 h-72 w-72 rounded-full border border-white/10" />
          <div className="absolute -right-2 -top-14 h-52 w-52 rounded-full border border-white/10" />
          <div className="absolute bottom-0 right-0 h-40 w-40 translate-x-1/3 translate-y-1/3 rounded-full bg-red-600/30 blur-2xl" />
          <div className="relative flex items-center gap-3">
            <div className="grid h-12 w-12 place-items-center rounded-2xl border border-white/15 bg-white/10 shadow-lg">
              <ShieldCheck className="h-7 w-7 text-white" strokeWidth={1.8} />
            </div>
            <div>
              <p className="text-sm font-bold tracking-wide">MINERGO SYSTEMS</p>
              <p className="text-xs text-slate-300">ZERO HARM 2.0</p>
            </div>
            <div className="ml-auto hidden items-center gap-2 rounded-full border border-emerald-300/25 bg-emerald-300/10 px-3 py-1.5 text-xs font-semibold text-emerald-200 sm:flex">
              <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_12px_#34d399]" />
              Informasi resmi
            </div>
          </div>

          <div className="relative mt-12 max-w-xl sm:mt-14">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-red-300/25 bg-red-400/10 px-3 py-1.5 text-xs font-semibold tracking-wide text-red-100">
              <Sparkles className="h-3.5 w-3.5" />
              PEMBARUAN ALAMAT AKSES
            </div>
            <h1 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">
              Kami telah <span className="text-red-300">berpindah</span> ke alamat baru.
            </h1>
            <p className="mt-5 max-w-lg text-sm leading-7 text-slate-300 sm:text-base">
              Untuk pengalaman akses yang lebih mudah, gunakan alamat resmi terbaru Dashboard Zero Harm 2.0.
            </p>
          </div>

          <div className="relative mt-9 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-slate-300">
              <Globe2 className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-slate-400">Alamat baru</p>
              <p className="truncate text-lg font-bold tracking-wide text-white sm:text-xl">www.m-safety.web.id</p>
            </div>
            <div className="ml-auto rounded-full bg-emerald-400/15 px-3 py-1 text-[11px] font-bold text-emerald-200">RESMI</div>
          </div>
        </div>

        <div className="px-7 pb-8 pt-8 sm:px-12 sm:pb-10">
          <a
            href={NEW_DOMAIN}
            className="group flex w-full items-center justify-center gap-3 rounded-2xl bg-gradient-to-r from-[#d92332] to-[#b91527] px-6 py-4 text-center text-base font-bold text-white shadow-[0_12px_28px_-12px_rgba(185,21,39,0.75)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_18px_34px_-12px_rgba(185,21,39,0.65)] focus:outline-none focus:ring-4 focus:ring-red-200"
          >
            Buka Dashboard Zero Harm 2.0
            <ArrowUpRight className="h-5 w-5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </a>
          <p className="mt-3 text-center text-xs text-slate-500">
            Klik tombol di atas untuk melanjutkan ke alamat resmi terbaru.
          </p>

          <div className="my-7 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200" />
            <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">Akses alternatif</span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 rounded-lg bg-slate-200/70 p-2 text-slate-600">
                <Globe2 className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-700">Masih ingin menggunakan alamat lama?</p>
                <p className="mt-1 text-xs text-slate-500">Akses alternatif tetap tersedia untuk sementara.</p>
              </div>
            </div>
            <a href={LEGACY_DOMAIN} className="inline-flex shrink-0 items-center gap-2 text-sm font-semibold text-slate-700 underline decoration-slate-300 underline-offset-4 transition hover:text-red-700">
              m-safe.vercel.app <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>

          <div className="mt-7 flex flex-col items-center justify-between gap-3 border-t border-slate-100 pt-5 text-center sm:flex-row sm:text-left">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Sistem dan data Anda tetap sama.
            </div>
            <p className="text-[11px] text-slate-400">Dashboard Zero Harm 2.0 · Minergo Systems</p>
          </div>
        </div>
      </section>
    </main>
  );
}
