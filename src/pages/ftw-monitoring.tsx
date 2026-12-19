import { useEffect, useState } from "react";
import { customFetch } from "@/api-client/custom-fetch";
import { useAuth } from "@/auth/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useGlobalSearch } from "@/search/global-search-context";
import { LoaderCircle } from "lucide-react";

type FTWAnswer = {
  questionId: string;
  questionText: string;
  answerType: string | null;
  answerBoolean: boolean | null;
  answerText: string | null;
  answerNumber: string | null;
  selectedOptionLabels: string[];
  note: string | null;
};
type FTWReport = {
  id: string;
  nik: string;
  eventDate: string;
  shift: "DAY" | "NIGHT" | "MOBILE";
  category: "GENERAL" | "DRIVER" | "NON_DRIVER";
  submittedAt: string;
  totalScore: number;
  fatigueStatus: string;
  member: { name: string; jabatan: string; department: string } | null;
  answers: FTWAnswer[];
};
type FTWHistoryResponse = { data: FTWReport[]; total: number; page: number; pageSize: number; totalPages: number; summary: { total: number; dayCount: number; nightCount: number; safeCount: number; personalCount: number; supervisorCount: number; unfitCount: number } };
type ApprovalItem = { id: string; nik: string; eventDate: string; shift: "DAY" | "NIGHT" | "MOBILE"; totalScore: number; fatigueStatus: string; submittedAt: string; approvalStatus: "QUEUED" | "PENDING"; assignedSupervisorUserId?: string | null; name?: string | null; jabatan?: string | null; department?: string | null };
type LateRequest = { id: string; reportType: "FTW" | "P5M"; nik: string; eventDate: string; shift: string; reason: string; status: "PENDING" | "APPROVED" | "REJECTED"; createdAt: string };

const formatDate = (value: string) => {
  const [y, m, d] = value.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
};
const statusLabel = (status: string) => status === "AMAN_BEKERJA" ? "Aman Bekerja" : status === "PENGAWASAN_PRIBADI" ? "Pengawasan Pribadi" : status === "PENGAWASAN_PENGAWAS" ? "Pengawasan Pengawas" : "Tidak Dapat Bekerja";
const statusTone = (status: string) => status === "AMAN_BEKERJA" ? "bg-emerald-100 text-emerald-800 ring-emerald-200" : status === "PENGAWASAN_PRIBADI" ? "bg-amber-100 text-amber-800 ring-amber-200" : status === "PENGAWASAN_PENGAWAS" ? "bg-orange-100 text-orange-800 ring-orange-200" : "bg-rose-100 text-rose-800 ring-rose-200";
const formatAnswer = (answer: FTWAnswer) => {
  if (answer.answerBoolean !== null) return answer.answerBoolean ? "Ya" : "Tidak";
  if (answer.answerText !== null) return answer.answerText;
  if (answer.answerNumber !== null) return answer.answerNumber;
  return answer.selectedOptionLabels?.join(", ") || "—";
};

export default function FTWMonitoring() {
  const { role, isAuthenticated } = useAuth();
  const { query: globalSearch } = useGlobalSearch();
  const [reports, setReports] = useState<FTWReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [shift, setShift] = useState("ALL");
  const [status, setStatus] = useState("ALL");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalReports, setTotalReports] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [summary, setSummary] = useState({ total: 0, dayCount: 0, nightCount: 0, safeCount: 0, personalCount: 0, supervisorCount: 0, unfitCount: 0 });
  const [selected, setSelected] = useState<FTWReport | null>(null);
  const [approvalQueue, setApprovalQueue] = useState<ApprovalItem[]>([]);
  const [lateRequests, setLateRequests] = useState<LateRequest[]>([]);
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [backupReasons, setBackupReasons] = useState<Record<string, string>>({});
  const [processingId, setProcessingId] = useState("");
  const pageSize = 10;
  const isAdmin = role === "admin";
  const canMonitor = ["admin", "pjo", "supervisor"].includes(role);

  useEffect(() => {
    setPage(1);
  }, [globalSearch]);

  useEffect(() => {
    if (!isAuthenticated || !canMonitor) { setLoading(false); return; }
    let active = true;
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize), paginated: "true" });
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    if (shift !== "ALL") params.set("shift", shift);
    if (status !== "ALL") params.set("status", status);
    const combinedSearch = [search, globalSearch].filter(Boolean).join(" ").trim();
    if (combinedSearch) params.set("search", combinedSearch);
    setLoading(true); setError("");
    customFetch<FTWHistoryResponse>("/api/ftw/history?" + params.toString(), { responseType: "json", credentials: "include" })
      .then(result => {
        if (!active) return;
        setReports(result.data); setTotalReports(result.total);
        setTotalPages(Math.max(1, result.totalPages)); setSummary(result.summary);
      })
      .catch(err => { if (active) setError(err instanceof Error ? err.message : "Gagal memuat monitoring FTW."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [isAuthenticated, role, canMonitor, from, to, shift, status, search, globalSearch, page]);

  useEffect(() => {
    if (!isAuthenticated || !canMonitor) return;
    let active = true;
    const tasks: Promise<unknown>[] = [customFetch<ApprovalItem[]>("/api/ftw/approval-queue", { responseType: "json", credentials: "include" }).then(rows => { if (active) setApprovalQueue(rows); })];
    if (isAdmin || role === "pjo") tasks.push(customFetch<LateRequest[]>("/api/ftw/late-requests?status=PENDING", { responseType: "json", credentials: "include" }).then(rows => { if (active) setLateRequests(rows); }));
    Promise.all(tasks).catch(err => { if (active) setError(err instanceof Error ? err.message : "Gagal memuat antrean FTW."); });
    return () => { active = false; };
  }, [isAuthenticated, canMonitor, role, isAdmin]);

  async function decideApproval(item: ApprovalItem, decision: "APPROVED" | "REJECTED") {
    const note = (reviewNotes[item.id] ?? "").trim();
    const backupReason = (backupReasons[item.id] ?? "").trim();
    if (decision === "REJECTED" && !note) { setError("Catatan wajib diisi untuk menolak FTW."); return; }
    if (isAdmin && !backupReason) { setError("Alasan HSE/Admin mengambil alih approval wajib diisi."); return; }
    setProcessingId(item.id); setError("");
    try {
      await customFetch(`/api/ftw/submissions/${item.id}/approval`, { method: "PATCH", body: JSON.stringify({ decision, note, backupReason }), responseType: "json", credentials: "include" });
      setApprovalQueue(rows => rows.filter(row => row.id !== item.id));
    } catch (err) { setError(err instanceof Error ? err.message : "Gagal memproses approval FTW."); }
    finally { setProcessingId(""); }
  }

  async function reviewLateRequest(item: LateRequest, decision: "APPROVED" | "REJECTED") {
    const reviewNote = (reviewNotes[item.id] ?? "").trim();
    if (decision === "REJECTED" && !reviewNote) { setError("Alasan penolakan izin wajib diisi."); return; }
    setProcessingId(item.id); setError("");
    try {
      await customFetch(`/api/ftw/late-requests/${item.id}/review`, { method: "PATCH", body: JSON.stringify({ decision, reviewNote }), responseType: "json", credentials: "include" });
      setLateRequests(rows => rows.filter(row => row.id !== item.id));
    } catch (err) { setError(err instanceof Error ? err.message : "Gagal memproses izin keterlambatan."); }
    finally { setProcessingId(""); }
  }

  const handleExport = async () => {
    setExporting(true);
    try {
      const params = new URLSearchParams();
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      if (shift !== "ALL") params.set("shift", shift);
      if (status !== "ALL") params.set("status", status);
      const combinedSearch = [search, globalSearch].filter(Boolean).join(" ").trim();
      if (combinedSearch) params.set("search", combinedSearch);
      const blob = await customFetch<Blob>("/api/ftw/history/export?" + params.toString(), {
        responseType: "blob", credentials: "include",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "Riwayat_FTW_" + new Date().toISOString().slice(0, 10) + ".xlsx";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengekspor riwayat FTW.");
    } finally {
      setExporting(false);
    }
  };

  const visible = reports;
  const dayCount = summary.dayCount;
  const nightCount = summary.nightCount;
  const safeCount = summary.safeCount;
  const personalCount = summary.personalCount;
  const supervisorCount = summary.supervisorCount;
  const unfitCount = summary.unfitCount;

  if (!isAuthenticated || !canMonitor) return <div className="rounded-xl border p-6 text-sm">Anda tidak memiliki akses Monitoring FTW.</div>;

  return <div className="mx-auto max-w-7xl space-y-5">
    <header className="overflow-hidden rounded-2xl bg-gradient-to-r from-slate-950 via-slate-900 to-blue-950 p-6 text-white shadow-sm">
      <p className="text-xs font-medium uppercase tracking-[0.18em] text-blue-200">Zero Harm 2.0 · Safety Performance</p>
      <h1 className="mt-2 text-2xl font-bold tracking-tight">Monitoring Fit to Work</h1>
      <p className="mt-1 max-w-2xl text-sm text-slate-300">Pantau hasil pemeriksaan kesiapan kerja seluruh personel, distribusi status fatigue, dan tindak lanjut berdasarkan periode serta shift.</p>
    </header>

    <section className="space-y-4 rounded-xl border bg-card p-4 shadow-sm">
      <div><h2 className="font-semibold">Antrean Approval FTW</h2><p className="text-xs text-muted-foreground">FTW yang menunggu penanggung jawab. HSE/Admin dapat mengambil alih sebagai approver cadangan dengan alasan.</p></div>
      {approvalQueue.length === 0 ? <p className="text-sm text-muted-foreground">Tidak ada FTW yang menunggu approval.</p> : approvalQueue.map(item => <article key={item.id} className="space-y-3 rounded-lg border p-3">
        <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-semibold">{item.name ?? "Nama tidak ditemukan"} · {item.nik}</p><p className="text-xs text-muted-foreground">{formatDate(item.eventDate)} · {item.shift === "DAY" ? "Shift 1" : item.shift === "MOBILE" ? "Tim Mobile" : "Shift 2"} · {item.jabatan ?? "—"}</p></div><span className="rounded-full bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-800">{item.approvalStatus === "QUEUED" ? "Menunggu penanggung jawab" : "Menunggu approval"}</span></div>
        <p className="text-sm">Status FTW: <b>{statusLabel(item.fatigueStatus)}</b> · Skor {item.totalScore}</p>
        <label className="block space-y-1 text-xs font-medium text-muted-foreground">Catatan approval / penolakan<textarea className="min-h-16 w-full rounded-md border bg-background p-2 text-sm text-foreground" value={reviewNotes[item.id] ?? ""} onChange={e=>setReviewNotes(old=>({...old,[item.id]:e.target.value}))} placeholder="Wajib jika menolak"/></label>
        {isAdmin && <label className="block space-y-1 text-xs font-medium text-muted-foreground">Alasan backup HSE/Admin<textarea className="min-h-16 w-full rounded-md border bg-background p-2 text-sm text-foreground" value={backupReasons[item.id] ?? ""} onChange={e=>setBackupReasons(old=>({...old,[item.id]:e.target.value}))} placeholder="Wajib diisi oleh HSE/Admin"/></label>}
        <div className="flex flex-wrap justify-end gap-2"><Button size="sm" variant="outline" disabled={processingId===item.id || item.approvalStatus==="QUEUED" && !isAdmin} onClick={()=>void decideApproval(item,"REJECTED")}>Tolak</Button><Button size="sm" disabled={processingId===item.id || item.approvalStatus==="QUEUED" && !isAdmin} onClick={()=>void decideApproval(item,"APPROVED")}>{processingId===item.id?"Memproses...":"Setujui FTW"}</Button></div>
      </article>)}
    </section>
    {(isAdmin || role === "pjo") && <section className="space-y-4 rounded-xl border bg-card p-4 shadow-sm"><div><h2 className="font-semibold">Pengajuan Izin Keterlambatan</h2><p className="text-xs text-muted-foreground">{isAdmin ? "HSE/Admin dapat menyetujui atau menolak pengajuan." : "PJO dapat memantau pengajuan seluruh site."}</p></div>{lateRequests.length===0?<p className="text-sm text-muted-foreground">Tidak ada pengajuan yang menunggu.</p>:lateRequests.map(item=><article key={item.id} className="space-y-2 rounded-lg border p-3"><div className="flex flex-wrap justify-between gap-2"><b>{item.reportType} · {item.nik}</b><span className="text-xs text-muted-foreground">{formatDate(item.eventDate)} · {item.shift==="DAY"?"Shift 1":item.shift==="MOBILE"?"Tim Mobile":"Shift 2"}</span></div><p className="text-sm">{item.reason}</p>{isAdmin&&<><label className="block space-y-1 text-xs font-medium text-muted-foreground">Catatan review<textarea className="min-h-16 w-full rounded-md border bg-background p-2 text-sm text-foreground" value={reviewNotes[item.id]??""} onChange={e=>setReviewNotes(old=>({...old,[item.id]:e.target.value}))} placeholder="Wajib jika menolak"/></label><div className="flex justify-end gap-2"><Button size="sm" variant="outline" disabled={processingId===item.id} onClick={()=>void reviewLateRequest(item,"REJECTED")}>Tolak</Button><Button size="sm" disabled={processingId===item.id} onClick={()=>void reviewLateRequest(item,"APPROVED")}>Setujui izin</Button></div></>}</article>)}</section>}
    <section className="rounded-xl border bg-card p-4 shadow-sm space-y-3">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="space-y-1 text-xs font-medium text-muted-foreground">Dari tanggal<Input type="date" value={from} onChange={e=>{setFrom(e.target.value);setPage(1);}} /></label>
        <label className="space-y-1 text-xs font-medium text-muted-foreground">Sampai tanggal<Input type="date" value={to} onChange={e=>{setTo(e.target.value);setPage(1);}} /></label>
        <label className="space-y-1 text-xs font-medium text-muted-foreground">Shift<select className="h-10 w-full rounded-md border bg-background px-3 text-sm text-foreground" value={shift} onChange={e=>{setShift(e.target.value);setPage(1);}}><option value="ALL">Semua Shift</option><option value="DAY">Shift 1</option><option value="MOBILE">Tim Mobile</option><option value="NIGHT">Shift 2</option></select></label>
        <label className="space-y-1 text-xs font-medium text-muted-foreground">Status Hasil<select className="h-10 w-full rounded-md border bg-background px-3 text-sm text-foreground" value={status} onChange={e=>{setStatus(e.target.value);setPage(1);}}><option value="ALL">Semua Status</option><option value="AMAN_BEKERJA">Aman Bekerja</option><option value="PENGAWASAN_PRIBADI">Pengawasan Pribadi</option><option value="PENGAWASAN_PENGAWAS">Pengawasan Pengawas</option><option value="TIDAK_DAPAT_BEKERJA">Tidak Dapat Bekerja</option></select></label>
        <label className="space-y-1 text-xs font-medium text-muted-foreground">Cari nama / NIK / jabatan<Input placeholder="Nama, NIK, atau jabatan" value={search} onChange={e=>{setSearch(e.target.value);setPage(1);}} /></label>
      </div>
      <div className="flex flex-wrap justify-end"><Button variant="outline" size="sm" onClick={()=>{setFrom("");setTo("");setShift("ALL");setStatus("ALL");setSearch("");setPage(1);}}>Reset Filter</Button></div>
    </section>

    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
      <div className="rounded-xl border border-slate-200 bg-gradient-to-br from-slate-50 to-white p-4 shadow-sm"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Total laporan</p><p className="mt-2 text-3xl font-bold tabular-nums text-slate-900">{totalReports}</p><p className="mt-1 text-xs text-slate-500">Dalam periode terpilih</p></div>
      <div className="rounded-xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-4 shadow-sm"><p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">Aman Bekerja</p><p className="mt-2 text-3xl font-bold tabular-nums text-emerald-800">{safeCount}</p><p className="mt-1 text-xs text-emerald-700">Siap bekerja</p></div>
      <div className="rounded-xl border border-amber-200 bg-gradient-to-br from-amber-50 to-white p-4 shadow-sm"><p className="text-xs font-semibold uppercase tracking-wide text-amber-700">Pengawasan Pribadi</p><p className="mt-2 text-3xl font-bold tabular-nums text-amber-800">{personalCount}</p><p className="mt-1 text-xs text-amber-700">Perlu perhatian personel</p></div>
      <div className="rounded-xl border border-orange-200 bg-gradient-to-br from-orange-50 to-white p-4 shadow-sm"><p className="text-xs font-semibold uppercase tracking-wide text-orange-700">Pengawasan Pengawas</p><p className="mt-2 text-3xl font-bold tabular-nums text-orange-800">{supervisorCount}</p><p className="mt-1 text-xs text-orange-700">Perlu verifikasi pengawas</p></div>
      <div className="rounded-xl border border-rose-200 bg-gradient-to-br from-rose-50 to-white p-4 shadow-sm"><p className="text-xs font-semibold uppercase tracking-wide text-rose-700">Tidak Dapat Bekerja</p><p className="mt-2 text-3xl font-bold tabular-nums text-rose-800">{unfitCount}</p><p className="mt-1 text-xs text-rose-700">Perlu tindak lanjut segera</p></div>
    </section>
    <section className="rounded-xl border bg-card p-4 shadow-sm"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-semibold">Distribusi Hasil Pemeriksaan</h2><p className="text-xs text-muted-foreground">Proporsi status fatigue pada data yang sedang difilter</p></div><span className="text-xs text-muted-foreground">{totalReports} pemeriksaan</span></div><div className="flex h-3 overflow-hidden rounded-full bg-slate-100">{totalReports>0&&<><div className="bg-emerald-500" style={{width:`${safeCount/totalReports*100}%`}}/><div className="bg-amber-400" style={{width:`${personalCount/totalReports*100}%`}}/><div className="bg-orange-500" style={{width:`${supervisorCount/totalReports*100}%`}}/><div className="bg-rose-500" style={{width:`${unfitCount/totalReports*100}%`}}/></>}</div><div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs"><span className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full bg-emerald-500"/>Aman ({safeCount})</span><span className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full bg-amber-400"/>Pribadi ({personalCount})</span><span className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full bg-orange-500"/>Pengawas ({supervisorCount})</span><span className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full bg-rose-500"/>Tidak dapat bekerja ({unfitCount})</span></div><div className="mt-3 flex flex-wrap gap-4 border-t pt-3 text-xs text-muted-foreground"><span>Day Shift: <b className="text-slate-900">{dayCount}</b></span><span>Night Shift: <b className="text-slate-900">{nightCount}</b></span></div></section>

    <section className="overflow-hidden rounded-xl border bg-card shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b p-4"><div><h2 className="font-semibold">Riwayat Laporan FTW</h2><p className="text-xs text-muted-foreground">Data laporan dan jawaban pemeriksaan personel</p></div><div className="flex flex-wrap items-center gap-3"><span className="text-xs text-muted-foreground">{totalReports} laporan ditemukan</span><Button size="sm" onClick={handleExport} disabled={exporting || loading || totalReports === 0}>{exporting ? "Menyiapkan Excel..." : "Export Excel"}</Button></div></div>
      {loading ? <div className="space-y-4 p-5 sm:p-6"><div className="flex items-center gap-3 rounded-xl border border-blue-100 bg-blue-50/70 p-4"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-100 text-blue-700"><LoaderCircle className="h-5 w-5 animate-spin" /></div><div className="min-w-0"><p className="font-semibold text-slate-900">Memuat riwayat FTW</p><p className="mt-0.5 text-sm text-slate-600">Sedang mengambil data pemeriksaan personel. Mohon tunggu sebentar.</p></div></div><div className="space-y-2" aria-hidden="true"><div className="h-10 animate-pulse rounded-lg bg-slate-100" /><div className="h-10 animate-pulse rounded-lg bg-slate-100" /><div className="h-10 animate-pulse rounded-lg bg-slate-100" /></div></div> : error ? <p role="alert" className="p-6 text-sm text-destructive">{error}</p> : totalReports === 0 ? <p className="p-8 text-center text-sm text-muted-foreground">Tidak ada laporan FTW pada filter ini.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-sm"><thead className="bg-muted/50 text-left"><tr><th className="p-3">Tanggal & Shift</th><th className="p-3">NIK</th><th className="p-3">Nama Personel</th><th className="p-3">Jabatan</th><th className="p-3">Kategori</th><th className="p-3">Score</th><th className="p-3">Status Kelelahan</th><th className="p-3">Waktu Submit</th><th className="p-3 text-right">Detail</th></tr></thead><tbody>{visible.map(report=><tr key={report.id} className="border-t hover:bg-muted/30"><td className="whitespace-nowrap p-3">{formatDate(report.eventDate)}<span className="ml-2 text-xs text-muted-foreground">{report.shift==="DAY"?"Shift 1":report.shift==="MOBILE"?"Tim Mobile":"Shift 2"}</span></td><td className="whitespace-nowrap p-3 font-medium">{report.nik}</td><td className="p-3">{report.member?.name ?? "Nama tidak ditemukan"}</td><td className="p-3">{report.member?.jabatan ?? "—"}</td><td className="p-3">{report.category==="NON_DRIVER"?"Non-Driver":report.category==="DRIVER"?"Driver":"General"}</td><td className="p-3 font-semibold tabular-nums">{report.totalScore}</td><td className="p-3"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${statusTone(report.fatigueStatus)}`}>{statusLabel(report.fatigueStatus)}</span></td><td className="whitespace-nowrap p-3">{new Date(report.submittedAt).toLocaleString("id-ID")}</td><td className="p-3 text-right"><Button size="sm" variant="outline" onClick={()=>setSelected(report)}>Lihat Detail</Button></td></tr>)}</tbody></table></div>}
      {totalReports>pageSize&&<footer className="flex items-center justify-between gap-3 border-t p-3 text-sm"><span className="text-muted-foreground">Menampilkan {(page-1)*pageSize+1}–{Math.min(page*pageSize,totalReports)} dari {totalReports}</span><div className="flex items-center gap-2"><Button size="sm" variant="outline" disabled={page<=1} onClick={()=>setPage(p=>Math.max(1,p-1))}>Sebelumnya</Button><span className="text-xs text-muted-foreground">{page}/{totalPages}</span><Button size="sm" variant="outline" disabled={page>=totalPages} onClick={()=>setPage(p=>Math.min(totalPages,p+1))}>Berikutnya</Button></div></footer>}
    </section>

    {selected && <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 p-4" onMouseDown={e=>{if(e.target===e.currentTarget)setSelected(null);}}><section role="dialog" aria-modal="true" aria-labelledby="ftw-detail-title" className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border bg-background shadow-xl"><header className="flex items-center justify-between border-b p-4"><div><h2 id="ftw-detail-title" className="font-semibold">Detail Laporan FTW</h2><p className="text-xs text-muted-foreground">{selected.member?.name ?? "Nama tidak ditemukan"} · {selected.nik}</p></div><Button size="sm" variant="outline" onClick={()=>setSelected(null)}>Tutup</Button></header><div className="overflow-y-auto p-4 space-y-4"><div className="grid gap-3 rounded-lg bg-muted/40 p-3 sm:grid-cols-2"><div><p className="text-xs text-muted-foreground">Tanggal pemeriksaan</p><p className="font-medium">{formatDate(selected.eventDate)}</p></div><div><p className="text-xs text-muted-foreground">Shift</p><p className="font-medium">{selected.shift==="DAY"?"Shift 1":selected.shift==="MOBILE"?"Tim Mobile":"Shift 2"}</p></div><div><p className="text-xs text-muted-foreground">Jabatan</p><p className="font-medium">{selected.member?.jabatan ?? "—"}</p></div><div><p className="text-xs text-muted-foreground">Kategori</p><p className="font-medium">{selected.category}</p></div><div><p className="text-xs text-muted-foreground">Total Score</p><p className="font-semibold">{selected.totalScore}</p></div><div><p className="text-xs text-muted-foreground">Status Kelelahan</p><p className={`mt-1 inline-flex rounded-full px-3 py-1 text-sm font-bold ring-1 ring-inset ${statusTone(selected.fatigueStatus)}`}>{statusLabel(selected.fatigueStatus)}</p></div></div><div className="space-y-3"><h3 className="font-semibold">Jawaban Pemeriksaan</h3>{selected.answers.map((answer,index)=><div key={answer.questionId} className="rounded-lg border p-3"><p className="text-sm font-medium">{index+1}. {answer.questionText}</p><p className="mt-2 text-sm text-muted-foreground">{formatAnswer(answer)}</p>{answer.note&&<p className="mt-2 rounded-md bg-muted/40 p-2 text-xs"><b>Catatan:</b> {answer.note}</p>}</div>)}</div><p className="text-xs text-muted-foreground">Dikirim pada {new Date(selected.submittedAt).toLocaleString("id-ID")}</p></div></section></div>}
  </div>;
}
