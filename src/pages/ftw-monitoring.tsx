import { useEffect, useMemo, useState } from "react";
import { customFetch } from "@/api-client/custom-fetch";
import { useAuth } from "@/auth/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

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
  shift: "DAY" | "NIGHT";
  category: "GENERAL" | "DRIVER" | "NON_DRIVER";
  submittedAt: string;
  totalScore: number;
  fatigueStatus: string;
  member: { name: string; jabatan: string; department: string } | null;
  answers: FTWAnswer[];
};

const today = () => new Date().toLocaleDateString("en-CA");
const monthStart = () => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1).toLocaleDateString("en-CA");
};
const formatDate = (value: string) => {
  const [y, m, d] = value.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
};
const formatAnswer = (answer: FTWAnswer) => {
  if (answer.answerBoolean !== null) return answer.answerBoolean ? "Ya" : "Tidak";
  if (answer.answerText !== null) return answer.answerText;
  if (answer.answerNumber !== null) return answer.answerNumber;
  return answer.selectedOptionLabels?.join(", ") || "—";
};

export default function FTWMonitoring() {
  const { role, isAuthenticated } = useAuth();
  const [reports, setReports] = useState<FTWReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [from, setFrom] = useState(monthStart());
  const [to, setTo] = useState(today());
  const [shift, setShift] = useState("ALL");
  const [category, setCategory] = useState("ALL");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<FTWReport | null>(null);
  const pageSize = 10;
  const canMonitor = ["admin", "pjo", "supervisor"].includes(role);

  useEffect(() => {
    if (!isAuthenticated || !canMonitor) { setLoading(false); return; }
    let active = true;
    setLoading(true);
    customFetch<FTWReport[]>("/api/ftw/history", { responseType: "json", credentials: "include" })
      .then(data => { if (active) setReports(data); })
      .catch(err => { if (active) setError(err instanceof Error ? err.message : "Gagal memuat monitoring FTW."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [isAuthenticated, role, canMonitor]);

  const filtered = useMemo(() => reports.filter(report => {
    const name = report.member?.name ?? "";
    const matchesDate = report.eventDate >= from && report.eventDate <= to;
    const matchesShift = shift === "ALL" || report.shift === shift;
    const matchesCategory = category === "ALL" || report.category === category;
    const matchesSearch = !search.trim() || report.nik.toLowerCase().includes(search.toLowerCase()) || name.toLowerCase().includes(search.toLowerCase());
    return matchesDate && matchesShift && matchesCategory && matchesSearch;
  }), [reports, from, to, shift, category, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const visible = filtered.slice((page - 1) * pageSize, page * pageSize);
  const dayCount = filtered.filter(report => report.shift === "DAY").length;
  const nightCount = filtered.filter(report => report.shift === "NIGHT").length;
  const driverCount = filtered.filter(report => report.category === "DRIVER").length;

  if (!isAuthenticated || !canMonitor) return <div className="rounded-xl border p-6 text-sm">Anda tidak memiliki akses Monitoring FTW.</div>;

  return <div className="mx-auto max-w-7xl space-y-5">
    <header className="overflow-hidden rounded-2xl bg-gradient-to-r from-slate-950 via-slate-900 to-blue-950 p-6 text-white shadow-sm">
      <p className="text-xs font-medium uppercase tracking-[0.18em] text-blue-200">Zero Harm 2.0 · Safety Performance</p>
      <h1 className="mt-2 text-2xl font-bold tracking-tight">Monitoring Fit to Work</h1>
      <p className="mt-1 max-w-2xl text-sm text-slate-300">Pantau laporan pemeriksaan kesiapan kerja berdasarkan periode, shift, kategori, dan identitas personel.</p>
    </header>

    <section className="rounded-xl border bg-card p-4 shadow-sm space-y-3">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <label className="space-y-1 text-xs font-medium text-muted-foreground">Dari tanggal<Input type="date" value={from} onChange={e=>{setFrom(e.target.value);setPage(1);}} /></label>
        <label className="space-y-1 text-xs font-medium text-muted-foreground">Sampai tanggal<Input type="date" value={to} onChange={e=>{setTo(e.target.value);setPage(1);}} /></label>
        <label className="space-y-1 text-xs font-medium text-muted-foreground">Shift<select className="h-10 w-full rounded-md border bg-background px-3 text-sm text-foreground" value={shift} onChange={e=>{setShift(e.target.value);setPage(1);}}><option value="ALL">Semua Shift</option><option value="DAY">Day Shift</option><option value="NIGHT">Night Shift</option></select></label>
        <label className="space-y-1 text-xs font-medium text-muted-foreground">Kategori<select className="h-10 w-full rounded-md border bg-background px-3 text-sm text-foreground" value={category} onChange={e=>{setCategory(e.target.value);setPage(1);}}><option value="ALL">Semua Kategori</option><option value="DRIVER">Driver</option><option value="NON_DRIVER">Non-Driver</option><option value="GENERAL">General</option></select></label>
        <label className="space-y-1 text-xs font-medium text-muted-foreground">Cari personel<Input placeholder="Nama atau NIK" value={search} onChange={e=>{setSearch(e.target.value);setPage(1);}} /></label>
      </div>
      <div className="flex flex-wrap justify-end"><Button variant="outline" size="sm" onClick={()=>{setFrom(monthStart());setTo(today());setShift("ALL");setCategory("ALL");setSearch("");setPage(1);}}>Reset Filter</Button></div>
    </section>

    <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div className="rounded-xl border bg-card p-4 shadow-sm"><p className="text-sm text-muted-foreground">Total laporan</p><p className="mt-1 text-2xl font-bold tabular-nums">{filtered.length}</p></div>
      <div className="rounded-xl border bg-card p-4 shadow-sm"><p className="text-sm text-muted-foreground">Day Shift</p><p className="mt-1 text-2xl font-bold tabular-nums">{dayCount}</p></div>
      <div className="rounded-xl border bg-card p-4 shadow-sm"><p className="text-sm text-muted-foreground">Night Shift</p><p className="mt-1 text-2xl font-bold tabular-nums">{nightCount}</p></div>
      <div className="rounded-xl border bg-card p-4 shadow-sm"><p className="text-sm text-muted-foreground">Kategori Driver</p><p className="mt-1 text-2xl font-bold tabular-nums">{driverCount}</p></div>
    </section>

    <section className="overflow-hidden rounded-xl border bg-card shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b p-4"><div><h2 className="font-semibold">Riwayat Laporan FTW</h2><p className="text-xs text-muted-foreground">Data laporan dan jawaban pemeriksaan personel</p></div><span className="text-xs text-muted-foreground">{filtered.length} laporan ditemukan</span></div>
      {loading ? <p className="p-6 text-sm text-muted-foreground">Memuat data FTW...</p> : error ? <p role="alert" className="p-6 text-sm text-destructive">{error}</p> : filtered.length === 0 ? <p className="p-8 text-center text-sm text-muted-foreground">Tidak ada laporan FTW pada filter ini.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-sm"><thead className="bg-muted/50 text-left"><tr><th className="p-3">Tanggal & Shift</th><th className="p-3">NIK</th><th className="p-3">Nama Personel</th><th className="p-3">Jabatan</th><th className="p-3">Kategori</th><th className="p-3">Score</th><th className="p-3">Status Kelelahan</th><th className="p-3">Waktu Submit</th><th className="p-3 text-right">Detail</th></tr></thead><tbody>{visible.map(report=><tr key={report.id} className="border-t hover:bg-muted/30"><td className="whitespace-nowrap p-3">{formatDate(report.eventDate)}<span className="ml-2 text-xs text-muted-foreground">{report.shift==="DAY"?"Day":"Night"}</span></td><td className="whitespace-nowrap p-3 font-medium">{report.nik}</td><td className="p-3">{report.member?.name ?? "Nama tidak ditemukan"}</td><td className="p-3">{report.member?.jabatan ?? "—"}</td><td className="p-3">{report.category==="NON_DRIVER"?"Non-Driver":report.category==="DRIVER"?"Driver":"General"}</td><td className="p-3 font-semibold tabular-nums">{report.totalScore}</td><td className="p-3">{report.fatigueStatus==="AMAN_BEKERJA"?"Aman Bekerja":report.fatigueStatus==="PENGAWASAN_PRIBADI"?"Di Bawah Pengawasan Pribadi":report.fatigueStatus==="PENGAWASAN_PENGAWAS"?"Di Bawah Pengawasan Pengawas":"Tidak Dapat Bekerja"}</td><td className="whitespace-nowrap p-3">{new Date(report.submittedAt).toLocaleString("id-ID")}</td><td className="p-3 text-right"><Button size="sm" variant="outline" onClick={()=>setSelected(report)}>Lihat Detail</Button></td></tr>)}</tbody></table></div>}
      {filtered.length>pageSize&&<footer className="flex items-center justify-between gap-3 border-t p-3 text-sm"><span className="text-muted-foreground">Menampilkan {(page-1)*pageSize+1}–{Math.min(page*pageSize,filtered.length)} dari {filtered.length}</span><div className="flex items-center gap-2"><Button size="sm" variant="outline" disabled={page<=1} onClick={()=>setPage(p=>Math.max(1,p-1))}>Sebelumnya</Button><span className="text-xs text-muted-foreground">{page}/{totalPages}</span><Button size="sm" variant="outline" disabled={page>=totalPages} onClick={()=>setPage(p=>Math.min(totalPages,p+1))}>Berikutnya</Button></div></footer>}
    </section>

    {selected && <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 p-4" onMouseDown={e=>{if(e.target===e.currentTarget)setSelected(null);}}><section role="dialog" aria-modal="true" aria-labelledby="ftw-detail-title" className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border bg-background shadow-xl"><header className="flex items-center justify-between border-b p-4"><div><h2 id="ftw-detail-title" className="font-semibold">Detail Laporan FTW</h2><p className="text-xs text-muted-foreground">{selected.member?.name ?? "Nama tidak ditemukan"} · {selected.nik}</p></div><Button size="sm" variant="outline" onClick={()=>setSelected(null)}>Tutup</Button></header><div className="overflow-y-auto p-4 space-y-4"><div className="grid gap-3 rounded-lg bg-muted/40 p-3 sm:grid-cols-2"><div><p className="text-xs text-muted-foreground">Tanggal pemeriksaan</p><p className="font-medium">{formatDate(selected.eventDate)}</p></div><div><p className="text-xs text-muted-foreground">Shift</p><p className="font-medium">{selected.shift==="DAY"?"Day Shift":"Night Shift"}</p></div><div><p className="text-xs text-muted-foreground">Jabatan</p><p className="font-medium">{selected.member?.jabatan ?? "—"}</p></div><div><p className="text-xs text-muted-foreground">Kategori</p><p className="font-medium">{selected.category}</p></div><div><p className="text-xs text-muted-foreground">Total Score</p><p className="font-semibold">{selected.totalScore}</p></div><div><p className="text-xs text-muted-foreground">Status Kelelahan</p><p className="font-semibold">{selected.fatigueStatus==="AMAN_BEKERJA"?"Aman Bekerja":selected.fatigueStatus==="PENGAWASAN_PRIBADI"?"Di Bawah Pengawasan Pribadi":selected.fatigueStatus==="PENGAWASAN_PENGAWAS"?"Di Bawah Pengawasan Pengawas":"Tidak Dapat Bekerja"}</p></div></div><div className="space-y-3"><h3 className="font-semibold">Jawaban Pemeriksaan</h3>{selected.answers.map((answer,index)=><div key={answer.questionId} className="rounded-lg border p-3"><p className="text-sm font-medium">{index+1}. {answer.questionText}</p><p className="mt-2 text-sm text-muted-foreground">{formatAnswer(answer)}</p>{answer.note&&<p className="mt-2 rounded-md bg-muted/40 p-2 text-xs"><b>Catatan:</b> {answer.note}</p>}</div>)}</div><p className="text-xs text-muted-foreground">Dikirim pada {new Date(selected.submittedAt).toLocaleString("id-ID")}</p></div></section></div>}
  </div>;
}
