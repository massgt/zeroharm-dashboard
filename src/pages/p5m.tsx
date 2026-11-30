import { useEffect, useState } from "react";
import { customFetch } from "@/api-client/custom-fetch";
import { useAuth } from "@/auth/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";

type ScheduleItem = { id: string; sequenceNo: number; activityTitle: string; activityDetail?: string | null; location?: string | null };
type Schedule = { id: string; scheduleDate: string; title: string; notes?: string | null; status: string; items?: ScheduleItem[] };
type ScheduleDetail = Schedule & { items: ScheduleItem[]; submissions: Array<{ id: string; shift: string; submittedAt: string; supervisorUserId: string; items: Array<{ scheduleItemId: string; isCompliant: boolean; actualTitle?: string | null; notes?: string | null }> }> };
type ReportItem = { scheduleItemId: string; isCompliant: boolean; actualTitle: string; notes: string };

export default function P5M() {
  const { role, isAuthenticated } = useAuth();
  const { toast } = useToast();
  const canReport = ["admin", "pjo", "supervisor"].includes(role);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [detail, setDetail] = useState<ScheduleDetail | null>(null);
  const [shift, setShift] = useState<"DAY" | "NIGHT">("DAY");
  const [lateReason, setLateReason] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<Record<string, ReportItem>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function loadSchedules() {
    const result = await customFetch<Schedule[]>("/api/p5m/schedules", { responseType: "json", credentials: "include" });
    setSchedules(result);
    if (!selectedId && result[0]) setSelectedId(result[0].id);
  }

  async function loadDetail(id: string) {
    if (!id) return;
    const result = await customFetch<ScheduleDetail>(`/api/p5m/schedules/${id}`, { responseType: "json", credentials: "include" });
    setDetail(result);
    setItems(Object.fromEntries(result.items.map(item => [item.id, { scheduleItemId: item.id, isCompliant: true, actualTitle: item.activityTitle, notes: "" }])));
  }

  useEffect(() => {
    if (!isAuthenticated || !["admin", "pjo", "supervisor"].includes(role)) { setLoading(false); return; }
    loadSchedules().catch(err => setError(err instanceof Error ? err.message : "Gagal memuat jadwal P5M.")).finally(() => setLoading(false));
  }, [isAuthenticated, role]);

  useEffect(() => { if (selectedId) loadDetail(selectedId).catch(err => setError(err instanceof Error ? err.message : "Gagal memuat detail P5M.")); }, [selectedId]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!detail) return;
    setSubmitting(true); setError("");
    try {
      await customFetch("/api/p5m/submissions", {
        method: "POST",
        body: JSON.stringify({ scheduleId: detail.id, shift, lateReason, notes, items: detail.items.map(item => items[item.id]) }),
        responseType: "json", credentials: "include",
      });
      toast({ title: "Laporan P5M berhasil dikirim" });
      await loadDetail(detail.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengirim laporan P5M.");
    } finally { setSubmitting(false); }
  }

  if (!isAuthenticated) return <div className="rounded-lg border p-6">Silakan login untuk mengakses P5M.</div>;
  if (!canReport) return <div className="rounded-lg border p-6">Akun Anda tidak memiliki akses P5M.</div>;

  return <main className="mx-auto max-w-4xl space-y-5">
    <header><h1 className="text-2xl font-bold">Pelaporan P5M</h1><p className="mt-1 text-sm text-muted-foreground">Pilih jadwal dan lengkapi laporan pelaksanaan P5M sesuai shift.</p></header>
    {loading ? <p className="text-sm text-muted-foreground">Memuat jadwal...</p> : schedules.length === 0 ? <div className="rounded-lg border p-5 text-sm text-muted-foreground">Belum ada jadwal P5M yang dipublikasikan.</div> : <>
      <section className="rounded-lg border bg-card p-4 space-y-3">
        <label className="block text-sm font-medium">Jadwal P5M</label>
        <select className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={selectedId} onChange={event => setSelectedId(event.target.value)}>
          {schedules.map(schedule => <option key={schedule.id} value={schedule.id}>{schedule.scheduleDate} — {schedule.title}</option>)}
        </select>
        {detail?.notes && <p className="text-sm text-muted-foreground">{detail.notes}</p>}
      </section>
      {detail && <form onSubmit={submit} className="space-y-4">
        <section className="rounded-lg border bg-card p-4 grid gap-3 sm:grid-cols-2">
          <div><label className="mb-1 block text-sm font-medium">Tanggal P5M</label><Input value={detail.scheduleDate} readOnly /></div>
          <div><label className="mb-1 block text-sm font-medium">Shift</label><select className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={shift} onChange={event => setShift(event.target.value as "DAY" | "NIGHT")}><option value="DAY">Day Shift</option><option value="NIGHT">Night Shift</option></select></div>
        </section>
        {detail.items.map((item, index) => <section key={item.id} className="rounded-lg border bg-card p-4 space-y-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Tema Plan</p>
            <p className="font-medium">{index + 1}. {item.activityTitle}</p>
            {item.activityDetail && <p className="mt-1 text-sm text-muted-foreground">{item.activityDetail}</p>}
            {item.location && <p className="mt-1 text-xs text-muted-foreground">Lokasi: {item.location}</p>}
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium">Status pelaksanaan tema</p>
            <div className="flex flex-wrap gap-4 text-sm">
              <label className="flex items-center gap-2"><input type="radio" name={item.id} checked={items[item.id]?.isCompliant === true} onChange={() => setItems(old => ({ ...old, [item.id]: { ...old[item.id], isCompliant: true, actualTitle: item.activityTitle } }))}/> Sesuai</label>
              <label className="flex items-center gap-2"><input type="radio" name={item.id} checked={items[item.id]?.isCompliant === false} onChange={() => setItems(old => ({ ...old, [item.id]: { ...old[item.id], isCompliant: false, actualTitle: "" } }))}/> Tidak sesuai</label>
            </div>
          </div>
          <div className="rounded-md bg-muted/40 p-3 space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Tema Aktual</p>
            {items[item.id]?.isCompliant === true
              ? <p className="text-sm font-medium">{item.activityTitle}</p>
              : <Input placeholder="Ketik tema aktual yang disampaikan pengawas" value={items[item.id]?.actualTitle ?? ""} onChange={event => setItems(old => ({ ...old, [item.id]: { ...old[item.id], actualTitle: event.target.value } }))} required/>}
          </div>
          <Input placeholder="Keterangan (opsional)" value={items[item.id]?.notes ?? ""} onChange={event => setItems(old => ({ ...old, [item.id]: { ...old[item.id], notes: event.target.value } }))}/>
        </section>)}
        <section className="rounded-lg border bg-card p-4 space-y-3">
          <Input value={lateReason} onChange={event => setLateReason(event.target.value)} placeholder="Alasan keterlambatan (wajib jika melaporkan tanggal sebelumnya)"/>
          <Input value={notes} onChange={event => setNotes(event.target.value)} placeholder="Catatan umum (opsional)"/>
        </section>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button type="submit" className="w-full" disabled={submitting}>{submitting ? "Mengirim..." : "Kirim Laporan P5M"}</Button>
      </form>}
      {detail?.submissions?.length ? <section className="space-y-2"><h2 className="font-semibold">Riwayat Laporan pada Jadwal Ini</h2><div className="rounded-lg border divide-y">{detail.submissions.map(submission => <div key={submission.id} className="p-3 text-sm"><div className="font-medium">{submission.shift === "DAY" ? "Day Shift" : "Night Shift"} · {new Date(submission.submittedAt).toLocaleString("id-ID")}</div><p className="text-xs text-muted-foreground mt-1">{submission.items.filter(item => item.isCompliant).length} sesuai · {submission.items.filter(item => !item.isCompliant).length} berbeda</p></div>)}</div></section> : null}
    </>}
  </main>;
}
