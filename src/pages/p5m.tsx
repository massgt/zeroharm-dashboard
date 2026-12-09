import { useEffect, useState } from "react";
import { customFetch } from "@/api-client/custom-fetch";
import { useAuth } from "@/auth/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Eye, X } from "lucide-react";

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
const getWitaDateTime = () => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Makassar", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date());
  const value = (type: string) => parts.find(part => part.type === type)?.value ?? "00";
  return {
    date: `${value("year")}-${value("month")}-${value("day")}`,
    minutes: Number(value("hour")) * 60 + Number(value("minute")),
  };
};
const localToday = () => getWitaDateTime().date;
const getCurrentWitaShift = (): "DAY" | "NIGHT" => {
  const { minutes } = getWitaDateTime();
  return minutes >= 7 * 60 && minutes < 19 * 60 ? "DAY" : "NIGHT";
};

export default function P5M() {
  const { role, isAuthenticated } = useAuth();
  const { toast } = useToast();
  const canReport = ["admin", "pjo", "supervisor"].includes(role);
  const [date, setDate] = useState(localToday());
  const [detail, setDetail] = useState<ScheduleDetail | null>(null);
  const [shift, setShift] = useState<"DAY" | "NIGHT" | "MOBILE">(getCurrentWitaShift);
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
  const [validationAttempted, setValidationAttempted] = useState(false);
  const [selectedHistory, setSelectedHistory] = useState<HistoryReport | null>(null);
  const [scheduleListOpen, setScheduleListOpen] = useState(false);
  const [scheduleList, setScheduleList] = useState<Schedule[]>([]);
  const [scheduleListPage, setScheduleListPage] = useState(1);
  const [scheduleListMonth, setScheduleListMonth] = useState(String(new Date().getMonth() + 1).padStart(2, "0"));
  const [scheduleListYear, setScheduleListYear] = useState(String(new Date().getFullYear()));
  const [scheduleListLoading, setScheduleListLoading] = useState(false);
  const scheduleListPageSize = 10;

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
    setScheduleListMonth(date.slice(5, 7));
    setScheduleListYear(date.slice(0, 4));
    if (scheduleList.length) return;
    setScheduleListLoading(true);
    try {
      const rows = await customFetch<Schedule[]>("/api/p5m/schedules?from=2026-01-01&to=2027-12-31", { responseType: "json", credentials: "include" });
      setScheduleList(rows.filter(row => row.status !== "archived"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat daftar tema P5M.");
      setScheduleListOpen(false);
    } finally {
      setScheduleListLoading(false);
    }
  }

  const filteredScheduleList = scheduleList
    .filter(row => row.scheduleDate.slice(5, 7) === scheduleListMonth && row.scheduleDate.slice(0, 4) === scheduleListYear)
    .sort((a, b) => a.scheduleDate.localeCompare(b.scheduleDate));
  const scheduleListTotalPages = Math.max(1, Math.ceil(filteredScheduleList.length / scheduleListPageSize));
  const visibleScheduleList = filteredScheduleList.slice((scheduleListPage - 1) * scheduleListPageSize, scheduleListPage * scheduleListPageSize);
  const scheduleListYears = [...new Set(scheduleList.map(row => row.scheduleDate.slice(0, 4)))].sort();

  const todayWita = localToday();
  const isPastEntry = date < todayWita;
  const isFutureEntry = date > todayWita;
  const currentWitaShift = getCurrentWitaShift();
  const isShiftAvailable = (value: "DAY" | "NIGHT" | "MOBILE") => {
    if (value === "MOBILE" || isPastEntry) return true;
    if (isFutureEntry) return false;
    return value === currentWitaShift;
  };

  useEffect(() => {
    if (date === todayWita && (shift === "DAY" || shift === "NIGHT") && !isShiftAvailable(shift)) {
      setShift(currentWitaShift);
      setConflictLock(detail?.shiftLocks?.find(lock => lock.shift === currentWitaShift) ?? null);
    }
  }, [date, currentWitaShift]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!detail) return;
    setValidationAttempted(true);

    const missingLateReason = isPastEntry && !lateReason.trim();
    const missingActualTitle = detail.items.some(item =>
      items[item.id]?.isCompliant === false && !items[item.id]?.actualTitle?.trim()
    );
    if (isFutureEntry || !isShiftAvailable(shift)) {
      const message = "Pelaporan hanya dapat dilakukan pada shift yang sedang berjalan sesuai waktu WITA.";
      setError(message);
      toast({ title: "Shift belum dimulai", description: message, variant: "destructive" });
      return;
    }
    if (missingLateReason || missingActualTitle) {
      const message = missingLateReason
        ? "Alasan keterlambatan wajib diisi untuk pelaporan tanggal sebelumnya."
        : "Tema aktual wajib diisi untuk setiap tema yang dinyatakan tidak sesuai.";
      setError(message);
      toast({ title: "Data wajib belum lengkap", description: message, variant: "destructive" });
      return;
    }

    const existingLock = detail.shiftLocks?.find(lock => lock.shift === shift);
    if (existingLock) { setConflictLock(existingLock); return; }
    setSubmitting(true); setError("");
    try {
      await customFetch("/api/p5m/submissions", {
        method: "POST",
        body: JSON.stringify({ scheduleId: detail.id, shift, lateReason, notes, items: detail.items.map(item => items[item.id]) }),
        responseType: "json", credentials: "include",
      });
      toast({ title: "Laporan P5M berhasil dikirim", description: "Laporan sudah tersimpan dan tercatat pada riwayat." });
      setValidationAttempted(false);
      await loadForDate(date);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Gagal mengirim laporan P5M.";
      setError(message);
      toast({ title: "Gagal mengirim laporan", description: message, variant: "destructive" });
      await loadForDate(date);
    } finally { setSubmitting(false); }
  }

  const selectedShiftLock = detail?.shiftLocks?.find(lock => lock.shift === shift) ?? null;

  if (!isAuthenticated) return <div className="rounded-lg border p-6">Silakan login untuk mengakses P5M.</div>;
  if (!canReport) return <div className="rounded-lg border p-6">Akun Anda tidak memiliki akses P5M.</div>;

  return <main className="mx-auto w-full max-w-5xl space-y-4 px-3 pb-6 sm:space-y-5 sm:px-5">
    <header className="relative isolate min-h-[132px] overflow-hidden rounded-2xl bg-gradient-to-br from-sky-500 via-blue-600 to-indigo-800 px-3 py-3 text-white shadow-lg sm:min-h-[178px] sm:px-7 sm:py-6">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute -right-10 -top-24 h-56 w-56 rounded-full bg-cyan-300/35 blur-3xl"/>
        <div className="absolute bottom-[-8rem] left-[36%] h-56 w-72 rounded-full bg-blue-200/25 blur-3xl"/>
        <div className="absolute -right-8 top-[-45%] h-[190%] w-[36%] rotate-[-25deg] rounded-[48%] border border-white/20 bg-gradient-to-br from-white/20 via-white/5 to-transparent"/>
        <div className="absolute right-[17%] top-[-55%] h-[210%] w-[12%] -rotate-[25deg] bg-gradient-to-r from-transparent via-white/15 to-transparent"/>
        <div className="absolute left-[42%] top-[-70%] h-[230%] w-[9%] -rotate-[25deg] bg-gradient-to-r from-transparent via-white/10 to-transparent"/>
      </div>
      <img
        src="/images/p5m/p5m-header-mascot.png"
        alt="Maskot Minergo untuk pelaporan P5M"
        className="pointer-events-none absolute bottom-0 right-1 z-0 h-[94%] w-[29%] max-w-[104px] select-none object-contain object-bottom drop-shadow-xl sm:right-4 sm:h-[108%] sm:w-[31%] sm:max-w-[230px]"
      />
      <div className="relative z-10 max-w-[76%] sm:max-w-[70%]">
        <p className="text-[9px] font-bold uppercase tracking-[.2em] text-sky-100 sm:text-[11px]">Zero Harm 2.0 · Safety First</p>
        <h1 className="mt-1 text-lg font-extrabold tracking-tight sm:mt-2 sm:text-3xl">Pelaporan P5M</h1>
        <p className="mt-1 max-w-xl line-clamp-3 text-[10px] leading-snug text-blue-50 sm:mt-2 sm:line-clamp-none sm:text-sm sm:leading-relaxed">Catat pelaksanaan tema P5M sesuai rencana, pastikan kesesuaian kegiatan, dan lengkapi keterangan dengan benar.</p>
        <div className="mt-2 flex flex-nowrap gap-1 text-[8px] sm:mt-3 sm:gap-2 sm:text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/15 px-2 py-1 backdrop-blur-sm">✓ Pelaporan aktual</span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/15 px-2 py-1 backdrop-blur-sm">◎ Per shift operasional</span>
        </div>
      </div>
    </header>
    <section className="grid gap-3 rounded-xl border border-sky-100 bg-gradient-to-br from-white to-sky-50/80 p-3 shadow-sm sm:grid-cols-2 sm:rounded-2xl sm:p-5">
      <div><label className="mb-1 block text-sm font-medium">Tanggal P5M</label><Input type="date" value={date} onChange={e=>setDate(e.target.value)}/><p className="mt-1 text-xs text-muted-foreground">Default mengikuti tanggal hari ini.</p></div>
      <div><label className="mb-1 block text-sm font-medium">Shift</label><select className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={shift} onChange={e=>{const next=e.target.value as "DAY"|"NIGHT"|"MOBILE";if(!isShiftAvailable(next))return;setShift(next);setConflictLock(detail?.shiftLocks?.find(lock=>lock.shift===next)??null)}}><option value="DAY" disabled={!isShiftAvailable("DAY")}>Shift 1 · 07:00–18:59 WITA</option><option value="NIGHT" disabled={!isShiftAvailable("NIGHT")}>Shift 2 · 19:00–06:59 WITA</option><option value="MOBILE">Tim Mobile</option></select><p className="mt-1 text-xs text-muted-foreground">{isPastEntry ? "Pengisian tanggal sebelumnya diperbolehkan dengan alasan keterlambatan." : isFutureEntry ? "Tanggal mendatang belum dapat diisi." : `Shift aktif saat ini: ${currentWitaShift === "DAY" ? "Shift 1 (07:00–18:59)" : "Shift 2 (19:00–06:59)"} WITA.`}</p></div>
    </section>
    <div className="flex justify-end"><Button type="button" variant="outline" size="sm" className="w-full border-blue-200 text-blue-700 hover:bg-blue-50 sm:w-auto" onClick={() => void openScheduleList()}>Lihat Jadwal Tema P5M</Button></div>
    {loading ? <p className="text-sm text-muted-foreground">Memuat jadwal dan riwayat...</p> : !detail ? <div className="rounded-lg border p-5 text-sm text-muted-foreground">Belum ada jadwal P5M yang dipublikasikan untuk tanggal {date}.</div> : <>
      {detail.notes && <p className="text-sm text-muted-foreground">{detail.notes}</p>}
      <form noValidate onSubmit={submit} className="space-y-4">
        {detail.items.map((item,index)=><section key={item.id} className={`space-y-3 rounded-xl border p-3 shadow-sm transition-colors sm:rounded-2xl sm:p-5 ${items[item.id]?.isCompliant === false ? "border-rose-200 bg-rose-50/60" : "border-emerald-200 bg-emerald-50/40"}`}>
          <div><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Tema Plan</p><p className="font-medium">{index+1}. {item.activityTitle}</p>{item.activityDetail&&<p className="mt-1 text-sm text-muted-foreground">{item.activityDetail}</p>}</div>
          <div className="space-y-2"><p className="text-sm font-medium">Status pelaksanaan tema</p><div className="flex flex-wrap gap-4 text-sm">
            <label className="flex items-center gap-2"><input type="radio" name={item.id} checked={items[item.id]?.isCompliant===true} onChange={()=>setItems(old=>({...old,[item.id]:{...old[item.id],isCompliant:true,actualTitle:item.activityTitle}}))}/>Sesuai</label>
            <label className="flex items-center gap-2"><input type="radio" name={item.id} checked={items[item.id]?.isCompliant===false} onChange={()=>setItems(old=>({...old,[item.id]:{...old[item.id],isCompliant:false,actualTitle:""}}))}/>Tidak sesuai</label>
          </div></div>
          <div className={`rounded-lg p-3 space-y-1 ${items[item.id]?.isCompliant === false ? "bg-rose-100/70" : "bg-emerald-100/60"}`}><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Tema Aktual {items[item.id]?.isCompliant === false && <span className="text-rose-700">· Wajib diisi</span>}</p>{items[item.id]?.isCompliant===true?<p className="text-sm font-medium">{item.activityTitle}</p>:<><Input placeholder="Ketik tema aktual yang disampaikan" value={items[item.id]?.actualTitle??""} onChange={e=>setItems(old=>({...old,[item.id]:{...old[item.id],actualTitle:e.target.value}}))} className={validationAttempted && !items[item.id]?.actualTitle?.trim() ? "border-rose-500 ring-1 ring-rose-500 focus-visible:ring-rose-500" : ""}/>{validationAttempted && !items[item.id]?.actualTitle?.trim() && <p className="text-xs font-medium text-rose-700">Tema aktual wajib diisi karena status Tidak sesuai.</p>}</>}</div>
          <Input placeholder="Keterangan (opsional)" value={items[item.id]?.notes??""} onChange={e=>setItems(old=>({...old,[item.id]:{...old[item.id],notes:e.target.value}}))}/>
        </section>)}
        <section className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/80 p-3 shadow-sm sm:rounded-2xl sm:p-5"><div className="space-y-1"><label className="text-sm font-medium">Alasan Keterlambatan {isPastEntry && <span className="text-rose-700">· Wajib diisi</span>}</label><Input value={lateReason} onChange={e=>setLateReason(e.target.value)} placeholder={isPastEntry ? "Jelaskan alasan keterlambatan pengisian" : "Alasan keterlambatan (otomatis wajib untuk tanggal sebelumnya)"} className={validationAttempted && isPastEntry && !lateReason.trim() ? "border-rose-500 ring-1 ring-rose-500 focus-visible:ring-rose-500" : ""}/>{validationAttempted && isPastEntry && !lateReason.trim() && <p className="text-xs font-medium text-rose-700">Alasan keterlambatan wajib diisi untuk tanggal sebelumnya.</p>}</div><div className="space-y-1"><label className="text-sm font-medium">Catatan Umum <span className="text-muted-foreground">(Opsional)</span></label><Input value={notes} onChange={e=>setNotes(e.target.value)} placeholder="Catatan umum (opsional)"/></div></section>
        {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
        {selectedShiftLock && <div role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100"><b>Laporan untuk tanggal dan shift ini sudah dibuat.</b><p className="mt-1">{selectedShiftLock.supervisorName} · NIK {selectedShiftLock.nik ?? "-"} · {new Date(selectedShiftLock.submittedAt).toLocaleString("id-ID")}</p><p className="mt-1">Tema: {selectedShiftLock.actualTitle || "Tema aktual belum tersedia"}</p></div>}
        <Button type="submit" className="h-11 w-full bg-blue-600 hover:bg-blue-700" disabled={submitting || Boolean(selectedShiftLock)}>{submitting?"Mengirim...":"Kirim Laporan P5M"}</Button>
      </form>
    </>}
    <section className="space-y-2"><div className="flex items-center justify-between"><h2 className="font-semibold">Riwayat Laporan Saya</h2><span className="text-xs text-muted-foreground">{historyTotal} laporan</span></div>
      <div className="overflow-x-auto rounded-lg border"><table className="w-full min-w-[680px] text-sm"><thead className="bg-muted/50"><tr>{["Tanggal & Shift","NIK Pengawas","Nama Pengawas","Sesuai","Tidak sesuai","Detail"].map(x=><th key={x} className="px-3 py-3 text-left">{x}</th>)}</tr></thead><tbody>{history.map(r=><tr key={r.id} className="border-t"><td className="px-3 py-3">{r.scheduleDate} · {r.shift==="DAY"?"Shift 1":r.shift==="NIGHT"?"Shift 2":"Tim Mobile"}</td><td className="px-3 py-3">{r.nik??"-"}</td><td className="px-3 py-3">{r.supervisorName}</td><td className="px-3 py-3 text-emerald-700">{r.compliantCount}</td><td className="px-3 py-3 text-red-600">{r.nonCompliantCount}</td><td className="px-3 py-3"><Button size="icon" variant="outline" aria-label="Lihat detail" onClick={()=>setSelectedHistory(r)}><Eye className="h-4 w-4"/></Button></td></tr>)}{!history.length&&<tr><td colSpan={6} className="px-3 py-6 text-center text-muted-foreground">Belum ada riwayat laporan untuk tanggal ini.</td></tr>}</tbody></table></div>
      {historyTotal > historyPageSize && <div className="flex items-center justify-between gap-3 text-sm"><span className="text-muted-foreground">Halaman {historyPage} dari {Math.ceil(historyTotal/historyPageSize)}</span><div className="flex gap-2"><Button variant="outline" size="sm" disabled={historyPage<=1 || loading} onClick={()=>setHistoryPage(p=>Math.max(1,p-1))}>Sebelumnya</Button><Button variant="outline" size="sm" disabled={historyPage>=Math.ceil(historyTotal/historyPageSize) || loading} onClick={()=>setHistoryPage(p=>p+1)}>Berikutnya</Button></div></div>}
    </section>
    {scheduleListOpen && <div className="fixed inset-0 z-[105] flex items-center justify-center bg-black/50 p-4" onMouseDown={e=>{if(e.target===e.currentTarget)setScheduleListOpen(false);}}><section role="dialog" aria-modal="true" aria-labelledby="p5m-schedule-list-title" className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border bg-background shadow-xl"><header className="flex items-center justify-between border-b p-4"><div><h2 id="p5m-schedule-list-title" className="text-lg font-semibold">Daftar Jadwal Tema P5M</h2><p className="text-sm text-muted-foreground">Tema Plan berdasarkan tanggal pelaksanaan</p></div><Button type="button" size="icon" variant="ghost" aria-label="Tutup" onClick={()=>setScheduleListOpen(false)}><X className="h-4 w-4"/></Button></header><div className="min-h-0 flex-1 overflow-y-auto p-4"><div className="mb-4 grid grid-cols-2 gap-3 rounded-lg bg-muted/40 p-3"><label className="space-y-1 text-xs font-medium text-muted-foreground">Bulan<select className="h-10 w-full rounded-md border bg-background px-3 text-sm text-foreground" value={scheduleListMonth} onChange={e=>{setScheduleListMonth(e.target.value);setScheduleListPage(1);}}>{Array.from({length:12},(_,i)=>String(i+1).padStart(2,"0")).map(month=><option key={month} value={month}>{new Date(2026,Number(month)-1,1).toLocaleDateString("id-ID",{month:"long"})}</option>)}</select></label><label className="space-y-1 text-xs font-medium text-muted-foreground">Tahun<select className="h-10 w-full rounded-md border bg-background px-3 text-sm text-foreground" value={scheduleListYear} onChange={e=>{setScheduleListYear(e.target.value);setScheduleListPage(1);}}>{scheduleListYears.map(year=><option key={year} value={year}>{year}</option>)}</select></label></div>{scheduleListLoading?<p className="py-8 text-center text-sm text-muted-foreground">Memuat daftar jadwal...</p>:filteredScheduleList.length===0?<p className="py-8 text-center text-sm text-muted-foreground">Tidak ada jadwal P5M pada periode ini.</p>:<div className="overflow-x-auto rounded-lg border"><table className="w-full min-w-[480px] text-sm"><thead className="bg-muted/50"><tr><th className="p-3 text-left">Tanggal</th><th className="p-3 text-left">Tema Plan</th></tr></thead><tbody>{visibleScheduleList.map(row=><tr key={row.id} className="border-t"><td className="whitespace-nowrap p-3">{new Date(row.scheduleDate+"T00:00:00").toLocaleDateString("id-ID",{day:"2-digit",month:"long",year:"numeric"})}</td><td className="p-3">{row.items?.map(item=>item.activityTitle).join(" · ")||"Tema belum diisi"}</td></tr>)}</tbody></table></div>}</div>{filteredScheduleList.length>scheduleListPageSize&&<footer className="flex items-center justify-between gap-3 border-t p-3 text-sm"><span className="text-muted-foreground">Halaman {scheduleListPage} dari {scheduleListTotalPages}</span><div className="flex gap-2"><Button size="sm" variant="outline" disabled={scheduleListPage<=1} onClick={()=>setScheduleListPage(page=>Math.max(1,page-1))}>Sebelumnya</Button><Button size="sm" variant="outline" disabled={scheduleListPage>=scheduleListTotalPages} onClick={()=>setScheduleListPage(page=>Math.min(scheduleListTotalPages,page+1))}>Berikutnya</Button></div></footer>}</section></div>}
    {conflictLock && <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/55 p-4"><section role="alertdialog" aria-modal="true" className="w-full max-w-md rounded-xl border bg-background p-5 shadow-2xl"><div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300"><X className="h-5 w-5"/></div><h2 className="text-lg font-semibold">Laporan P5M sudah dibuat</h2><p className="mt-2 text-sm text-muted-foreground">Tanggal {date} untuk {conflictLock.shift==="DAY"?"Shift 1":conflictLock.shift==="NIGHT"?"Shift 2":"Tim Mobile"} sudah dilaporkan oleh:</p><div className="mt-3 rounded-lg bg-muted/50 p-3"><p className="font-semibold">{conflictLock.supervisorName}</p><p className="text-sm text-muted-foreground">NIK: {conflictLock.nik ?? "—"}</p><p className="mt-1 text-sm">Waktu: {new Date(conflictLock.submittedAt).toLocaleString("id-ID")}</p><p className="text-sm">Tema: {conflictLock.actualTitle || "Tema aktual belum tersedia"}</p></div><p className="mt-3 text-sm text-muted-foreground">Untuk mencegah data ganda, laporan kedua pada tanggal dan shift yang sama tidak dapat dikirim.</p><div className="mt-5 flex justify-end"><Button onClick={()=>setConflictLock(null)}>Mengerti</Button></div></section></div>}
    {selectedHistory&&<div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4" onMouseDown={e=>{if(e.target===e.currentTarget)setSelectedHistory(null);}}><section role="dialog" aria-modal="true" className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl bg-background shadow-xl"><div className="flex items-center justify-between border-b p-4"><div><h2 className="font-semibold">Detail Riwayat P5M</h2><p className="text-xs text-muted-foreground">{selectedHistory.scheduleDate} · {selectedHistory.shift==="DAY"?"Shift 1":selectedHistory.shift==="NIGHT"?"Shift 2":"Tim Mobile"}</p></div><Button variant="ghost" size="icon" onClick={()=>setSelectedHistory(null)}><X className="h-4 w-4"/></Button></div><div className="space-y-4 p-4"><div className="grid gap-2 sm:grid-cols-2"><p className="text-sm">NIK: <b>{selectedHistory.nik??"-"}</b></p><p className="text-sm">Nama: <b>{selectedHistory.supervisorName}</b></p><p className="text-sm">Waktu: <b>{new Date(selectedHistory.submittedAt).toLocaleString("id-ID")}</b></p></div>{selectedHistory.items.map((it,i)=><div key={it.id} className="rounded-lg border p-3 text-sm space-y-1"><b>{i+1}. {it.planTitle}</b><p>Status: {it.isCompliant?"Sesuai":"Tidak sesuai"}</p><p>Tema aktual: {it.actualTitle||it.planTitle||"-"}</p><p>Keterangan: {it.notes||"-"}</p></div>)}<p className="text-sm">Alasan keterlambatan: {selectedHistory.lateReason||"-"}</p><p className="text-sm">Catatan umum: {selectedHistory.generalNotes||"-"}</p></div><div className="border-t p-4 text-right"><Button onClick={()=>setSelectedHistory(null)}>Tutup</Button></div></section></div>}
  </main>;
}
