import { useEffect, useState } from "react";
import { customFetch } from "@/api-client/custom-fetch";
import { useAuth } from "@/auth/auth-context";
import { Button } from "@/components/ui/button";
import { Eye, X, FileSpreadsheet, CalendarDays, ClipboardCheck, AlertTriangle, TrendingUp, Activity } from "lucide-react";

type ReportItem = { id: string; scheduleItemId: string; planTitle: string; isCompliant: boolean; actualTitle?: string | null; notes?: string | null };
type ReportsResponse = { data: Report[]; total: number; page: number; pageSize: number; totalPages: number; summary: { totalItems: number; compliant: number; nonCompliant: number }; trend: Array<{ date: string; percent: number }>; supervisors: Array<{ nik: string; name: string }> };
type Report = {
  id: string; scheduleId: string; scheduleDate: string; scheduleTitle: string; shift: string;
  submittedAt: string; lateReason?: string | null; generalNotes?: string | null;
  nik?: string | null; supervisorName: string; items: ReportItem[];
  compliantCount: number; nonCompliantCount: number;
};

const today = () => {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,"0"), String(d.getDate()).padStart(2,"0")].join("-");
};

const formatPeriodDate = (value: string) => {
  if (!value) return "—";
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return value;
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric" })
    .format(new Date(year, month - 1, day));
};

export default function P5MMonitoring() {
  const { role, isAuthenticated } = useAuth();
  const [reports, setReports] = useState<Report[]>([]);
  const [totalReports, setTotalReports] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [summary, setSummary] = useState({ totalItems: 0, compliant: 0, nonCompliant: 0 });
  const [trend, setTrend] = useState<Array<{date:string;percent:number}>>([]);
  const [supervisors, setSupervisors] = useState<Array<{nik:string;name:string}>>([]);
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [from, setFrom] = useState(today());
  const [to, setTo] = useState(today());
  const [shift, setShift] = useState("ALL");
  const [nik, setNik] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<Report | null>(null);

  async function load() {
    setLoading(true); setError("");
    try {
      const params = new URLSearchParams({ from, to });
      if (shift !== "ALL") params.set("shift", shift);
      if (nik !== "ALL") params.set("nik", nik);
      params.set("page", String(page)); params.set("pageSize", String(pageSize));
      const result = await customFetch<ReportsResponse>(`/api/p5m/reports?${params.toString()}`, { responseType: "json", credentials: "include" });
      setReports(result.data); setTotalReports(result.total); setTotalPages(result.totalPages); setSummary(result.summary); setTrend(result.trend); setSupervisors(result.supervisors);
    } catch (e) { setError(e instanceof Error ? e.message : "Gagal memuat monitoring P5M."); }
    finally { setLoading(false); }
  }

  useEffect(() => { if (isAuthenticated && ["admin","pjo"].includes(role)) void load(); }, [isAuthenticated, role, page]);

  const total = summary.totalItems;
  const compliant = summary.compliant;
  const nonCompliant = summary.nonCompliant;
  const percent = total ? Math.round(compliant/total*100) : 0;

  if (!isAuthenticated || !["admin","pjo"].includes(role)) return <div className="rounded-lg border p-6">Akses monitoring P5M tidak tersedia.</div>;

  const exportParams = new URLSearchParams({ from, to });
  if (shift !== "ALL") exportParams.set("shift", shift);
  if (nik !== "ALL") exportParams.set("nik", nik);

  return <main className="mx-auto max-w-7xl space-y-6">
    <header className="relative overflow-hidden rounded-2xl border bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950 p-6 text-white shadow-sm">
      <div className="absolute -right-10 -top-16 h-56 w-56 rounded-full bg-blue-500/15 blur-3xl"/>
      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div><div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs text-blue-100"><Activity className="h-3.5 w-3.5"/> ZERO HARM 2.0 · SAFETY PERFORMANCE</div><h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Monitoring Laporan P5M</h1><p className="mt-2 max-w-xl text-sm text-slate-300">Pantau kepatuhan pelaksanaan tema, identitas pengawas, dan tren laporan berdasarkan periode operasional.</p></div>
        <div className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-sm text-white shadow-sm"><CalendarDays className="h-4 w-4 shrink-0 text-blue-200"/><span className="flex flex-col"><span className="text-[10px] uppercase tracking-wider text-blue-200">Periode laporan</span><span className="font-semibold">{formatPeriodDate(from)} – {formatPeriodDate(to)}</span></span></div>
      </div>
    </header>
    <section className="grid gap-4 rounded-2xl border bg-card p-5 shadow-sm sm:grid-cols-3">
      <label className="text-sm">Dari tanggal<input type="date" className="mt-1 h-10 w-full rounded-md border bg-background px-3" value={from} onChange={e=>{setFrom(e.target.value);setPage(1)}}/></label>
      <label className="text-sm">Sampai tanggal<input type="date" className="mt-1 h-10 w-full rounded-md border bg-background px-3" value={to} onChange={e=>{setTo(e.target.value);setPage(1)}}/></label>
      <label className="text-sm">Shift<select className="mt-1 h-10 w-full rounded-md border bg-background px-3" value={shift} onChange={e=>{setShift(e.target.value);setPage(1)}}><option value="ALL">Semua Shift</option><option value="DAY">Shift 1</option><option value="NIGHT">Shift 2</option><option value="MOBILE">Tim Mobile</option></select></label>
      <label className="text-sm sm:col-span-3">Pengawas<select className="mt-1 h-10 w-full rounded-md border bg-background px-3" value={nik} onChange={e=>{setNik(e.target.value);setPage(1)}}><option value="ALL">Semua Pengawas</option>{supervisors.map(person=><option key={person.nik} value={person.nik}>{person.nik} — {person.name}</option>)}</select></label>
      <div className="sm:col-span-3 flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-muted-foreground">Filter diterapkan pada ringkasan, grafik, tabel, dan file export.</p><div className="flex gap-2"><Button onClick={()=>{if(page!==1)setPage(1);else void load()}} disabled={loading}>{loading?"Memuat...":"Terapkan Filter"}</Button><a href={`/api/p5m/reports/export?${exportParams.toString()}`} className="inline-flex h-9 items-center gap-2 rounded-md border border-emerald-700/30 bg-emerald-600 px-3 text-sm font-medium text-white shadow-sm transition-colors hover:bg-emerald-700"><FileSpreadsheet className="h-4 w-4"/> Export Excel</a></div></div>
    </section>
    {error && <p className="text-sm text-destructive">{error}</p>}
    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <div className="rounded-2xl border bg-card p-5 shadow-sm"><div className="flex items-center justify-between"><p className="text-sm font-medium text-muted-foreground">Total laporan</p><span className="rounded-xl bg-blue-50 p-2 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300"><ClipboardCheck className="h-5 w-5"/></span></div><p className="mt-3 text-3xl font-bold tracking-tight">{totalReports}</p><p className="mt-1 text-xs text-muted-foreground">Laporan pada filter aktif</p></div>
      <div className="rounded-2xl border bg-card p-5 shadow-sm"><div className="flex items-center justify-between"><p className="text-sm font-medium text-muted-foreground">Tingkat kesesuaian</p><span className="rounded-xl bg-emerald-50 p-2 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"><TrendingUp className="h-5 w-5"/></span></div><p className="mt-3 text-3xl font-bold tracking-tight text-emerald-600">{percent}%</p><p className="mt-1 text-xs text-muted-foreground">Dari seluruh item yang dilaporkan</p></div>
      <div className="rounded-2xl border bg-card p-5 shadow-sm"><div className="flex items-center justify-between"><p className="text-sm font-medium text-muted-foreground">Sesuai</p><span className="rounded-xl bg-emerald-50 p-2 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"><ClipboardCheck className="h-5 w-5"/></span></div><p className="mt-3 text-3xl font-bold tracking-tight">{compliant}</p><p className="mt-1 text-xs text-muted-foreground">Item sesuai rencana</p></div>
      <div className="rounded-2xl border bg-card p-5 shadow-sm"><div className="flex items-center justify-between"><p className="text-sm font-medium text-muted-foreground">Tidak sesuai</p><span className="rounded-xl bg-amber-50 p-2 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300"><AlertTriangle className="h-5 w-5"/></span></div><p className="mt-3 text-3xl font-bold tracking-tight">{nonCompliant}</p><p className="mt-1 text-xs text-muted-foreground">Perlu evaluasi tindak lanjut</p></div>
    </section>
    <section className="rounded-2xl border bg-card p-5 shadow-sm space-y-4">
      <div><h2 className="font-semibold">Tren Kesesuaian Harian</h2><p className="text-xs text-muted-foreground">Persentase item tema yang berstatus sesuai per tanggal pelaksanaan.</p></div>
      {trend.length ? <div className="flex h-48 items-end gap-2 overflow-x-auto border-b px-2 pt-3">{trend.map(t=><div key={t.date} className="flex h-full min-w-8 flex-1 flex-col items-center justify-end gap-1"><span className="text-[10px] text-muted-foreground">{t.percent}%</span><div className="w-full max-w-10 rounded-t bg-primary/80" style={{height:`${Math.max(t.percent,2)}%`}}/><span className="text-[10px] text-muted-foreground">{t.date}</span></div>)}</div> : <p className="text-sm text-muted-foreground">Belum ada data pada periode ini.</p>}
    </section>
    <section className="space-y-2">
      <div className="flex items-center justify-between"><h2 className="font-semibold">Riwayat Laporan</h2><span className="text-xs text-muted-foreground">{totalReports} laporan</span></div>
      <div className="overflow-x-auto rounded-lg border"><table className="w-full min-w-[850px] text-sm"><thead className="bg-muted/50"><tr>{["Tanggal & Shift","NIK Pengawas","Nama Pengawas","Sesuai","Tidak sesuai","Detail"].map(x=><th key={x} className="px-3 py-3 text-left font-semibold">{x}</th>)}</tr></thead><tbody>{reports.map(r=><tr key={r.id} className="border-t"><td className="px-3 py-3">{r.scheduleDate} · {r.shift==="DAY"?"Shift 1":r.shift==="NIGHT"?"Shift 2":"Tim Mobile"}</td><td className="px-3 py-3">{r.nik ?? "-"}</td><td className="px-3 py-3">{r.supervisorName}</td><td className="px-3 py-3 text-emerald-700">{r.compliantCount}</td><td className="px-3 py-3 text-red-600">{r.nonCompliantCount}</td><td className="px-3 py-3"><Button variant="outline" size="icon" aria-label="Lihat detail laporan" onClick={()=>setSelected(r)}><Eye className="h-4 w-4"/></Button></td></tr>)}{!loading && reports.length===0 && <tr><td colSpan={6} className="px-3 py-8 text-center text-muted-foreground">Belum ada laporan pada periode ini.</td></tr>}</tbody></table></div>
      {totalPages > 1 && <div className="flex items-center justify-between gap-3 text-sm"><span className="text-muted-foreground">Halaman {page} dari {totalPages} · {totalReports} laporan</span><div className="flex gap-2"><Button variant="outline" size="sm" disabled={page<=1 || loading} onClick={()=>setPage(p=>Math.max(1,p-1))}>Sebelumnya</Button><Button variant="outline" size="sm" disabled={page>=totalPages || loading} onClick={()=>setPage(p=>p+1)}>Berikutnya</Button></div></div>}
    </section>
    {selected && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4" onMouseDown={e=>{if(e.target===e.currentTarget)setSelected(null);}}><section role="dialog" aria-modal="true" aria-labelledby="p5m-detail-title" className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-background shadow-xl"><div className="sticky top-0 flex items-center justify-between border-b bg-background px-5 py-4"><div><h2 id="p5m-detail-title" className="text-lg font-semibold">Detail Laporan P5M</h2><p className="text-xs text-muted-foreground">{selected.scheduleDate} · {selected.shift==="DAY"?"Shift 1":"Shift 2"}</p></div><Button variant="ghost" size="icon" onClick={()=>setSelected(null)}><X className="h-4 w-4"/></Button></div><div className="space-y-5 p-5"><div className="grid gap-3 sm:grid-cols-2">{[["NIK Pengawas",selected.nik??"-"],["Nama Pengawas",selected.supervisorName],["Waktu Laporan",new Date(selected.submittedAt).toLocaleString("id-ID")],["Jadwal",selected.scheduleTitle]].map(([a,b])=><div key={a}><p className="text-xs text-muted-foreground">{a}</p><p className="font-medium">{b}</p></div>)}</div><div className="space-y-3"><h3 className="font-semibold">Detail Pelaksanaan</h3>{selected.items.map((item,i)=><div key={item.id} className="rounded-lg border p-3 space-y-2"><p className="font-medium">{i+1}. {item.planTitle}</p><p className="text-sm">Status: <span className={item.isCompliant?"text-emerald-700":"text-red-600"}>{item.isCompliant?"Sesuai":"Tidak sesuai"}</span></p><p className="text-sm"><span className="text-muted-foreground">Tema Aktual: </span>{item.actualTitle||item.planTitle||"-"}</p><p className="text-sm"><span className="text-muted-foreground">Keterangan: </span>{item.notes||"-"}</p></div>)}</div><div className="grid gap-3 sm:grid-cols-2"><div><p className="text-xs text-muted-foreground">Alasan keterlambatan</p><p className="text-sm">{selected.lateReason||"-"}</p></div><div><p className="text-xs text-muted-foreground">Catatan umum</p><p className="text-sm">{selected.generalNotes||"-"}</p></div></div></div><div className="border-t p-4 text-right"><Button onClick={()=>setSelected(null)}>Tutup</Button></div></section></div>}
  </main>;
}
