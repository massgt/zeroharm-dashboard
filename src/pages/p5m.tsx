import { useEffect, useState } from "react";
import { customFetch } from "@/api-client/custom-fetch";
import { useAuth } from "@/auth/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Eye, X, CalendarDays, ClipboardList, Clock3, ShieldCheck } from "lucide-react";

type ScheduleItem = { id: string; sequenceNo: number; activityTitle: string; activityDetail?: string | null; location?: string | null };
type Schedule = { id: string; scheduleDate: string; title: string; notes?: string | null; status: string; items?: ScheduleItem[] };
type ShiftLock = { shift: string; nik?: string | null; supervisorName: string; submittedAt: string; actualTitle?: string | null };
type ScheduleDetail = Schedule & { items: ScheduleItem[]; shiftLocks?: ShiftLock[] };
type ReportItem = { scheduleItemId: string; isCompliant: boolean; actualTitle: string; notes: string };
type HistoryResponse = { data: HistoryReport[]; total: number; page: number; pageSize: number; totalPages: number };
type HistoryReport = {
  id: string; scheduleDate: string; shift: string; submittedAt: string; lateReason?: string | null;
  generalNotes?: string | null; nik?: string | null; supervisorName: string; items: Array<{
    id: string; planTitle: string; isCompliant: boolean; actualTitle?: string | null; notes?: string | null;
  }>; compliantCount: number; nonCompliantCount: number;
};
const localToday = () => { const d=new Date(); return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-"); };

export default function P5M() {
  const { role, isAuthenticated } = useAuth();
  const { toast } = useToast();
  const canReport = ["admin", "pjo", "supervisor"].includes(role);
  const [date, setDate] = useState(localToday());
  const [detail, setDetail] = useState<ScheduleDetail | null>(null);
  const [shift, setShift] = useState<"DAY" | "NIGHT" | "MOBILE">("DAY");
  const [conflictLock, setConflictLock] = useState<ShiftLock | null>(null);
  const [lateReason, setLateReason] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<Record<string, ReportItem>>({});
  const [history, setHistory] = useState<HistoryReport[]>([]);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyTotal, setHistoryTotal] = useState(0);
  const historyPageSize = 10;
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [selectedHistory, setSelectedHistory] = useState<HistoryReport | null>(null);
  const [scheduleListOpen, setScheduleListOpen] = useState(false);
  const [scheduleList, setScheduleList] = useState<Schedule[]>([]);
  const [scheduleListPage, setScheduleListPage] = useState(1);
  const [scheduleListLoading, setScheduleListLoading] = useState(false);
  const [scheduleMonth, setScheduleMonth] = useState(String(new Date().getMonth() + 1).padStart(2, "0"));
  const [scheduleYear, setScheduleYear] = useState(String(new Date().getFullYear()));
  const scheduleListPageSize = 10;
  const scheduleYears = [...new Set(scheduleList.map(row => row.scheduleDate.slice(0, 4)))].sort();
  const filteredScheduleList = scheduleList.filter(row => row.scheduleDate.startsWith(`${scheduleYear}-${scheduleMonth}-`)).sort((a, b) => a.scheduleDate.localeCompare(b.scheduleDate));
  const scheduleListTotalPages = Math.max(1, Math.ceil(filteredScheduleList.length / scheduleListPageSize));

  async function loadForDate(selectedDate: string) {
    setLoading(true); setError(""); setDetail(null); setConflictLock(null);
    try {
      const schedules = await customFetch<Schedule[]>(`/api/p5m/schedules?from=${selectedDate}&to=${selectedDate}`, { responseType: "json", credentials: "include" });
      const schedule = schedules.find(row => row.scheduleDate === selectedDate && row.status === "published");
      if (schedule) {
        const result = await customFetch<ScheduleDetail>(`/api/p5m/schedules/${schedule.id}`, { responseType: "json", credentials: "include" });
        setDetail(result);
        setItems(Object.fromEntries(result.items.map(item => [item.id, { scheduleItemId: item.id, isCompliant: true, actualTitle: item.activityTitle, notes: "" }])));
      }
      const reports = await customFetch<HistoryResponse>(`/api/p5m/reports?from=${selectedDate}&to=${selectedDate}&page=${historyPage}&pageSize=${historyPageSize}`, { responseType: "json", credentials: "include" });
      setHistory(reports.data); setHistoryTotal(reports.total);
    } catch (err) { setError(err instanceof Error ? err.message : "Gagal memuat data P5M."); }
    finally { setLoading(false); }
  }

  useEffect(() => {
    if (!isAuthenticated || !canReport) { setLoading(false); return; }
    void loadForDate(date);
  }, [isAuthenticated, role, date, historyPage]);

  async function openScheduleList() {
    setScheduleListOpen(true);
    setScheduleListPage(1);
    setScheduleMonth(date.slice(5, 7));
    setScheduleYear(date.slice(0, 4));
    if (scheduleList.length) return;
    setScheduleListLoading(true);
    try {
      const rows = await customFetch<Schedule[]>("/api/p5m/schedules?from=2026-01-01&to=2027-12-31", { responseType: "json", credentials: "include" });
      setScheduleList(rows.filter(row => row.status !== "archived").sort((a, b) => a.scheduleDate.localeCompare(b.scheduleDate)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat daftar tema P5M.");
      setScheduleListOpen(false);
    } finally {
      setScheduleListLoading(false);
    }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!detail) return;
    const existingLock = detail.shiftLocks?.find(lock => lock.shift === shift);
    if (existingLock) { setConflictLock(existingLock); return; }
    setSubmitting(true); setError("");
    try {
      await customFetch("/api/p5m/submissions", {
        method: "POST",
        body: JSON.stringify({ scheduleId: detail.id, shift, lateReason, notes, items: detail.items.map(item => items[item.id]) }),
        responseType: "json", credentials: "include",
      });
      toast({ title: "Laporan P5M berhasil dikirim" });
      await loadForDate(date);
    } catch (err) { setError(err instanceof Error ? err.message : "Gagal mengirim laporan P5M."); await loadForDate(date); }
    finally { setSubmitting(false); }
  }

  const selectedShiftLock = detail?.shiftLocks?.find(lock => lock.shift === shift) ?? null;

  if (!isAuthenticated) return <div className="rounded-lg border p-6">Silakan login untuk mengakses P5M.</div>;
  if (!canReport) return <div className="rounded-lg border p-6">Akun Anda tidak memiliki akses P5M.</div>;

  return <main className="mx-auto max-w-4xl space-y-5">
    <header><h1 className="text-2xl font-bold">Pelaporan P5M</h1><p className="mt-1 text-sm text-muted-foreground">Pilih tanggal aktual dan shift, lalu lengkapi laporan pelaksanaan P5M.</p></header>
    <section className="grid gap-3 rounded-lg border bg-card p-4 sm:grid-cols-2">
      <div><label className="mb-1 block text-sm font-medium">Tanggal P5M</label><Input type="date" value={date} onChange={e=>setDate(e.target.value)}/><p className="mt-1 text-xs text-muted-foreground">Default mengikuti tanggal hari ini.</p></div>
      <div><label className="mb-1 block text-sm font-medium">Shift</label><select className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={shift} onChange={e=>{const next=e.target.value as "DAY"|"NIGHT"|"MOBILE";setShift(next);setConflictLock(detail?.shiftLocks?.find(lock=>lock.shift===next)??null)}}><option value="DAY">Shift 1</option><option value="NIGHT">Shift 2</option><option value="MOBILE">Tim Mobile</option></select></div>
    </section>
    <div className="flex justify-end"><Button type="button" variant="outline" className="gap-2" onClick={() => void openScheduleList()}><ClipboardList className="h-4 w-4"/> Lihat Jadwal Tema P5M</Button></div>
    {loading ? <p className="text-sm text-muted-foreground">Memuat jadwal dan riwayat...</p> : !detail ? <div className="rounded-lg border p-5 text-sm text-muted-foreground">Belum ada jadwal P5M yang dipublikasikan untuk tanggal {date}.</div> : <>
      {detail.notes && <p className="text-sm text-muted-foreground">{detail.notes}</p>}
      <form onSubmit={submit} className="space-y-4">
        {detail.items.map((item,index)=><section key={item.id} className="space-y-4 rounded-xl border bg-card p-5 shadow-sm">
          <div><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Tema Plan</p><p className="font-medium">{index+1}. {item.activityTitle}</p>{item.activityDetail&&<p className="mt-1 text-sm text-muted-foreground">{item.activityDetail}</p>}</div>
          <div className="space-y-2"><p className="text-sm font-medium">Status pelaksanaan tema</p><div className="flex flex-wrap gap-4 text-sm">
            <label className="flex items-center gap-2"><input type="radio" name={item.id} checked={items[item.id]?.isCompliant===true} onChange={()=>setItems(old=>({...old,[item.id]:{...old[item.id],isCompliant:true,actualTitle:item.activityTitle}}))}/>Sesuai</label>
            <label className="flex items-center gap-2"><input type="radio" name={item.id} checked={items[item.id]?.isCompliant===false} onChange={()=>setItems(old=>({...old,[item.id]:{...old[item.id],isCompliant:false,actualTitle:""}}))}/>Tidak sesuai</label>
          </div></div>
          <div className="rounded-md bg-muted/40 p-3 space-y-1"><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Tema Aktual</p>{items[item.id]?.isCompliant===true?<p className="text-sm font-medium">{item.activityTitle}</p>:<Input placeholder="Ketik tema aktual yang disampaikan" value={items[item.id]?.actualTitle??""} onChange={e=>setItems(old=>({...old,[item.id]:{...old[item.id],actualTitle:e.target.value}}))} required/>}</div>
          <Input placeholder="Keterangan (opsional)" value={items[item.id]?.notes??""} onChange={e=>setItems(old=>({...old,[item.id]:{...old[item.id],notes:e.target.value}}))}/>
        </section>)}
        <section className="space-y-3 rounded-xl border bg-card p-5 shadow-sm"><div className="flex items-center gap-2 text-sm font-semibold"><Clock3 className="h-4 w-4 text-muted-foreground"/> Informasi Tambahan</div><Input value={lateReason} onChange={e=>setLateReason(e.target.value)} placeholder="Alasan keterlambatan (wajib jika melaporkan tanggal sebelumnya)"/><Input value={notes} onChange={e=>setNotes(e.target.value)} placeholder="Catatan umum (opsional)"/></section>
        {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
        {selectedShiftLock && <div role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100"><b>Laporan untuk tanggal dan shift ini sudah dibuat.</b><p className="mt-1">{selectedShiftLock.supervisorName} · NIK {selectedShiftLock.nik ?? "-"} · {new Date(selectedShiftLock.submittedAt).toLocaleString("id-ID")}</p><p className="mt-1">Tema: {selectedShiftLock.actualTitle || "Tema aktual belum tersedia"}</p></div>}
        <Button type="submit" className="w-full" disabled={submitting || Boolean(selectedShiftLock)}>{submitting?"Mengirim...":"Kirim Laporan P5M"}</Button>
      </form>
    </>}
    <section className="space-y-2"><div className="flex items-center justify-between"><h2 className="font-semibold">Riwayat Laporan Saya</h2><span className="text-xs text-muted-foreground">{historyTotal} laporan</span></div>
      <div className="overflow-x-auto rounded-lg border"><table className="w-full min-w-[680px] text-sm"><thead className="bg-muted/50"><tr>{["Tanggal & Shift","NIK Pengawas","Nama Pengawas","Sesuai","Tidak sesuai","Detail"].map(x=><th key={x} className="px-3 py-3 text-left">{x}</th>)}</tr></thead><tbody>{history.map(r=><tr key={r.id} className="border-t"><td className="px-3 py-3">{r.scheduleDate} · {r.shift==="DAY"?"Shift 1":r.shift==="NIGHT"?"Shift 2":"Tim Mobile"}</td><td className="px-3 py-3">{r.nik??"-"}</td><td className="px-3 py-3">{r.supervisorName}</td><td className="px-3 py-3 text-emerald-700">{r.compliantCount}</td><td className="px-3 py-3 text-red-600">{r.nonCompliantCount}</td><td className="px-3 py-3"><Button size="icon" variant="outline" aria-label="Lihat detail" onClick={()=>setSelectedHistory(r)}><Eye className="h-4 w-4"/></Button></td></tr>)}{!history.length&&<tr><td colSpan={6} className="px-3 py-6 text-center text-muted-foreground">Belum ada riwayat laporan untuk tanggal ini.</td></tr>}</tbody></table></div>
      {historyTotal > historyPageSize && <div className="flex items-center justify-between gap-3 text-sm"><span className="text-muted-foreground">Halaman {historyPage} dari {Math.ceil(historyTotal/historyPageSize)}</span><div className="flex gap-2"><Button variant="outline" size="sm" disabled={historyPage<=1 || loading} onClick={()=>setHistoryPage(p=>Math.max(1,p-1))}>Sebelumnya</Button><Button variant="outline" size="sm" disabled={historyPage>=Math.ceil(historyTotal/historyPageSize) || loading} onClick={()=>setHistoryPage(p=>p+1)}>Berikutnya</Button></div></div>}
    </section>
    {scheduleListOpen && <div className="fixed inset-0 z-[105] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm sm:p-5" onMouseDown={e=>{if(e.target===e.currentTarget)setScheduleListOpen(false);}}><section role="dialog" aria-modal="true" aria-labelledby="p5m-schedule-list-title" className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border bg-background shadow-2xl"><header className="relative overflow-hidden bg-gradient-to-r from-slate-950 to-blue-950 px-5 py-5 text-white sm:px-6"><div className="absolute -right-8 -top-12 h-36 w-36 rounded-full bg-blue-400/10 blur-2xl"/><div className="relative flex items-start justify-between gap-3"><div><div className="mb-2 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[10px] tracking-wide text-blue-100"><CalendarDays className="h-3 w-3"/> MASTER SCHEDULE</div><h2 id="p5m-schedule-list-title" className="text-xl font-semibold tracking-tight">Jadwal Tema P5M</h2><p className="mt-1 text-sm text-slate-300">Pilih periode untuk melihat tema Plan berdasarkan tanggal pelaksanaan.</p></div><Button type="button" size="icon" variant="ghost" className="relative text-white hover:bg-white/10 hover:text-white" aria-label="Tutup" onClick={()=>setScheduleListOpen(false)}><X className="h-5 w-5"/></Button></div></header><div className="space-y-4 overflow-y-auto p-4 sm:p-5"><div className="grid gap-3 rounded-xl border bg-muted/20 p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end"><div><label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Bulan</label><select className="h-10 w-full rounded-lg border bg-background px-3 text-sm" value={scheduleMonth} onChange={e=>{setScheduleMonth(e.target.value);setScheduleListPage(1);}}>{Array.from({length:12},(_,i)=>{const value=String(i+1).padStart(2,"0");return <option key={value} value={value}>{new Date(2026,i,1).toLocaleDateString("id-ID",{month:"long"})}</option>;})}</select></div><div><label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Tahun</label><select className="h-10 w-full rounded-lg border bg-background px-3 text-sm" value={scheduleYear} onChange={e=>{setScheduleYear(e.target.value);setScheduleListPage(1);}}>{(scheduleYears.length?scheduleYears:[String(new Date().getFullYear())]).map(year=><option key={year} value={year}>{year}</option>)}</select></div><div className="flex h-10 items-center rounded-lg bg-blue-50 px-3 text-xs font-medium text-blue-800 dark:bg-blue-950/40 dark:text-blue-200">{filteredScheduleList.length} jadwal</div></div>{scheduleListLoading?<div className="py-12 text-center text-sm text-muted-foreground">Memuat jadwal P5M...</div>:filteredScheduleList.length===0?<div className="rounded-xl border border-dashed p-10 text-center"><CalendarDays className="mx-auto mb-3 h-8 w-8 text-muted-foreground/60"/><p className="font-medium">Belum ada jadwal pada periode ini</p><p className="mt-1 text-sm text-muted-foreground">Silakan pilih bulan atau tahun lainnya.</p></div>:<div className="overflow-hidden rounded-xl border"><div className="grid grid-cols-[minmax(130px,0.8fr)_minmax(0,2fr)] bg-muted/60 px-4 py-3 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"><span>Tanggal Pelaksanaan</span><span>Tema Plan</span></div><div className="divide-y">{filteredScheduleList.slice((scheduleListPage-1)*scheduleListPageSize,scheduleListPage*scheduleListPageSize).map((row,index)=><div key={row.id} className="grid grid-cols-[minmax(130px,0.8fr)_minmax(0,2fr)] items-center gap-3 px-4 py-3.5 transition-colors hover:bg-muted/30"><div><p className="text-sm font-semibold">{new Date(row.scheduleDate+"T00:00:00").toLocaleDateString("id-ID",{day:"2-digit",month:"short",year:"numeric"})}</p><p className="mt-0.5 text-[10px] text-muted-foreground">Jadwal #{(scheduleListPage-1)*scheduleListPageSize+index+1}</p></div><div className="text-sm font-medium leading-relaxed">{row.items?.map(item=>item.activityTitle).join(" · ")||"Tema belum diisi"}</div></div>)}</div></div>}</div>{filteredScheduleList.length>scheduleListPageSize&&<footer className="flex flex-wrap items-center justify-between gap-3 border-t bg-muted/10 px-4 py-3.5 sm:px-5"><span className="text-xs text-muted-foreground">Menampilkan {(scheduleListPage-1)*scheduleListPageSize+1}–{Math.min(scheduleListPage*scheduleListPageSize,filteredScheduleList.length)} dari {filteredScheduleList.length} jadwal · Halaman {scheduleListPage}/{scheduleListTotalPages}</span><div className="flex gap-2"><Button size="sm" variant="outline" disabled={scheduleListPage<=1} onClick={()=>setScheduleListPage(page=>Math.max(1,page-1))}>Sebelumnya</Button><Button size="sm" disabled={scheduleListPage>=scheduleListTotalPages} onClick={()=>setScheduleListPage(page=>Math.min(scheduleListTotalPages,page+1))}>Berikutnya</Button></div></footer>}</section></div>}
    {conflictLock && <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/55 p-4"><section role="alertdialog" aria-modal="true" className="w-full max-w-md rounded-xl border bg-background p-5 shadow-2xl"><div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300"><X className="h-5 w-5"/></div><h2 className="text-lg font-semibold">Laporan P5M sudah dibuat</h2><p className="mt-2 text-sm text-muted-foreground">Tanggal {date} untuk {conflictLock.shift==="DAY"?"Shift 1":conflictLock.shift==="NIGHT"?"Shift 2":"Tim Mobile"} sudah dilaporkan oleh:</p><div className="mt-3 rounded-lg bg-muted/50 p-3"><p className="font-semibold">{conflictLock.supervisorName}</p><p className="text-sm text-muted-foreground">NIK: {conflictLock.nik ?? "—"}</p><p className="mt-1 text-sm">Waktu: {new Date(conflictLock.submittedAt).toLocaleString("id-ID")}</p><p className="text-sm">Tema: {conflictLock.actualTitle || "Tema aktual belum tersedia"}</p></div><p className="mt-3 text-sm text-muted-foreground">Untuk mencegah data ganda, laporan kedua pada tanggal dan shift yang sama tidak dapat dikirim.</p><div className="mt-5 flex justify-end"><Button onClick={()=>setConflictLock(null)}>Mengerti</Button></div></section></div>}
    {selectedHistory&&<div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4" onMouseDown={e=>{if(e.target===e.currentTarget)setSelectedHistory(null);}}><section role="dialog" aria-modal="true" className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl bg-background shadow-xl"><div className="flex items-center justify-between border-b p-4"><div><h2 className="font-semibold">Detail Riwayat P5M</h2><p className="text-xs text-muted-foreground">{selectedHistory.scheduleDate} · {selectedHistory.shift==="DAY"?"Shift 1":selectedHistory.shift==="NIGHT"?"Shift 2":"Tim Mobile"}</p></div><Button variant="ghost" size="icon" onClick={()=>setSelectedHistory(null)}><X className="h-4 w-4"/></Button></div><div className="space-y-4 p-4"><div className="grid gap-2 sm:grid-cols-2"><p className="text-sm">NIK: <b>{selectedHistory.nik??"-"}</b></p><p className="text-sm">Nama: <b>{selectedHistory.supervisorName}</b></p><p className="text-sm">Waktu: <b>{new Date(selectedHistory.submittedAt).toLocaleString("id-ID")}</b></p></div>{selectedHistory.items.map((it,i)=><div key={it.id} className="rounded-lg border p-3 text-sm space-y-1"><b>{i+1}. {it.planTitle}</b><p>Status: {it.isCompliant?"Sesuai":"Tidak sesuai"}</p><p>Tema aktual: {it.actualTitle||it.planTitle||"-"}</p><p>Keterangan: {it.notes||"-"}</p></div>)}<p className="text-sm">Alasan keterlambatan: {selectedHistory.lateReason||"-"}</p><p className="text-sm">Catatan umum: {selectedHistory.generalNotes||"-"}</p></div><div className="border-t p-4 text-right"><Button onClick={()=>setSelectedHistory(null)}>Tutup</Button></div></section></div>}
  </main>;
}
