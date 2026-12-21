import { useEffect, useMemo, useState } from "react";
import { customFetch } from "@/api-client/custom-fetch";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Download, RefreshCw } from "lucide-react";

type Agenda = { id: string; title: string; eventDate: string; shift: "DAY" | "NIGHT" | "MOBILE"; speakerName: string; status: string };
type Participant = {
  id: string; agendaId: string; nik: string; participantName: string; jabatan: string; department: string;
  scorePercentage: string | number; durationSeconds: number; submittedAt: string;
};
type ReportData = { agendas: Agenda[]; participants: Participant[]; answers: Array<{ participantId: string; isCorrect: boolean }> };

const dateLabel = (value: string) => {
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
};
const durationLabel = (seconds: number) => {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remaining = seconds % 60;
  return [hours, minutes, remaining].map(value => String(value).padStart(2, "0")).join(":");
};
const shiftLabel = (shift: Agenda["shift"]) => shift === "DAY" ? "Shift 1" : shift === "MOBILE" ? "Tim Mobile" : "Shift 2";
const weekStart = (value: string) => {
  const date = new Date(value + "T00:00:00");
  const day = date.getDay() || 7;
  date.setDate(date.getDate() - day + 1);
  return date.toLocaleDateString("en-CA");
};

export default function SafetyTalkPostTestReport() {
  const { toast } = useToast();
  const [data, setData] = useState<ReportData>({ agendas: [], participants: [], answers: [] });
  const [loading, setLoading] = useState(true);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [period, setPeriod] = useState<"ALL" | "WEEK" | "MONTH" | "CUSTOM">("ALL");

  async function loadReport() {
    setLoading(true);
    try {
      const query = new URLSearchParams();
      if (period === "CUSTOM" && from) query.set("from", from);
      if (period === "CUSTOM" && to) query.set("to", to);
      const queryString = query.toString();
      const suffix = queryString ? "?" + queryString : "";
      const result = await customFetch<ReportData>("/api/safety-talk-post-test/reports" + suffix, { responseType: "json", credentials: "include" });
      setData(result);
    } catch (error) {
      toast({ title: "Laporan belum dapat dimuat", description: error instanceof Error ? error.message : "Terjadi kesalahan saat memuat laporan.", variant: "destructive" });
    } finally { setLoading(false); }
  }

  useEffect(() => { void loadReport(); }, []);

  const agendaById = useMemo(() => new Map(data.agendas.map(agenda => [agenda.id, agenda])), [data.agendas]);
  const participants = useMemo(() => {
    let rows = data.participants;
    if (period === "WEEK") {
      const cutoff = new Date(); cutoff.setDate(cutoff.getDate() - 7);
      rows = rows.filter(row => new Date(row.submittedAt) >= cutoff);
    } else if (period === "MONTH") {
      const cutoff = new Date(); cutoff.setDate(cutoff.getDate() - 30);
      rows = rows.filter(row => new Date(row.submittedAt) >= cutoff);
    }
    return rows;
  }, [data.participants, period]);

  const averageScore = participants.length ? participants.reduce((sum, row) => sum + Number(row.scorePercentage), 0) / participants.length : 0;
  const perfectCount = participants.filter(row => Number(row.scorePercentage) === 100).length;
  const timedParticipants = participants.filter(row => row.durationSeconds > 0);
  const averageDuration = timedParticipants.length ? Math.round(timedParticipants.reduce((sum, row) => sum + row.durationSeconds, 0) / timedParticipants.length) : 0;
  const ranked = [...participants].sort((a, b) => Number(b.scorePercentage) - Number(a.scorePercentage) || a.durationSeconds - b.durationSeconds || new Date(a.submittedAt).getTime() - new Date(b.submittedAt).getTime());
  const fastest = [...timedParticipants].sort((a, b) => a.durationSeconds - b.durationSeconds)[0];
  const mostAccurate = ranked[0];
  const weeklyTrend = useMemo(() => {
    const groups = new Map<string, { count: number; total: number }>();
    for (const row of participants) {
      const key = weekStart(agendaById.get(row.agendaId)?.eventDate ?? row.submittedAt.slice(0, 10));
      const current = groups.get(key) ?? { count: 0, total: 0 };
      current.count += 1; current.total += Number(row.scorePercentage); groups.set(key, current);
    }
    return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([week, value]) => ({ week, average: value.total / value.count, count: value.count }));
  }, [participants, agendaById]);
  const maxTrend = Math.max(100, ...weeklyTrend.map(item => item.average));

  function exportCsv() {
    const headers = ["Materi", "Tanggal", "Shift", "Pembicara", "Nama Peserta", "NIK", "Jabatan", "Departemen", "Nilai", "Durasi (detik)", "Waktu Submit"];
    const rows = ranked.map(row => {
      const agenda = agendaById.get(row.agendaId);
      return [agenda?.title ?? "", agenda?.eventDate ?? "", agenda ? shiftLabel(agenda.shift) : "", agenda?.speakerName ?? "", row.participantName, row.nik, row.jabatan, row.department, Number(row.scorePercentage), row.durationSeconds, row.submittedAt];
    });
    const csv = [headers, ...rows].map(row => row.map(value => '"' + String(value ?? "").replaceAll('"', '""') + '"').join(",")).join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = "Laporan_Post_Test_Safety_Talk.csv"; anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <header className="rounded-2xl bg-gradient-to-r from-sky-700 via-blue-800 to-blue-950 p-5 text-white shadow-sm sm:p-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-sky-100">Program Zero Harm 2.0</p>
        <h1 className="mt-1 text-2xl font-bold">Laporan Post Test Safety Talk</h1>
        <p className="mt-1 text-sm text-sky-100">Rekap seluruh materi, hasil peserta, tren nilai, dan durasi pengerjaan.</p>
      </header>

      <section className="flex flex-wrap items-end justify-between gap-3 rounded-xl border bg-white p-4 shadow-sm">
        <div className="space-y-2">
          <p className="text-sm font-semibold">Periode laporan</p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant={period === "ALL" ? "default" : "outline"} onClick={() => setPeriod("ALL")}>Seluruh periode</Button>
            <Button size="sm" variant={period === "WEEK" ? "default" : "outline"} onClick={() => setPeriod("WEEK")}>7 hari terakhir</Button>
            <Button size="sm" variant={period === "MONTH" ? "default" : "outline"} onClick={() => setPeriod("MONTH")}>30 hari terakhir</Button>
            <Button size="sm" variant={period === "CUSTOM" ? "default" : "outline"} onClick={() => setPeriod("CUSTOM")}>Rentang tanggal</Button>
          </div>
          {period === "CUSTOM" && <div className="flex flex-wrap items-center gap-2"><Input aria-label="Tanggal mulai" type="date" value={from} onChange={event => setFrom(event.target.value)} className="w-auto" /><span className="text-sm text-muted-foreground">sampai</span><Input aria-label="Tanggal akhir" type="date" value={to} onChange={event => setTo(event.target.value)} className="w-auto" /><Button size="sm" onClick={() => void loadReport()}>Terapkan</Button></div>}
        </div>
        <div className="flex gap-2"><Button size="sm" variant="outline" onClick={() => void loadReport()} disabled={loading}><RefreshCw className="mr-2 h-4 w-4" />Muat ulang</Button><Button size="sm" onClick={exportCsv} disabled={!participants.length}><Download className="mr-2 h-4 w-4" />Export CSV</Button></div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border bg-white p-4"><p className="text-sm text-muted-foreground">Total peserta</p><p className="mt-1 text-2xl font-bold tabular-nums">{participants.length}</p></div>
        <div className="rounded-xl border bg-white p-4"><p className="text-sm text-muted-foreground">Rata-rata nilai</p><p className="mt-1 text-2xl font-bold tabular-nums">{averageScore.toFixed(1)}</p></div>
        <div className="rounded-xl border bg-white p-4"><p className="text-sm text-muted-foreground">Nilai sempurna (100)</p><p className="mt-1 text-2xl font-bold tabular-nums">{perfectCount}</p></div>
        <div className="rounded-xl border bg-white p-4"><p className="text-sm text-muted-foreground">Rata-rata durasi</p><p className="mt-1 text-2xl font-bold tabular-nums">{durationLabel(averageDuration)}</p></div>
      </section>

      <section className="rounded-xl border bg-white p-4 shadow-sm">
        <h2 className="font-semibold">Tren nilai rata-rata per minggu</h2>
        {weeklyTrend.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">Belum ada data hasil pada periode ini.</p> : <div className="mt-4 space-y-3">{weeklyTrend.map(item => <div key={item.week} className="grid grid-cols-[105px_1fr_72px] items-center gap-3 text-sm"><span className="text-muted-foreground">{dateLabel(item.week)}</span><div className="h-3 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-blue-600" style={{ width: Math.max(2, item.average / maxTrend * 100) + "%" }} /></div><span className="text-right font-semibold tabular-nums">{item.average.toFixed(1)} <span className="text-xs font-normal text-muted-foreground">({item.count})</span></span></div>)}</div>}
      </section>

      <section className="grid gap-3 lg:grid-cols-2">
        <div className="rounded-xl border bg-white p-4"><h2 className="font-semibold">Peserta tercepat</h2>{fastest ? <div className="mt-2"><p className="font-medium">{fastest.participantName}</p><p className="text-sm text-muted-foreground">{fastest.nik} · {agendaById.get(fastest.agendaId)?.title ?? "-"}</p><p className="mt-1 text-xl font-bold tabular-nums">{durationLabel(fastest.durationSeconds)}</p></div> : <p className="mt-2 text-sm text-muted-foreground">Belum ada data.</p>}</div>
        <div className="rounded-xl border bg-white p-4"><h2 className="font-semibold">Nilai tertinggi</h2>{mostAccurate ? <div className="mt-2"><p className="font-medium">{mostAccurate.participantName}</p><p className="text-sm text-muted-foreground">{mostAccurate.nik} · {agendaById.get(mostAccurate.agendaId)?.title ?? "-"}</p><p className="mt-1 text-xl font-bold tabular-nums">{Number(mostAccurate.scorePercentage).toFixed(2)} / 100</p></div> : <p className="mt-2 text-sm text-muted-foreground">Belum ada data.</p>}</div>
      </section>

      <section className="rounded-xl border bg-white p-4 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-semibold">Detail hasil peserta</h2><p className="text-xs text-muted-foreground">Urutan nilai tertinggi, kemudian durasi tercepat.</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold">{participants.length} peserta</span></div>
        {loading ? <p className="text-sm text-muted-foreground">Memuat laporan...</p> : participants.length === 0 ? <p className="rounded-lg bg-slate-50 p-4 text-sm text-muted-foreground">Belum ada hasil Post Test pada periode ini.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-sm"><thead><tr className="border-b text-xs text-muted-foreground"><th className="px-2 py-3">#</th><th className="px-2 py-3">Peserta</th><th className="px-2 py-3">Materi</th><th className="px-2 py-3">Jabatan</th><th className="px-2 py-3 text-right">Nilai</th><th className="px-2 py-3">Waktu submit</th><th className="px-2 py-3">Durasi</th></tr></thead><tbody>{ranked.map((row,index) => { const agenda=agendaById.get(row.agendaId); return <tr key={row.id} className="border-b last:border-0"><td className="px-2 py-3 tabular-nums">{index+1}</td><td className="px-2 py-3"><p className="font-medium">{row.participantName}</p><p className="text-xs text-muted-foreground">{row.nik}</p></td><td className="px-2 py-3"><p className="font-medium">{agenda?.title ?? "-"}</p><p className="text-xs text-muted-foreground">{agenda ? dateLabel(agenda.eventDate) + " · " + shiftLabel(agenda.shift) : "-"}</p></td><td className="px-2 py-3">{row.jabatan}</td><td className="px-2 py-3 text-right font-semibold tabular-nums">{Number(row.scorePercentage).toFixed(2)}</td><td className="px-2 py-3 text-xs">{new Date(row.submittedAt).toLocaleString("id-ID")}</td><td className="px-2 py-3 tabular-nums">{durationLabel(row.durationSeconds)}</td></tr>; })}</tbody></table></div>}
      </section>
    </div>
  );
}
