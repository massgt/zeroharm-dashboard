import { useEffect, useRef, useState } from "react";
import ExcelJS from "exceljs";
import { customFetch } from "@/api-client/custom-fetch";
import { Button } from "@/components/ui/button";
import { DataLoading } from "@/components/data-loading";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";

type Schedule = {
  id: string;
  scheduleDate: string;
  title: string;
  notes?: string | null;
  status: string;
  items?: Array<{ id: string; sequenceNo: number; activityTitle: string; activityDetail?: string | null; location?: string | null }>;
};
type PlanRow = { scheduleDate: string; title: string; notes: string; activityTitle: string };
type CorrectionRequest = { id: string; p5mSubmissionId: string; currentSupervisorUserId: string; currentShift: "DAY" | "NIGHT" | "MOBILE"; reason: string; createdAt: string; requesterNik?: string | null; requesterName?: string | null; eventDate: string; p5mShift: string };
type SupervisorOption = { id: string; nik?: string | null; name?: string | null };
type CorrectionPayload = { requests: CorrectionRequest[]; supervisors: SupervisorOption[] };

const blank = { scheduleDate: "", title: "Jadwal P5M", notes: "", activityTitle: "" };

export default function P5MManagement() {
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [form, setForm] = useState(blank);
  const [editingId, setEditingId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState({ processed: 0, total: 0, created: 0, updated: 0, skipped: 0, phase: "" });
  const [error, setError] = useState("");
  const [corrections, setCorrections] = useState<CorrectionRequest[]>([]);
  const [supervisorOptions, setSupervisorOptions] = useState<SupervisorOption[]>([]);
  const [correctionTargets, setCorrectionTargets] = useState<Record<string, { supervisorId: string; shift: string; note: string }>>({});
  const [reviewingCorrectionId, setReviewingCorrectionId] = useState("");
  const [schedulePage, setSchedulePage] = useState(1);
  const [scheduleMonth, setScheduleMonth] = useState(String(new Date().getMonth() + 1).padStart(2, "0"));
  const [scheduleYear, setScheduleYear] = useState(String(new Date().getFullYear()));
  const schedulePageSize = 10;

  async function load() {
    const data = await customFetch<Schedule[]>("/api/p5m/schedules?from=2026-01-01&to=2027-12-31", { responseType: "json", credentials: "include" });
    setSchedules([...data].sort((a, b) => a.scheduleDate.localeCompare(b.scheduleDate)));
  }
  useEffect(() => { load().catch(e => setError(e instanceof Error ? e.message : "Gagal memuat jadwal P5M.")).finally(() => setLoading(false)); }, []);
  useEffect(() => { let active = true; customFetch<CorrectionPayload>("/api/p5m/responsibility-corrections", { responseType: "json", credentials: "include" }).then(data => { if (active) { setCorrections(data.requests); setSupervisorOptions(data.supervisors); } }).catch(err => { if (active) setError(err instanceof Error ? err.message : "Gagal memuat permintaan koreksi penanggung jawab."); }); return () => { active = false; }; }, []);
  async function reviewCorrection(item: CorrectionRequest, decision: "APPROVED" | "REJECTED") { const target = correctionTargets[item.id] ?? { supervisorId: item.currentSupervisorUserId, shift: item.currentShift, note: "" }; if (decision === "REJECTED" && !target.note.trim()) { setError("Alasan penolakan koreksi wajib diisi."); return; } setReviewingCorrectionId(item.id); setError(""); try { await customFetch("/api/p5m/responsibility-corrections/" + item.id + "/review", { method: "PATCH", responseType: "json", credentials: "include", body: JSON.stringify({ decision, newSupervisorUserId: target.supervisorId, newShift: target.shift, reviewNote: target.note.trim() }) }); setCorrections(rows => rows.filter(row => row.id !== item.id)); toast({ title: decision === "APPROVED" ? "Koreksi penanggung jawab diterapkan" : "Permintaan koreksi ditolak" }); } catch (err) { setError(err instanceof Error ? err.message : "Gagal memproses koreksi penanggung jawab."); } finally { setReviewingCorrectionId(""); } }

  function resetForm() { setForm(blank); setEditingId(""); setError(""); }
  const filteredSchedules = schedules.filter(row => row.scheduleDate.slice(5, 7) === scheduleMonth && row.scheduleDate.slice(0, 4) === scheduleYear);
  const totalSchedulePages = Math.max(1, Math.ceil(filteredSchedules.length / schedulePageSize));
  const visibleSchedules = filteredSchedules.slice((schedulePage - 1) * schedulePageSize, schedulePage * schedulePageSize);
  const scheduleYears = [...new Set(schedules.map(row => row.scheduleDate.slice(0, 4)))].sort();
  async function editSchedule(schedule: Schedule) {
    setError("");
    try {
      const detail = await customFetch<Schedule>("/api/p5m/schedules/" + schedule.id, { responseType: "json", credentials: "include" });
      setEditingId(schedule.id);
      setForm({ scheduleDate: detail.scheduleDate, title: detail.title, notes: detail.notes ?? "", activityTitle: detail.items?.[0]?.activityTitle ?? "" });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat detail jadwal.");
    }
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true); setError("");
    try {
      const payload = { scheduleDate: form.scheduleDate, title: form.title, notes: form.notes, items: [{ activityTitle: form.activityTitle }] };
      if (editingId) {
        await customFetch(`/api/p5m/schedules/${editingId}`, { method: "PUT", body: JSON.stringify(payload), responseType: "json", credentials: "include" });
      } else {
        await customFetch("/api/p5m/schedules", { method: "POST", body: JSON.stringify(payload), responseType: "json", credentials: "include" });
      }
      toast({ title: editingId ? "Jadwal P5M diperbarui" : "Jadwal P5M ditambahkan" });
      resetForm(); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Gagal menyimpan jadwal."); }
    finally { setSaving(false); }
  }

  async function archive(schedule: Schedule) {
    if (!window.confirm(`Arsipkan jadwal P5M tanggal ${schedule.scheduleDate}?`)) return;
    try {
      await customFetch(`/api/p5m/schedules/${schedule.id}/archive`, { method: "PATCH", responseType: "json", credentials: "include" });
      toast({ title: "Jadwal P5M diarsipkan" }); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Gagal mengarsipkan jadwal."); }
  }

  async function downloadTemplate() {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = "MINERGO VISI MAXIMA";
    workbook.subject = "Template Import Jadwal P5M";
    workbook.created = new Date();

    const guide = workbook.addWorksheet("Petunjuk");
    guide.mergeCells("A1:F1");
    guide.getCell("A1").value = "PETUNJUK TEMPLATE IMPORT JADWAL P5M";
    guide.getCell("A1").font = { bold: true, size: 15, color: { argb: "FFFFFFFF" } };
    guide.getCell("A1").fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF17365D" } };
    guide.getRow(1).height = 28;
    const instructions = [
      ["Tujuan", "Template untuk menginput jadwal/tema Plan P5M melalui menu Management Data P5M."],
      ["Sheet import", "Isi data pada sheet Jadwal P5M. Sheet Petunjuk hanya sebagai panduan."],
      ["Kolom wajib", "Tanggal wajib di kolom C dan Judul Plan wajib di kolom D."],
      ["Format tanggal", "Gunakan format tanggal Excel dd/mm/yyyy, contoh 01/12/2026."],
      ["Satu tema per tanggal", "Satu tanggal menggunakan satu tema Plan yang berlaku untuk Shift 1 dan Shift 2."],
      ["Mulai baris", "Header berada di baris 2 dan data dimulai dari baris 3. Jangan mengubah susunan kolom."],
      ["Riwayat laporan", "Jadwal yang sudah memiliki laporan pelaksanaan akan dilewati saat import untuk menjaga riwayat."],
    ];
    instructions.forEach(([label, detail], index) => {
      const row = guide.getRow(index + 3);
      row.getCell(1).value = label;
      row.getCell(1).font = { bold: true, color: { argb: "FF17365D" } };
      row.getCell(2).value = detail;
      row.getCell(2).alignment = { wrapText: true, vertical: "middle" };
      guide.mergeCells(index + 3, 2, index + 3, 6);
      row.height = 32;
    });
    guide.getColumn(1).width = 23;
    for (let col = 2; col <= 6; col++) guide.getColumn(col).width = 19;
    guide.views = [{ state: "frozen", ySplit: 2 }];

    const sheet = workbook.addWorksheet("Jadwal P5M");
    sheet.mergeCells("A1:E1");
    sheet.getCell("A1").value = "JADWAL PLAN P5M";
    sheet.getCell("A1").font = { bold: true, size: 15, color: { argb: "FFFFFFFF" } };
    sheet.getCell("A1").fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF17365D" } };
    sheet.getCell("A1").alignment = { horizontal: "center", vertical: "middle" };
    sheet.getRow(1).height = 28;
    const headers = ["No.", "Periode", "Tanggal", "Judul Plan", "Keterangan"];
    const header = sheet.getRow(2);
    headers.forEach((value, index) => {
      const cell = header.getCell(index + 1);
      cell.value = value;
      cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF4472C4" } };
      cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    });
    header.height = 24;
    for (let rowNo = 3; rowNo <= 52; rowNo++) {
      const row = sheet.getRow(rowNo);
      row.getCell(1).value = rowNo - 2;
      row.getCell(3).numFmt = "dd/mm/yyyy";
      row.height = 22;
      for (let col = 1; col <= 5; col++) {
        row.getCell(col).alignment = { vertical: "middle", wrapText: true };
        row.getCell(col).border = { bottom: { style: "hair", color: { argb: "FFD9E2F3" } } };
      }
    }
    sheet.columns = [
      { width: 8 }, { width: 18 }, { width: 18 }, { width: 48 }, { width: 32 },
    ];
    sheet.views = [{ state: "frozen", ySplit: 2, xSplit: 2 }];
    sheet.autoFilter = { from: "A2", to: "E52" };

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "Template_Import_Jadwal_P5M.xlsx";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast({ title: "Template Excel berhasil dibuat", description: "Silakan isi sheet Jadwal P5M, lalu unggah kembali melalui Import Excel." });
  }

  async function importExcel(file?: File) {
    if (!file) return;
    setImporting(true); setError("");
    setImportProgress({ processed: 0, total: 0, created: 0, updated: 0, skipped: 0, phase: "Membaca file Excel..." });
    try {
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(await file.arrayBuffer());
      const sheet = workbook.getWorksheet("Jadwal P5M");
      if (!sheet) throw new Error("Sheet 'Jadwal P5M' tidak ditemukan. Gunakan template resmi dari dashboard.");
      const rows: PlanRow[] = [];
      for (let rowNo = 3; rowNo <= sheet.rowCount; rowNo++) {
        const row = sheet.getRow(rowNo);
        const rawDate = row.getCell(3).value;
        const rawTitle = row.getCell(4).value;
        if (!rawDate && !rawTitle) continue;
        if (!rawDate || !rawTitle) throw new Error(`Baris ${rowNo}: Tanggal dan Judul Plan wajib diisi bersamaan.`);
        let dateValue = "";
        if (rawDate instanceof Date) dateValue = [rawDate.getFullYear(), String(rawDate.getMonth() + 1).padStart(2, "0"), String(rawDate.getDate()).padStart(2, "0")].join("-");
        else if (typeof rawDate === "string") {
          const value = rawDate.trim();
          const dmy = value.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
          if (dmy) dateValue = [dmy[3], dmy[2].padStart(2, "0"), dmy[1].padStart(2, "0")].join("-");
          else if (/^\d{4}-\d{2}-\d{2}$/.test(value)) dateValue = value;
        } else if (typeof rawDate === "number") {
          const parsed = new Date(Date.UTC(1899, 11, 30) + rawDate * 86400000);
          dateValue = [parsed.getUTCFullYear(), String(parsed.getUTCMonth() + 1).padStart(2, "0"), String(parsed.getUTCDate()).padStart(2, "0")].join("-");
        }
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dateValue)) throw new Error(`Baris ${rowNo}: Format tanggal tidak valid. Gunakan dd/mm/yyyy.`);
        const title = typeof rawTitle === "string" ? rawTitle.trim() : String(rawTitle).trim();
        if (!title) throw new Error(`Baris ${rowNo}: Judul Plan tidak boleh kosong.`);
        rows.push({ scheduleDate: dateValue, title: "Jadwal P5M", notes: "", activityTitle: title });
      }
      if (!rows.length) throw new Error("Tidak ada data tanggal dan judul Plan pada kolom C dan D.");
      if (new Set(rows.map(row => row.scheduleDate)).size !== rows.length) throw new Error("Ada tanggal yang duplikat. Pastikan satu tanggal hanya muncul satu kali.");

      setImportProgress({ processed: 0, total: rows.length, created: 0, updated: 0, skipped: 0, phase: "Mengirim data dan memulai import..." });
      const response = await fetch("/api/p5m/schedules/import/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/x-ndjson" },
        body: JSON.stringify({ schedules: rows }),
        credentials: "include",
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null) as { error?: string } | null;
        throw new Error(body?.error || `Import gagal (HTTP ${response.status}).`);
      }
      if (!response.body) throw new Error("Browser tidak mendukung pembacaan progres import.");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let pending = "";
      let completed = false;
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        pending += decoder.decode(value, { stream: true });
        const lines = pending.split("\n");
        pending = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const event = JSON.parse(line) as { type: string; processed?: number; total?: number; created?: number; updated?: number; skipped?: number; error?: string };
          if (event.type === "progress") {
            setImportProgress({
              processed: event.processed ?? 0, total: event.total ?? rows.length,
              created: event.created ?? 0, updated: event.updated ?? 0, skipped: event.skipped ?? 0,
              phase: "Memproses data jadwal P5M...",
            });
          } else if (event.type === "complete") {
            completed = true;
            setImportProgress({
              processed: event.total ?? rows.length, total: event.total ?? rows.length,
              created: event.created ?? 0, updated: event.updated ?? 0, skipped: event.skipped ?? 0,
              phase: "Import selesai",
            });
            toast({ title: "Import jadwal selesai", description: `${event.created ?? 0} baru · ${event.updated ?? 0} diperbarui · ${event.skipped ?? 0} dilewati karena sudah ada laporan` });
          } else if (event.type === "error") throw new Error(event.error || "Import jadwal P5M gagal diproses.");
        }
      }
      if (!completed) throw new Error("Koneksi terputus sebelum hasil import diterima. Periksa daftar jadwal sebelum mengulangi import.");
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Gagal membaca atau mengimpor Excel."); }
    finally { setImporting(false); if (fileRef.current) fileRef.current.value = ""; }
  }

  return <main className="mx-auto max-w-6xl space-y-6">
    <header>
      <h1 className="text-2xl font-bold">Management Data P5M</h1>
      <p className="mt-1 text-sm text-muted-foreground">Atur tema Plan P5M per tanggal. Satu tema berlaku untuk Shift 1 dan Shift 2; laporan aktual tetap dicatat terpisah.</p>
    </header>

    <section className="rounded-lg border bg-card p-4 space-y-3">
      <div><h2 className="font-semibold">Import Jadwal dari Excel</h2><p className="text-sm text-muted-foreground">Gunakan file Jadwal Tema P5M dengan Tanggal di kolom C dan Judul Plan di kolom D.</p></div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="outline" onClick={() => void downloadTemplate()}>
          Download Template Excel
        </Button>
        <input ref={fileRef} type="file" accept=".xlsx" className="block max-w-full text-sm file:mr-3 file:rounded-md file:border file:bg-background file:px-3 file:py-2" onChange={e => void importExcel(e.target.files?.[0])}/>
        {importing && <span className="text-sm text-muted-foreground">{importProgress.phase}</span>}
      </div>
      {importing && importProgress.total > 0 && <div className="space-y-2" aria-live="polite">
        <div className="flex justify-between text-xs text-muted-foreground"><span>Progres import</span><span>{Math.round((importProgress.processed / importProgress.total) * 100)}% · {importProgress.processed}/{importProgress.total}</span></div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-all duration-200" style={{ width: `${Math.round((importProgress.processed / importProgress.total) * 100)}%` }}/></div>
        <p className="text-xs text-muted-foreground">{importProgress.created} baru · {importProgress.updated} diperbarui · {importProgress.skipped} dilewati</p>
      </div>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <p className="text-xs text-muted-foreground">Tanggal yang belum memiliki laporan dapat ditambahkan atau diperbarui. Jadwal yang sudah memiliki laporan akan dilewati agar riwayat tidak berubah.</p>
    </section>

    <section className="space-y-4 rounded-lg border bg-card p-4">
      <div><h2 className="font-semibold">Koreksi Penanggung Jawab P5M</h2><p className="text-xs text-muted-foreground">Hanya HSE/Admin yang dapat mengubah penanggung jawab atau shift/tim. Perubahan tercatat dalam audit trail.</p></div>
      {corrections.length === 0 ? <p className="text-sm text-muted-foreground">Tidak ada permintaan koreksi yang menunggu.</p> : corrections.map(item => {
        const target = correctionTargets[item.id] ?? { supervisorId: item.currentSupervisorUserId, shift: item.currentShift, note: "" };
        return <article key={item.id} className="space-y-3 rounded-lg border p-3">
          <div className="flex flex-wrap justify-between gap-2"><div><p className="font-semibold">{item.requesterName ?? "Nama tidak ditemukan"} · {item.requesterNik ?? "—"}</p><p className="text-xs text-muted-foreground">{new Date(item.eventDate + "T00:00:00").toLocaleDateString("id-ID")} · {item.currentShift === "DAY" ? "Shift 1" : item.currentShift === "MOBILE" ? "Tim Mobile" : "Shift 2"}</p></div><span className="rounded-full bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-800">Menunggu review</span></div>
          <p className="text-sm"><b>Alasan pengajuan:</b> {item.reason}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-xs font-medium text-muted-foreground">Pengawas penanggung jawab baru<select className="h-10 w-full rounded-md border bg-background px-3 text-sm text-foreground" value={target.supervisorId} onChange={e=>setCorrectionTargets(old=>({...old,[item.id]:{...target,supervisorId:e.target.value}}))}>{supervisorOptions.map(option=><option key={option.id} value={option.id}>{option.name ?? "Nama tidak tersedia"} · {option.nik ?? "—"}</option>)}</select></label>
            <label className="space-y-1 text-xs font-medium text-muted-foreground">Shift / Tim<select className="h-10 w-full rounded-md border bg-background px-3 text-sm text-foreground" value={target.shift} onChange={e=>setCorrectionTargets(old=>({...old,[item.id]:{...target,shift:e.target.value}}))}><option value="DAY">Shift 1</option><option value="MOBILE">Tim Mobile</option><option value="NIGHT">Shift 2</option></select></label>
          </div>
          <label className="block space-y-1 text-xs font-medium text-muted-foreground">Catatan review / alasan penolakan<textarea className="min-h-16 w-full rounded-md border bg-background p-2 text-sm text-foreground" value={target.note} onChange={e=>setCorrectionTargets(old=>({...old,[item.id]:{...target,note:e.target.value}}))} placeholder="Wajib diisi jika menolak; opsional jika menyetujui"/></label>
          <div className="flex justify-end gap-2"><Button size="sm" variant="outline" disabled={reviewingCorrectionId===item.id} onClick={()=>void reviewCorrection(item,"REJECTED")}>Tolak</Button><Button size="sm" disabled={reviewingCorrectionId===item.id} onClick={()=>void reviewCorrection(item,"APPROVED")}>{reviewingCorrectionId===item.id?"Memproses...":"Terapkan Koreksi"}</Button></div>
        </article>;
      })}
    </section>
    <section className="rounded-lg border bg-card p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">{editingId ? "Ubah Jadwal P5M" : "Tambah Jadwal P5M"}</h2>
        {editingId && <Button type="button" variant="outline" size="sm" onClick={resetForm}>Batal Edit</Button>}
      </div>
      <form onSubmit={save} className="grid gap-3 md:grid-cols-2">
        <div><label className="mb-1 block text-sm font-medium">Tanggal</label><Input type="date" value={form.scheduleDate} onChange={e => setForm(v => ({ ...v, scheduleDate: e.target.value }))} required/></div>
        <div><label className="mb-1 block text-sm font-medium">Judul Jadwal</label><Input value={form.title} onChange={e => setForm(v => ({ ...v, title: e.target.value }))} required/></div>
        <div className="md:col-span-2"><label className="mb-1 block text-sm font-medium">Tema Plan</label><Input value={form.activityTitle} onChange={e => setForm(v => ({ ...v, activityTitle: e.target.value }))} placeholder="Masukkan tema P5M sesuai rencana" maxLength={240} required/></div>
        <div className="md:col-span-2"><label className="mb-1 block text-sm font-medium">Keterangan (opsional)</label><Input value={form.notes} onChange={e => setForm(v => ({ ...v, notes: e.target.value }))} placeholder="Keterangan tambahan"/></div>
        <div className="md:col-span-2"><Button type="submit" disabled={saving}>{saving ? "Menyimpan..." : editingId ? "Simpan Perubahan" : "Tambah Jadwal"}</Button></div>
      </form>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </section>

    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold">Daftar Tema Plan</h2><p className="text-xs text-muted-foreground">{filteredSchedules.length} jadwal pada periode terpilih</p></div><div className="flex gap-2"><select aria-label="Filter bulan jadwal" className="h-9 rounded-md border bg-background px-3 text-sm" value={scheduleMonth} onChange={e=>{setScheduleMonth(e.target.value);setSchedulePage(1);}}>{Array.from({length:12},(_,i)=>String(i+1).padStart(2,"0")).map(month=><option key={month} value={month}>{new Date(2026,Number(month)-1,1).toLocaleDateString("id-ID",{month:"long"})}</option>)}</select><select aria-label="Filter tahun jadwal" className="h-9 rounded-md border bg-background px-3 text-sm" value={scheduleYear} onChange={e=>{setScheduleYear(e.target.value);setSchedulePage(1);}}>{scheduleYears.map(year=><option key={year} value={year}>{year}</option>)}</select></div></div>
      {loading ? <DataLoading variant="table" title="Memuat jadwal P5M" rows={5} /> : filteredSchedules.length === 0 ? <div className="rounded-lg border p-5 text-sm text-muted-foreground">Belum ada jadwal P5M.</div> : <div className="overflow-x-auto rounded-lg border bg-card"><table className="w-full min-w-[760px] text-sm"><thead className="bg-muted/60 text-left"><tr><th className="p-3">Tanggal</th><th className="p-3">Tema Plan</th><th className="p-3">Status Data</th><th className="p-3 text-right">Aksi</th></tr></thead><tbody className="divide-y">{visibleSchedules.map(schedule => <tr key={schedule.id}><td className="p-3 whitespace-nowrap">{new Date(`${schedule.scheduleDate}T00:00:00`).toLocaleDateString("id-ID",{day:"2-digit",month:"short",year:"numeric"})}</td><td className="p-3 font-medium">{schedule.items?.[0]?.activityTitle ?? schedule.title}</td><td className="p-3"><span className={schedule.status === "archived" ? "text-muted-foreground" : "text-emerald-700"}>{schedule.status === "archived" ? "Diarsipkan" : "Aktif"}</span></td><td className="p-3 text-right"><div className="flex justify-end gap-2"><Button size="sm" variant="outline" disabled={schedule.status === "archived"} onClick={() => editSchedule(schedule)}>Ubah</Button><Button size="sm" variant="ghost" disabled={schedule.status === "archived"} onClick={() => void archive(schedule)}>Arsipkan</Button></div></td></tr>)}</tbody></table></div>}
      {!loading && filteredSchedules.length > schedulePageSize && <div className="flex items-center justify-between gap-3 text-sm"><span className="text-muted-foreground">Menampilkan {(schedulePage - 1) * schedulePageSize + 1}–{Math.min(schedulePage * schedulePageSize, schedules.length)} dari {filteredSchedules.length} jadwal</span><div className="flex gap-2"><Button size="sm" variant="outline" disabled={schedulePage <= 1} onClick={() => setSchedulePage(page => Math.max(1, page - 1))}>Sebelumnya</Button><span className="self-center text-muted-foreground">Halaman {schedulePage}/{totalSchedulePages}</span><Button size="sm" variant="outline" disabled={schedulePage >= totalSchedulePages} onClick={() => setSchedulePage(page => Math.min(totalSchedulePages, page + 1))}>Berikutnya</Button></div></div>}
    </section>
  </main>;
}
