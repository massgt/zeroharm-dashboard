import { useEffect, useState } from "react";
import { customFetch } from "@/api-client/custom-fetch";
import { useAuth } from "@/auth/auth-context";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { DataLoading } from "@/components/data-loading";
import { AlertTriangle, CalendarClock, RefreshCw, FileSpreadsheet, Eye, X, Trash2 } from "lucide-react";
import ExcelJS from "exceljs";

type Metric = { submitted: number; onTime: number; late: number; percent: number };
type DisciplineData = {
  period: string; from: string | null; to: string | null; scope: string; note: string;
  metrics: {
    ftw: Metric; p5m: Metric;
    approval: { decided: number; onTime: number; late: number; percent: number; overduePending: number; queued: number };
    rejected: number; pending: number;
  };
  ftw: Array<{ id: string; nik: string; name: string | null; eventDate: string; shiftLabel: string; submittedAt: string; submitStatus: string; lateReason: string | null; approvalStatus: string; approvedAt: string | null; approvalTimeliness: string | null; assignedSupervisorUserId: string | null; supervisorName: string | null; supervisorNik: string | null; approvalNote: string | null; deadline: string | null }>;
  p5m: Array<{ id: string; nik: string | null; name: string | null; scheduleDate: string; shiftLabel: string; submittedAt: string; submitStatus: string; lateReason: string | null }>;
  overduePending: Array<{ id: string; nik: string; name: string | null; eventDate: string; shiftLabel: string; submittedAt: string }>;
  queued: Array<{ id: string; nik: string; name: string | null; eventDate: string; shiftLabel: string }>;
  trend: Array<{ date: string; ftwPercent: number; p5mPercent: number; ftwCount: number; p5mCount: number }>;
  approvalLate: Array<{ id: string; nik: string; name: string | null; eventDate: string; shiftLabel: string; approvedAt: string | null; submittedAt: string; submitStatus: string; supervisorName: string | null; supervisorNik: string | null; lateReason: string | null; approvalNote: string | null; approvalStatus: string; deadline: string | null }>;
};

const dateLabel = (value: string) => new Date(value).toLocaleString("id-ID", { timeZone: "Asia/Makassar", dateStyle: "medium", timeStyle: "short" });
const dayLabel = (value: string) => new Date(value + "T00:00:00").toLocaleDateString("id-ID", { dateStyle: "medium" });

function PaginationControls({ page, total, pageSize, onPageChange }: { page: number; total: number; pageSize: number; onPageChange: (page: number) => void }) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  if (total <= pageSize) return null;
  return <div className="flex flex-col gap-2 border-t px-3 py-3 sm:flex-row sm:items-center sm:justify-between">
    <p className="text-xs text-muted-foreground">Menampilkan {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} dari {total} data</p>
    <div className="flex items-center gap-2">
      <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>Sebelumnya</Button>
      <span className="text-xs text-muted-foreground">Halaman {page} dari {pageCount}</span>
      <Button size="sm" variant="outline" disabled={page >= pageCount} onClick={() => onPageChange(page + 1)}>Berikutnya</Button>
    </div>
  </div>;
}

function MetricCard({ title, metric }: { title: string; metric: Metric }) {
  return <article className="rounded-xl border bg-card p-4 shadow-sm">
    <p className="text-sm font-medium text-muted-foreground">{title}</p>
    <p className="mt-2 text-3xl font-bold">{metric.percent}%</p>
    <p className="mt-1 text-xs text-muted-foreground">{metric.onTime} tepat waktu dari {metric.submitted} laporan · {metric.late} terlambat</p>
    <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-emerald-500" style={{ width: metric.percent + "%" }}/></div>
  </article>;
}

export default function ReportDiscipline() {
  const { role, isAuthenticated } = useAuth();
  const isAdmin = role === "admin";
  const [period, setPeriod] = useState("MONTHLY");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [shift, setShift] = useState("ALL");
  const [data, setData] = useState<DisciplineData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const pageSize = 10;
  const [overduePendingPage, setOverduePendingPage] = useState(1);
  const [approvalLatePage, setApprovalLatePage] = useState(1);
  const [ftwLatePage, setFtwLatePage] = useState(1);
  const [p5mLatePage, setP5mLatePage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<{ type: "ftw" | "p5m"; id: string; label: string } | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteSuccessOpen, setDeleteSuccessOpen] = useState(false);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);
  const [detailTarget, setDetailTarget] = useState<DisciplineData["ftw"][number] | null>(null);

  const customRangeIncomplete = period === "CUSTOM" && (!from || !to);
  const customRangeInvalid = period === "CUSTOM" && !!from && !!to && from > to;

  function deleteHistory(type: "ftw" | "p5m", id: string) {
    if (!isAdmin) return;
    setDeleteTarget({ type, id, label: type === "ftw" ? "riwayat FTW" : "riwayat P5M" });
    setDeleteConfirmOpen(true);
  }

  async function confirmDeleteHistory() {
    if (!isAdmin || !deleteTarget) return;
    setDeleteSubmitting(true);
    try {
      await customFetch("/api/report-discipline/" + deleteTarget.type + "/" + encodeURIComponent(deleteTarget.id), {
        method: "DELETE", responseType: "json", credentials: "include",
      });
      setDeleteConfirmOpen(false);
      await load();
      setDeleteSuccessOpen(true);
    } catch (error) {
      setDeleteConfirmOpen(false);
      setError(error instanceof Error ? error.message : "Riwayat gagal dihapus.");
    } finally {
      setDeleteSubmitting(false);
      setDeleteTarget(null);
    }
  }

  async function load() {
    if (customRangeIncomplete) {
      setError("Lengkapi tanggal awal dan tanggal akhir terlebih dahulu.");
      setLoading(false);
      return;
    }
    if (customRangeInvalid) {
      setError("Tanggal akhir tidak boleh lebih awal dari tanggal mulai.");
      setLoading(false);
      return;
    }
    setLoading(true); setError("");
    try {
      const params = new URLSearchParams({ period, shift });
      if (period === "CUSTOM") { params.set("from", from); params.set("to", to); }
      const result = await customFetch<DisciplineData>("/api/report-discipline?" + params.toString(), { responseType: "json", credentials: "include" });
      setData(result);
      setOverduePendingPage(1);
      setApprovalLatePage(1);
      setFtwLatePage(1);
      setP5mLatePage(1);
    } catch (err) { setError(err instanceof Error ? err.message : "Gagal memuat monitoring kedisiplinan."); }
    finally { setLoading(false); }
  }
  async function exportExcel() {
    if (!data) return;
    const workbook = new ExcelJS.Workbook();
    workbook.creator = "Zero Harm 2.0";
    const summary = workbook.addWorksheet("Rekap");
    summary.addRows([["MONITORING KEDISIPLINAN PELAPORAN"],["Periode",data.period],["Dari",data.from ?? "Seluruh periode"],["Sampai",data.to ?? "Seluruh periode"],["Shift",shift],[],["Indikator","Total","Tepat Waktu","Terlambat","Persentase"],["Submit FTW",data.metrics.ftw.submitted,data.metrics.ftw.onTime,data.metrics.ftw.late,data.metrics.ftw.percent+"%"],["Submit P5M",data.metrics.p5m.submitted,data.metrics.p5m.onTime,data.metrics.p5m.late,data.metrics.p5m.percent+"%"],["Approval FTW",data.metrics.approval.decided,data.metrics.approval.onTime,data.metrics.approval.late,data.metrics.approval.percent+"%"],["FTW Ditolak",data.metrics.rejected],["FTW Menunggu Approval",data.metrics.pending],["Approval Pending Lewat H+2",data.metrics.approval.overduePending],["FTW Menunggu P5M",data.metrics.approval.queued]]);
    const addSheet = (name: string, headers: string[], rows: unknown[][]) => { const sheet=workbook.addWorksheet(name); sheet.addRow(headers); rows.forEach(row=>sheet.addRow(row)); sheet.views=[{state:"frozen",ySplit:1}]; sheet.getRow(1).font={bold:true}; sheet.columns.forEach(column=>{column.width=18;}); };
    addSheet("Detail FTW",["Tanggal","Shift","NIK","Nama","Waktu Submit","Ketepatan","Status Approval","Waktu Approval","Alasan Terlambat"],data.ftw.map(row=>[row.eventDate,row.shiftLabel,row.nik,row.name??"",row.submittedAt,row.submitStatus,row.approvalStatus,row.approvedAt??"",row.lateReason??""]));
    addSheet("Detail P5M",["Tanggal","Shift","NIK Pengawas","Nama Pengawas","Waktu Submit","Ketepatan","Alasan Terlambat"],data.p5m.map(row=>[row.scheduleDate,row.shiftLabel,row.nik??"",row.name??"",row.submittedAt,row.submitStatus,row.lateReason??""]));
    addSheet("Tren Harian",["Tanggal","Jumlah FTW","FTW Tepat Waktu (%)","Jumlah P5M","P5M Tepat Waktu (%)"],data.trend.map(row=>[row.date,row.ftwCount,row.ftwPercent,row.p5mCount,row.p5mPercent]));
    const buffer=await workbook.xlsx.writeBuffer(); const blob=new Blob([buffer],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}); const url=URL.createObjectURL(blob); const link=document.createElement("a"); link.href=url; link.download="Monitoring_Kedisiplinan_"+new Date().toISOString().slice(0,10)+".xlsx"; link.click(); URL.revokeObjectURL(url);
  }
  useEffect(() => {
    if (!isAuthenticated || !["admin", "pjo", "supervisor"].includes(role)) return;
    if (customRangeIncomplete || customRangeInvalid) {
      setLoading(false);
      setError("");
      return;
    }
    void load();
  }, [isAuthenticated, role, period, shift, from, to]);

  if (!isAuthenticated || !["admin", "pjo", "supervisor"].includes(role)) return <div className="rounded-lg border p-6">Akses monitoring kedisiplinan tidak tersedia.</div>;

  const overduePendingRows = data?.overduePending ?? [];
  const approvalLateRows = data?.approvalLate ?? [];
  const ftwLateRows = data?.ftw.filter(r => r.submitStatus === "TERLAMBAT") ?? [];
  const p5mLateRows = data?.p5m.filter(r => r.submitStatus === "TERLAMBAT") ?? [];
  const pageRows = <T,>(rows: T[], page: number) => rows.slice((page - 1) * pageSize, page * pageSize);
  const metricApproval: Metric = data ? { submitted: data.metrics.approval.decided, onTime: data.metrics.approval.onTime, late: data.metrics.approval.late, percent: data.metrics.approval.percent } : { submitted: 0, onTime: 0, late: 0, percent: 0 };
  return <main className="mx-auto w-full max-w-7xl space-y-5 pb-8">
    <header className="rounded-2xl bg-gradient-to-br from-slate-800 via-slate-900 to-blue-950 p-5 text-white shadow-lg sm:p-7">
      <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-blue-200"><CalendarClock className="h-4 w-4"/> ZERO HARM 2.0 · REPORTING DISCIPLINE</div>
      <h1 className="mt-2 text-2xl font-extrabold sm:text-3xl">Monitoring Kedisiplinan Pelaporan</h1>
      <p className="mt-2 max-w-3xl text-sm text-slate-300">Ketepatan waktu submit FTW, submit P5M, dan approval FTW berdasarkan batas H+2 jam dari awal shift.</p>
      {data && <p className="mt-3 text-xs text-slate-300">{data.scope === "SUPERVISOR" ? "Cakupan: penugasan approval FTW dan laporan P5M Anda." : "Cakupan: seluruh site."}</p>}
    </header>

    <div className="flex justify-end"><Button variant="outline" onClick={() => void exportExcel()} disabled={!data || loading}><FileSpreadsheet className="mr-2 h-4 w-4"/>Export Excel</Button></div>
    <section className="grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-4">
      <label className="text-sm">Periode<select className="mt-1 h-10 w-full rounded-md border bg-background px-3" value={period} onChange={e=>setPeriod(e.target.value)}><option value="DAILY">Harian</option><option value="WEEKLY">Mingguan</option><option value="MONTHLY">Bulanan</option><option value="ALL">Seluruh periode</option><option value="CUSTOM">Rentang tanggal</option></select></label>
      {period === "CUSTOM" && <><label className="text-sm">Dari tanggal<input type="date" className="mt-1 h-10 w-full rounded-md border bg-background px-3" value={from} onChange={e=>setFrom(e.target.value)}/></label><label className="text-sm">Sampai tanggal<input type="date" className="mt-1 h-10 w-full rounded-md border bg-background px-3" value={to} onChange={e=>setTo(e.target.value)}/></label></>}
      <label className="text-sm">Shift<select className="mt-1 h-10 w-full rounded-md border bg-background px-3" value={shift} onChange={e=>setShift(e.target.value)}><option value="ALL">Semua Shift</option><option value="DAY">Shift 1</option><option value="MOBILE">Tim Mobile</option><option value="NIGHT">Shift 2</option></select></label>
      <div className="flex items-end"><Button className="w-full" onClick={()=>void load()} disabled={loading || customRangeIncomplete || customRangeInvalid}><RefreshCw className="mr-2 h-4 w-4"/>Terapkan Filter</Button></div>
      {period === "CUSTOM" && <p className="text-xs text-muted-foreground sm:col-span-4">{customRangeInvalid ? "Tanggal akhir tidak boleh lebih awal dari tanggal mulai." : customRangeIncomplete ? "Pilih tanggal awal dan tanggal akhir untuk menerapkan filter." : "Rentang tanggal siap diterapkan."}</p>}
    </section>

    {error && <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    {loading ? <DataLoading variant="panel" title="Memuat kedisiplinan pelaporan" description="Menghitung ketepatan waktu laporan pada periode terpilih."/> : data && <>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <MetricCard title="Ketepatan Submit FTW" metric={data.metrics.ftw}/>
        <MetricCard title="Ketepatan Submit P5M" metric={data.metrics.p5m}/>
        <MetricCard title="Ketepatan Approval FTW" metric={metricApproval}/>
      </div>
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border p-4"><p className="text-xs text-muted-foreground">FTW ditolak</p><p className="mt-1 text-2xl font-bold">{data.metrics.rejected}</p></div>
        <div className="rounded-xl border p-4"><p className="text-xs text-muted-foreground">FTW menunggu approval</p><p className="mt-1 text-2xl font-bold">{data.metrics.pending}</p></div>
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4"><p className="text-xs text-amber-800">Approval melewati H+2 jam</p><p className="mt-1 text-2xl font-bold text-amber-900">{data.metrics.approval.overduePending}</p></div>
        <div className="rounded-xl border p-4"><p className="text-xs text-muted-foreground">FTW menunggu P5M (QUEUED)</p><p className="mt-1 text-2xl font-bold">{data.metrics.approval.queued}</p></div>
      </section>

      <section className="rounded-xl border p-4">
        <div className="flex items-start gap-2"><AlertTriangle className="mt-0.5 h-5 w-5 text-amber-600"/><div><h2 className="font-semibold">Catatan metode perhitungan</h2><p className="mt-1 text-sm text-muted-foreground">{data.note} Penyebut persentase hanya laporan yang sudah masuk. Approval dihitung dari keputusan selesai (disetujui/ditolak); approval pending yang melewati H+2 jam ditampilkan terpisah. Izin keterlambatan tidak mengubah waktu aktual submit.</p></div></div>
      </section>

      <section className="rounded-xl border bg-card p-4">
        <div className="mb-3"><h2 className="font-semibold">Tren ketepatan waktu harian</h2><p className="text-xs text-muted-foreground">Persentase tepat waktu berdasarkan laporan yang masuk pada setiap tanggal.</p></div>
        {data.trend.length ? <div className="flex min-h-52 items-end gap-2 overflow-x-auto border-b px-2 pt-4">{data.trend.map(item=><div key={item.date} className="flex h-48 min-w-12 flex-1 flex-col items-center justify-end gap-1"><span className="text-[10px] text-muted-foreground">F {item.ftwPercent}%</span><div className="flex h-32 w-full max-w-10 items-end gap-0.5"><div title={`FTW ${item.ftwPercent}%`} className="w-1/2 rounded-t bg-sky-500" style={{height:`${item.ftwPercent}%`}}/><div title={`P5M ${item.p5mPercent}%`} className="w-1/2 rounded-t bg-emerald-500" style={{height:`${item.p5mPercent}%`}}/></div><span className="text-[10px] text-muted-foreground">{item.date.slice(5)}</span><span className="text-[9px] text-muted-foreground">P {item.p5mPercent}%</span></div>)}</div> : <p className="py-8 text-center text-sm text-muted-foreground">Belum ada data tren pada periode ini.</p>}
        <div className="mt-3 flex gap-4 text-xs text-muted-foreground"><span className="inline-flex items-center gap-1"><i className="h-2 w-2 rounded-sm bg-sky-500"/> FTW</span><span className="inline-flex items-center gap-1"><i className="h-2 w-2 rounded-sm bg-emerald-500"/> P5M</span></div>
      </section>

      <section className="space-y-2"><h2 className="font-semibold">Approval FTW yang melewati H+2 jam</h2><div className="overflow-x-auto rounded-xl border"><table className="w-full min-w-[650px] text-sm"><thead className="bg-muted/50"><tr>{["Tanggal","Shift","NIK","Nama","Waktu Submit","Alasan","Status",...(isAdmin?["Aksi"]:[])].map(x=><th key={x} className="px-3 py-3 text-left">{x}</th>)}</tr></thead><tbody>{pageRows(overduePendingRows, overduePendingPage).map(r=><tr key={r.id} className="border-t"><td className="px-3 py-2">{dayLabel(r.eventDate)}</td><td className="px-3 py-2">{r.shiftLabel}</td><td className="px-3 py-2">{r.nik}</td><td className="px-3 py-2">{r.name ?? "—"}</td><td className="px-3 py-2">{dateLabel(r.submittedAt)}</td><td className="px-3 py-2 text-amber-700">Terlambat · Belum diputuskan</td><td className="px-3 py-2">PENDING</td>{isAdmin&&<td className="px-3 py-2"><Button size="icon" variant="ghost" className="text-red-600 hover:bg-red-50 hover:text-red-700" aria-label="Hapus riwayat" title="Hapus riwayat" onClick={()=>void deleteHistory("ftw",r.id)}><Trash2 className="h-4 w-4"/></Button></td>}</tr>)}{!data.overduePending.length && <tr><td colSpan={isAdmin?7:6} className="p-5 text-center text-muted-foreground">Tidak ada approval pending yang melewati H+2 jam.</td></tr>}</tbody></table><PaginationControls page={overduePendingPage} total={overduePendingRows.length} pageSize={pageSize} onPageChange={setOverduePendingPage}/></div></section>

      <section className="space-y-2"><h2 className="font-semibold">Approval FTW yang selesai terlambat</h2><div className="overflow-x-auto rounded-xl border"><table className="w-full min-w-[900px] text-sm"><thead className="bg-muted/50"><tr>{["Tanggal","Shift","NIK","Nama","Nama Pengawas","Waktu Approval","Status","Aksi"].map(x=><th key={x} className="px-3 py-3 text-left">{x}</th>)}</tr></thead><tbody>{pageRows(approvalLateRows, approvalLatePage).map(r=><tr key={r.id} className="border-t"><td className="px-3 py-2">{dayLabel(r.eventDate)}</td><td className="px-3 py-2">{r.shiftLabel}</td><td className="px-3 py-2">{r.nik}</td><td className="px-3 py-2">{r.name ?? "—"}</td><td className="px-3 py-2">{r.supervisorName ?? "—"}</td><td className="px-3 py-2">{r.approvedAt ? dateLabel(r.approvedAt) : "—"}</td><td className="px-3 py-2"><span className="inline-flex rounded-full bg-rose-100 px-2.5 py-1 text-xs font-medium text-rose-700">Terlambat</span></td><td className="px-3 py-2"><div className="flex items-center gap-1"><Button size="icon" variant="ghost" aria-label="Detail" title="Detail" onClick={()=>setDetailTarget(r)}><Eye className="h-4 w-4"/></Button>{isAdmin&&<Button size="icon" variant="ghost" className="text-red-600 hover:bg-red-50 hover:text-red-700" aria-label="Hapus riwayat" title="Hapus riwayat" onClick={()=>void deleteHistory("ftw",r.id)}><Trash2 className="h-4 w-4"/></Button>}</div></td></tr>)}{!data.approvalLate.length && <tr><td colSpan={isAdmin?7:6} className="p-5 text-center text-muted-foreground">Tidak ada approval selesai yang terlambat.</td></tr>}</tbody></table><PaginationControls page={approvalLatePage} total={approvalLateRows.length} pageSize={pageSize} onPageChange={setApprovalLatePage}/></div></section>

      <section className="space-y-2"><h2 className="font-semibold">Riwayat keterlambatan submit FTW</h2><div className="overflow-x-auto rounded-xl border"><table className="w-full min-w-[650px] text-sm"><thead className="bg-muted/50"><tr>{["Tanggal","Shift","NIK","Nama","Waktu Submit","Alasan","Status",...(isAdmin?["Aksi"]:[])].map(x=><th key={x} className="px-3 py-3 text-left">{x}</th>)}</tr></thead><tbody>{pageRows(ftwLateRows, ftwLatePage).map(r=><tr key={r.id} className="border-t"><td className="px-3 py-2">{dayLabel(r.eventDate)}</td><td className="px-3 py-2">{r.shiftLabel}</td><td className="px-3 py-2">{r.nik}</td><td className="px-3 py-2">{r.name ?? "—"}</td><td className="px-3 py-2">{dateLabel(r.submittedAt)}</td><td className="px-3 py-2">{r.lateReason ?? "—"}</td><td className="px-3 py-2"><span className="inline-flex rounded-full bg-rose-100 px-2.5 py-1 text-xs font-medium text-rose-700">Terlambat</span></td><td className="px-3 py-2"><div className="flex items-center gap-1"><Button size="icon" variant="ghost" aria-label="Detail" title="Detail" onClick={()=>setDetailTarget(r)}><Eye className="h-4 w-4"/></Button>{isAdmin&&<Button size="icon" variant="ghost" className="text-red-600 hover:bg-red-50 hover:text-red-700" aria-label="Hapus riwayat" title="Hapus riwayat" onClick={()=>void deleteHistory("ftw",r.id)}><Trash2 className="h-4 w-4"/></Button>}</div></td></tr>)}{!data.ftw.some(r=>r.submitStatus==="TERLAMBAT") && <tr><td colSpan={isAdmin?8:7} className="p-5 text-center text-muted-foreground">Tidak ada FTW terlambat pada periode ini.</td></tr>}</tbody></table><PaginationControls page={ftwLatePage} total={ftwLateRows.length} pageSize={pageSize} onPageChange={setFtwLatePage}/></div></section>

      <section className="space-y-2"><h2 className="font-semibold">Riwayat keterlambatan submit P5M</h2><div className="overflow-x-auto rounded-xl border"><table className="w-full min-w-[650px] text-sm"><thead className="bg-muted/50"><tr>{["Tanggal","Shift","NIK Pengawas","Nama Pengawas","Waktu Submit","Alasan",...(isAdmin?["Aksi"]:[])].map(x=><th key={x} className="px-3 py-3 text-left">{x}</th>)}</tr></thead><tbody>{pageRows(p5mLateRows, p5mLatePage).map(r=><tr key={r.id} className="border-t"><td className="px-3 py-2">{dayLabel(r.scheduleDate)}</td><td className="px-3 py-2">{r.shiftLabel}</td><td className="px-3 py-2">{r.nik ?? "—"}</td><td className="px-3 py-2">{r.name ?? "—"}</td><td className="px-3 py-2">{dateLabel(r.submittedAt)}</td><td className="px-3 py-2">{r.lateReason ?? "—"}</td>{isAdmin&&<td className="px-3 py-2"><Button size="icon" variant="ghost" className="text-red-600 hover:bg-red-50 hover:text-red-700" aria-label="Hapus riwayat P5M" title="Hapus riwayat P5M" onClick={()=>void deleteHistory("p5m",r.id)}><Trash2 className="h-4 w-4"/></Button></td>}</tr>)}{!data.p5m.some(r=>r.submitStatus==="TERLAMBAT") && <tr><td colSpan={isAdmin?7:6} className="p-5 text-center text-muted-foreground">Tidak ada P5M terlambat pada periode ini.</td></tr>}</tbody></table><PaginationControls page={p5mLatePage} total={p5mLateRows.length} pageSize={pageSize} onPageChange={setP5mLatePage}/></div></section>

    </>}

    {detailTarget && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-3" onMouseDown={e=>{if(e.target===e.currentTarget)setDetailTarget(null);}}>
      <section role="dialog" aria-modal="true" aria-labelledby="ftw-detail-title" className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-background p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3"><div><h2 id="ftw-detail-title" className="text-lg font-semibold">Detail Pelaporan FTW</h2><p className="text-sm text-muted-foreground">Rincian submit dan proses approval.</p></div><Button type="button" size="icon" variant="ghost" onClick={()=>setDetailTarget(null)} aria-label="Tutup"><X className="h-4 w-4"/></Button></div>
        {(() => { const r=detailTarget; const deadline=r.deadline?new Date(r.deadline).getTime():null; const submitted=new Date(r.submittedAt).getTime(); const approved=r.approvedAt?new Date(r.approvedAt).getTime():null; const duration=(value:number,base:number|null)=>{if(base===null||value<=base)return "Tidak terlambat";const mins=Math.floor((value-base)/60000);return Math.floor(mins/60)+" jam "+(mins%60)+" menit";}; const lateSubmit=deadline!==null&&submitted>deadline; const lateApproval=approved!==null&&deadline!==null&&approved>deadline; return <div className="mt-4 space-y-3 text-sm">
          <div className="grid gap-3 rounded-xl border p-3 sm:grid-cols-2"><p><span className="text-muted-foreground">Nama / NIK</span><br/><b>{r.name??"—"} / {r.nik}</b></p><p><span className="text-muted-foreground">Tanggal / Shift</span><br/><b>{dayLabel(r.eventDate)} · {r.shiftLabel}</b></p><p><span className="text-muted-foreground">Waktu submit</span><br/><b>{dateLabel(r.submittedAt)}</b></p><p><span className="text-muted-foreground">Batas H+2</span><br/><b>{r.deadline?dateLabel(r.deadline):"—"}</b></p><p><span className="text-muted-foreground">Nama pengawas</span><br/><b>{r.supervisorName??(r.approvalStatus==="QUEUED"?"Pengawas belum lapor P5M":"—")}</b>{r.supervisorNik&&<span className="block text-xs text-muted-foreground">NIK {r.supervisorNik}</span>}</p><p><span className="text-muted-foreground">Status approval</span><br/><b>{r.approvalStatus}</b></p></div>
          <div className="rounded-xl border p-3"><h3 className="font-semibold">Ketepatan submit FTW</h3><p>Status: <b>{lateSubmit?"Terlambat":"Tepat waktu"}</b></p><p>Durasi: <b>{deadline===null?"Batas waktu tidak tersedia":duration(submitted,deadline)}</b></p><p>Alasan: {r.lateReason??"Tidak ada alasan keterlambatan."}</p></div>
          <div className="rounded-xl border p-3"><h3 className="font-semibold">Proses approval</h3><p>Waktu approval: <b>{r.approvedAt?dateLabel(r.approvedAt):"Belum diputuskan"}</b></p><p>Status: <b>{approved===null?"Menunggu approval":lateApproval?"Terlambat":"Tepat waktu"}</b></p><p>Durasi: <b>{approved===null||deadline===null?"Belum dapat dihitung":duration(approved,deadline)}</b></p><p>Catatan: {r.approvalLateReason??r.approvalNote??"Tidak ada catatan approval."}</p></div>
          <p className="rounded-lg bg-muted p-3">{lateSubmit&&lateApproval?"Submit dan approval sama-sama terlambat.":!lateSubmit&&lateApproval?"Submit tepat waktu, tetapi approval terlambat.":lateSubmit&&!lateApproval?"Submit terlambat, tetapi approval tepat waktu.":"Submit dan approval tepat waktu."}</p>
        </div>; })()}
        <div className="mt-4 flex justify-end"><Button type="button" onClick={()=>setDetailTarget(null)}>Tutup</Button></div>
      </section>
    </div>}

    <AlertDialog open={deleteConfirmOpen} onOpenChange={open => { if (!deleteSubmitting) setDeleteConfirmOpen(open); }}>
      <AlertDialogContent className="max-w-[calc(100%-2rem)] rounded-2xl sm:max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle>Hapus riwayat pelaporan?</AlertDialogTitle>
          <AlertDialogDescription>
            {deleteTarget?.label ?? "Riwayat"} ini akan dihapus permanen dan tidak lagi dihitung dalam rekap maupun tren kedisiplinan. Tindakan ini tidak dapat dibatalkan.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleteSubmitting}>Batal</AlertDialogCancel>
          <AlertDialogAction disabled={deleteSubmitting} className="bg-red-600 hover:bg-red-700" onClick={event => { event.preventDefault(); void confirmDeleteHistory(); }}>
            {deleteSubmitting ? "Menghapus..." : "Ya, hapus riwayat"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>

    <AlertDialog open={deleteSuccessOpen} onOpenChange={setDeleteSuccessOpen}>
      <AlertDialogContent className="max-w-[calc(100%-2rem)] rounded-2xl sm:max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle>Riwayat berhasil dihapus</AlertDialogTitle>
          <AlertDialogDescription>Data pelaporan telah dihapus dan rekap kedisiplinan sudah diperbarui.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogAction onClick={() => setDeleteSuccessOpen(false)}>Tutup</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </main>;
}
