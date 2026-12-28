import { ArrowUpRight, CheckCircle2, Globe2, Sparkles, ExternalLink } from "lucide-react";

const NEW_DOMAIN = "https://www.m-safety.web.id";
const LEGACY_DOMAIN = "https://m-safe.vercel.app/?legacy=1";
const MINERGO_LOGO = "https://m-safe.vercel.app/assets/LogoMVM-D7vei65n.png";

export default function DomainAnnouncement() {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#f4f6fa] px-4 py-8 text-slate-900 sm:py-10">
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div className="absolute -left-28 -top-32 h-96 w-96 rounded-full bg-red-200/40 blur-3xl" />
        <div className="absolute -bottom-40 -right-20 h-[30rem] w-[30rem] rounded-full bg-blue-200/50 blur-3xl" />
        <div className="absolute inset-0 opacity-[0.22]" style={{ backgroundImage: "radial-gradient(#94a3b8 0.8px, transparent 0.8px)", backgroundSize: "22px 22px" }} />
      </div>

      <section className="relative w-full max-w-3xl overflow-hidden rounded-[2rem] border border-white/80 bg-white/90 shadow-[0_28px_90px_-35px_rgba(15,23,42,0.28)] backdrop-blur-xl">
        <div className="relative overflow-hidden bg-gradient-to-br from-[#151d32] via-[#202c48] to-[#354767] px-6 pb-10 pt-7 text-white sm:px-12 sm:pb-12 sm:pt-9">
          <div className="absolute -right-12 -top-24 h-72 w-72 rounded-full border border-white/10" />
          <div className="absolute -right-2 -top-14 h-52 w-52 rounded-full border border-white/10" />
          <div className="absolute bottom-0 right-0 h-40 w-40 translate-x-1/3 translate-y-1/3 rounded-full bg-red-600/30 blur-2xl" />

          <div className="relative flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-white/15 bg-white p-1.5 shadow-lg sm:h-20 sm:w-20">
              <img src={MINERGO_LOGO} alt="Minergo Systems" className="h-full w-full object-contain" />
            </div>
            <div>
              <p className="text-sm font-extrabold tracking-[0.12em] sm:text-base">MINERGO SYSTEMS</p>
              <p className="mt-1 text-xs tracking-wide text-slate-300 sm:text-sm">ZERO HARM 2.0</p>
            </div>
            <div className="ml-auto hidden items-center gap-2 rounded-full border border-emerald-300/25 bg-emerald-300/10 px-3 py-1.5 text-xs font-semibold text-emerald-200 sm:flex">
              <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_12px_#34d399]" />
              Informasi resmi
            </div>
          </div>

          <div className="relative mx-auto mt-10 max-w-2xl text-center sm:mt-12">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-red-300/25 bg-red-400/10 px-3 py-1.5 text-xs font-semibold tracking-wide text-red-100">
              <Sparkles className="h-3.5 w-3.5" />
              PEMBARUAN ALAMAT AKSES
            </div>
            <h1 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">
              Kami telah <span className="text-red-300">berpindah</span> ke alamat baru.
            </h1>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-slate-300 sm:text-base">
              Untuk pengalaman akses yang lebih mudah, gunakan alamat resmi terbaru Dashboard Zero Harm 2.0.
            </p>
          </div>
        </div>

        <div className="px-6 pb-8 pt-7 sm:px-12 sm:pb-10 sm:pt-9">
          <div className="mx-auto max-w-2xl text-center">
            <p className="mb-3 flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-slate-500">
              <Globe2 className="h-4 w-4" /> ALAMAT RESMI TERBARU
            </p>
            <a
              href={NEW_DOMAIN}
              className="group block rounded-2xl border-2 border-red-100 bg-gradient-to-br from-red-50 via-white to-blue-50 px-4 py-6 shadow-[0_14px_38px_-24px_rgba(185,21,39,0.45)] transition duration-200 hover:-translate-y-1 hover:border-red-300 hover:shadow-[0_20px_42px_-22px_rgba(185,21,39,0.5)] focus:outline-none focus:ring-4 focus:ring-red-200 sm:px-8 sm:py-8"
            >
              <span className="block break-all text-2xl font-black tracking-tight text-[#bd1728] sm:text-4xl md:text-[2.65rem]">
                www.m-safety.web.id
              </span>
              <span className="mt-4 inline-flex items-center justify-center gap-2 rounded-full bg-[#bd1728] px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-red-900/15 transition group-hover:bg-[#a91222]">
                Buka Dashboard Sekarang <ArrowUpRight className="h-4 w-4" />
              </span>
            </a>
            <p className="mt-3 text-xs text-slate-500">
              Klik alamat atau tombol di atas untuk langsung membuka dashboard.
            </p>
          </div>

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
