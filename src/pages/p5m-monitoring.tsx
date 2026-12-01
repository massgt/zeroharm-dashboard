import { useEffect, useMemo, useState } from "react";
import { customFetch } from "@/api-client/custom-fetch";
import { useAuth } from "@/auth/auth-context";
import { Button } from "@/components/ui/button";
import { Eye, X } from "lucide-react";

type ReportItem = { id: string; scheduleItemId: string; planTitle: string; isCompliant: boolean; actualTitle?: string | null; notes?: string | null };
type ReportsResponse = { data: Report[]; total: number; page: number; pageSize: number; totalPages: number; summary: { totalItems: number; compliant: number; nonCompliant: number }; trend: Array<{ date: string; percent: number }> };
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

export default function P5MMonitoring() {
  const { role, isAuthenticated } = useAuth();
  const [reports, setReports] = useState<Report[]>([]);
  const [totalReports, setTotalReports] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [summary, setSummary] = useState({ totalItems: 0, compliant: 0, nonCompliant: 0 });
  const [trend, setTrend] = useState<Array<{date:string;percent:number}>>([]);
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [totalReports, setTotalReports] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [summary, setSummary] = useState({ totalItems: 0, compliant: 0, nonCompliant: 0 });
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
      params.set("page", String(page)); params.set("pageSize", String(pageSize));
      const result = await customFetch<ReportsResponse>(`/api/p5m/reports?${params.toString()}`, { responseType: "json", credentials: "include" });
      setReports(result.data); setTotalReports(result.total); setTotalPages(result.totalPages); setSummary(result.summary); setTrend(result.trend);
    } catch (e) { setError(e instanceof Error ? e.message : "Gagal memuat monitoring P5M."); }
    finally { setLoading(false); }
  }

  useEffect(() => { if (isAuthenticated && ["admin","pjo"].includes(role)) void load(); }, [isAuthenticated, role, page]);

  const total = summary.totalItems;
  const compliant = summary.compliant;
  const nonCompliant = summary.nonCompliant;
  const percent = total ? Math.round(compliant/total*100) : 0;

  if (!isAuthenticated || !["admin","pjo"].includes(role)) return <div className="rounded-lg border p-6">Akses monitoring P5M tidak tersedia.</div>;

  return <main className="mx-auto max-w-7xl space-y-5">
    <header><h1 className="text-2xl font-bold">Monitoring Laporan P5M</h1><p className="mt-1 text-sm text-muted-foreground">Pantau pelaporan, identitas pengawas, dan tren kesesuaian tema P5M.</p></header>
    <section className="grid gap-3 rounded-lg border bg-card p-4 sm:grid-cols-3">
      <label className="text-sm">Dari tanggal<input type="date" className="mt-1 h-10 w-full rounded-md border bg-background px-3" value={from} onChange={e=>{setFrom(e.target.value);setPage(1)}}/></label>
      <label className="text-sm">Sampai tanggal<input type="date" className="mt-1 h-10 w-full rounded-md border bg-background px-3" value={to} onChange={e=>{setTo(e.target.value);setPage(1)}}/></label>
      <label className="text-sm">Shift<select className="mt-1 h-10 w-full rounded-md border bg-background px-3" value={shift} onChange={e=>{setShift(e.target.value);setPage(1)}}><option value="ALL">Semua Shift</option><option value="DAY">Shift 1</option><option value="NIGHT">Shift 2</option></select></label>
      <label className="text-sm sm:col-span-3">Pengawas<select className="mt-1 h-10 w-full rounded-md border bg-background px-3" value={nik} onChange={e=>{setNik(e.target.value);setPage(1)}}><option value="ALL">Semua Pengawas</option>{[...new Map(reports.filter(r=>r.nik).map(r=>[r.nik!,r.supervisorName])).entries()].map(([n,name])=><option key={n} value={n}>{n} — {name}</option>)}</select></label>
      <div className="sm:col-span-3"><Button onClick={()=>void load()} disabled={loading}>{loading?"Memuat...":"Terapkan Filter"}</Button></div>
    </section>
    {error && <p className="text-sm text-destructive">{error}</p>}
    <section className="grid gap-3 sm:grid-cols-4">
      <div className="rounded-lg border p-4"><p className="text-sm text-muted-foreground">Total laporan</p><p className="mt-1 text-2xl font-bold">{reports.length}</p></div>
      <div className="rounded-lg border p-4"><p className="text-sm text-muted-foreground">Kesesuaian</p><p className="mt-1 text-2xl font-bold text-emerald-600">{percent}%</p></div>
      <div className="rounded-lg border p-4"><p className="text-sm text-muted-foreground">Sesuai</p><p className="mt-1 text-2xl font-bold">{compliant}</p></div>
      <div className="rounded-lg border p-4"><p className="text-sm text-muted-foreground">Tidak sesuai</p><p className="mt-1 text-2xl font-bold">{nonCompliant}</p></div>
    </section>
    <section className="rounded-lg border bg-card p-4 space-y-3">
      <div><h2 className="font-semibold">Tren Kesesuaian Harian</h2><p className="text-xs text-muted-foreground">Persentase item tema yang berstatus sesuai per tanggal pelaksanaan.</p></div>
      {trend.length ? <div className="flex h-48 items-end gap-2 overflow-x-auto border-b px-2 pt-3">{trend.map(t=><div key={t.date} className="flex h-full min-w-8 flex-1 flex-col items-center justify-end gap-1"><span className="text-[10px] text-muted-foreground">{t.percent}%</span><div className="w-full max-w-10 rounded-t bg-primary/80" style={{height:`${Math.max(t.percent,2)}%`}}/><span className="text-[10px] text-muted-foreground">{t.date}</span></div>)}</div> : <p className="text-sm text-muted-foreground">Belum ada data pada periode ini.</p>}
    </section>
    <section className="space-y-2">
      <div className="flex items-center justify-between"><h2 className="font-semibold">Riwayat Laporan</h2><span className="text-xs text-muted-foreground">{totalReports} laporan</span></div>
      <div className="overflow-x-auto rounded-lg border"><table className="w-full min-w-[850px] text-sm"><thead className="bg-muted/50"><tr>{["Tanggal & Shift","NIK Pengawas","Nama Pengawas","Sesuai","Tidak sesuai","Detail"].map(x=><th key={x} className="px-3 py-3 text-left font-semibold">{x}</th>)}</tr></thead><tbody>{reports.map(r=><tr key={r.id} className="border-t"><td className="px-3 py-3">{r.scheduleDate} · {r.shift==="DAY"?"Shift 1":"Shift 2"}</td><td className="px-3 py-3">{r.nik ?? "-"}</td><td className="px-3 py-3">{r.supervisorName}</td><td className="px-3 py-3 text-emerald-700">{r.compliantCount}</td><td className="px-3 py-3 text-red-600">{r.nonCompliantCount}</td><td className="px-3 py-3"><Button variant="outline" size="icon" aria-label="Lihat detail laporan" onClick={()=>setSelected(r)}><Eye className="h-4 w-4"/></Button></td></tr>)}{!loading && reports.length===0 && <tr><td colSpan={6} className="px-3 py-8 text-center text-muted-foreground">Belum ada laporan pada periode ini.</td></tr>}</tbody></table></div>
      {totalPages > 1 && <div className="flex items-center justify-between gap-3 text-sm"><span className="text-muted-foreground">Halaman {page} dari {totalPages} · {totalReports} laporan</span><div className="flex gap-2"><Button variant="outline" size="sm" disabled={page<=1 || loading} onClick={()=>setPage(p=>Math.max(1,p-1))}>Sebelumnya</Button><Button variant="outline" size="sm" disabled={page>=totalPages || loading} onClick={()=>setPage(p=>p+1)}>Berikutnya</Button></div></div>}
    </section>
    {selected && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4" onMouseDown={e=>{if(e.target===e.currentTarget)setSelected(null);}}><section role="dialog" aria-modal="true" aria-labelledby="p5m-detail-title" className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-background shadow-xl"><div className="sticky top-0 flex items-center justify-between border-b bg-background px-5 py-4"><div><h2 id="p5m-detail-title" className="text-lg font-semibold">Detail Laporan P5M</h2><p className="text-xs text-muted-foreground">{selected.scheduleDate} · {selected.shift==="DAY"?"Shift 1":"Shift 2"}</p></div><Button variant="ghost" size="icon" onClick={()=>setSelected(null)}><X className="h-4 w-4"/></Button></div><div className="space-y-5 p-5"><div className="grid gap-3 sm:grid-cols-2">{[["NIK Pengawas",selected.nik??"-"],["Nama Pengawas",selected.supervisorName],["Waktu Laporan",new Date(selected.submittedAt).toLocaleString("id-ID")],["Jadwal",selected.scheduleTitle]].map(([a,b])=><div key={a}><p className="text-xs text-muted-foreground">{a}</p><p className="font-medium">{b}</p></div>)}</div><div className="space-y-3"><h3 className="font-semibold">Detail Pelaksanaan</h3>{selected.items.map((item,i)=><div key={item.id} className="rounded-lg border p-3 space-y-2"><p className="font-medium">{i+1}. {item.planTitle}</p><p className="text-sm">Status: <span className={item.isCompliant?"text-emerald-700":"text-red-600"}>{item.isCompliant?"Sesuai":"Tidak sesuai"}</span></p><p className="text-sm"><span className="text-muted-foreground">Tema Aktual: </span>{item.actualTitle||item.planTitle||"-"}</p><p className="text-sm"><span className="text-muted-foreground">Keterangan: </span>{item.notes||"-"}</p></div>)}</div><div className="grid gap-3 sm:grid-cols-2"><div><p className="text-xs text-muted-foreground">Alasan keterlambatan</p><p className="text-sm">{selected.lateReason||"-"}</p></div><div><p className="text-xs text-muted-foreground">Catatan umum</p><p className="text-sm">{selected.generalNotes||"-"}</p></div></div></div><div className="border-t p-4 text-right"><Button onClick={()=>setSelected(null)}>Tutup</Button></div></section></div>}
  </main>;
}
