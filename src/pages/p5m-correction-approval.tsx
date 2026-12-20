import { useEffect, useState } from "react";
import { customFetch } from "@/api-client/custom-fetch";
import { useAuth } from "@/auth/auth-context";
import { Button } from "@/components/ui/button";
import { ClipboardCheck, LoaderCircle, CheckCircle2 } from "lucide-react";

type CorrectionRequest = {
  id: string;
  p5mSubmissionId: string;
  currentSupervisorUserId: string;
  currentShift: "DAY" | "NIGHT" | "MOBILE";
  reason: string;
  createdAt: string;
  requesterNik: string;
  requesterName: string | null;
  eventDate: string;
};
type ReviewData = {
  requests: CorrectionRequest[];
  supervisors: Array<{ id: string; nik: string; name: string | null }>;
};
type Shift = "DAY" | "NIGHT" | "MOBILE";
const shiftLabel = (shift: Shift) => shift === "DAY" ? "Shift 1" : shift === "MOBILE" ? "Tim Mobile" : "Shift 2";

export default function P5MCorrectionApproval() {
  const { role, isAuthenticated } = useAuth();
  const [data, setData] = useState<ReviewData>({ requests: [], supervisors: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [assignments, setAssignments] = useState<Record<string, { supervisorUserId: string; shift: Shift }>>({});
  const [processing, setProcessing] = useState("");
  const [feedback, setFeedback] = useState("");
  const [approvalPage, setApprovalPage] = useState(1);
  const approvalPageSize = 5;
  const approvalPageCount = Math.max(1, Math.ceil(data.requests.length / approvalPageSize));
  const visibleRequests = data.requests.slice((approvalPage - 1) * approvalPageSize, approvalPage * approvalPageSize);

  async function load() {
    setLoading(true);
    setError("");
    try {
      const result = await customFetch<ReviewData>("/api/p5m/responsibility-corrections", { responseType: "json", credentials: "include" });
      setData(result);
      setApprovalPage(1);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Gagal memuat permintaan koreksi P5M.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (isAuthenticated && role === "admin") void load();
  }, [isAuthenticated, role]);

  async function review(request: CorrectionRequest, decision: "APPROVED" | "REJECTED") {
    const note = (notes[request.id] ?? "").trim();
    const assignment = assignments[request.id] ?? { supervisorUserId: request.currentSupervisorUserId, shift: request.currentShift };
    if (decision === "REJECTED" && !note) {
      setError("Catatan penolakan wajib diisi.");
      return;
    }
    if (decision === "APPROVED" && !assignment.supervisorUserId) {
      setError("Pilih Pengawas penanggung jawab yang baru.");
      return;
    }

    setProcessing(request.id);
    setError("");
    setFeedback("");
    try {
      await customFetch("/api/p5m/responsibility-corrections/" + request.id + "/review", {
        method: "PATCH",
        body: JSON.stringify({
          decision,
          reviewNote: note,
          ...(decision === "APPROVED" ? { newSupervisorUserId: assignment.supervisorUserId, newShift: assignment.shift } : {}),
        }),
        responseType: "json",
        credentials: "include",
      });
      setData(current => {
        const remainingRequests = current.requests.filter(item => item.id !== request.id);
        setApprovalPage(page => Math.min(page, Math.max(1, Math.ceil(remainingRequests.length / approvalPageSize))));
        return { ...current, requests: remainingRequests };
      });
      setFeedback(decision === "REJECTED" ? "Permintaan koreksi berhasil ditolak." : "Permintaan koreksi berhasil disetujui.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Gagal memproses permintaan koreksi.");
    } finally {
      setProcessing("");
    }
  }

  if (!isAuthenticated || role !== "admin") {
    return <div className="rounded-xl border p-6 text-sm">Halaman ini hanya dapat diakses HSE/Admin.</div>;
  }

  return <div className="mx-auto max-w-7xl space-y-5">
    <header className="rounded-2xl bg-gradient-to-r from-slate-950 via-blue-950 to-indigo-800 p-6 text-white shadow-lg">
      <div className="flex items-start gap-3">
        <div className="rounded-xl bg-white/15 p-3"><ClipboardCheck className="h-7 w-7"/></div>
        <div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-200">Zero Harm 2.0 · Workflow</p><h1 className="mt-1 text-2xl font-bold">Approval Koreksi P5M</h1><p className="mt-1 text-sm text-blue-100">Tinjau permintaan perubahan penanggung jawab laporan P5M.</p></div>
      </div>
    </header>
    <section className="grid gap-3 sm:grid-cols-2">
      <div className="rounded-xl border bg-card p-4"><p className="text-xs font-semibold uppercase text-muted-foreground">Menunggu review</p><p className="mt-2 text-3xl font-bold">{data.requests.length}</p></div>
      <div className="rounded-xl border bg-card p-4"><p className="text-xs font-semibold uppercase text-muted-foreground">Pengawas tersedia</p><p className="mt-2 text-3xl font-bold">{data.supervisors.length}</p></div>
    </section>
    {error && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
    {feedback && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{feedback}</p>}
    <div className="flex justify-end"><Button variant="outline" onClick={() => void load()} disabled={loading}>Muat ulang</Button></div>
    {loading ? <div className="flex items-center gap-2 rounded-xl border p-8 text-sm text-muted-foreground"><LoaderCircle className="h-4 w-4 animate-spin"/>Memuat permintaan koreksi...</div> : data.requests.length === 0 ? <div className="rounded-xl border border-dashed bg-card p-10 text-center"><CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600"/><h2 className="mt-3 font-semibold">Tidak ada permintaan koreksi</h2><p className="mt-1 text-sm text-muted-foreground">Belum ada permintaan yang menunggu review HSE.</p></div> : <>
      {data.requests.length > approvalPageSize && <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <span className="text-muted-foreground">Menampilkan {(approvalPage - 1) * approvalPageSize + 1}–{Math.min(approvalPage * approvalPageSize, data.requests.length)} dari {data.requests.length} permintaan</span>
        <div className="flex items-center gap-2">
          <Button type="button" size="sm" variant="outline" disabled={approvalPage === 1} onClick={() => setApprovalPage(page => Math.max(1, page - 1))}>Sebelumnya</Button>
          <span className="tabular-nums">{approvalPage} / {approvalPageCount}</span>
          <Button type="button" size="sm" variant="outline" disabled={approvalPage === approvalPageCount} onClick={() => setApprovalPage(page => Math.min(approvalPageCount, page + 1))}>Berikutnya</Button>
        </div>
      </div>}
      <div className="grid gap-4 lg:grid-cols-2">
      {visibleRequests.map(request => {
        const assignment = assignments[request.id] ?? { supervisorUserId: request.currentSupervisorUserId, shift: request.currentShift };
        return <article key={request.id} className="overflow-hidden rounded-xl border bg-card shadow-sm">
          <div className="h-1.5 bg-gradient-to-r from-blue-600 via-indigo-500 to-violet-500"/>
          <div className="space-y-3 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2"><div><h2 className="font-semibold">{request.requesterName ?? "Pengawas"} · {request.requesterNik}</h2><p className="text-xs text-muted-foreground">{request.eventDate} · {shiftLabel(request.currentShift)}</p></div><span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">Menunggu Review</span></div>
            <div className="rounded-lg bg-muted/40 p-3"><p className="text-xs font-semibold uppercase text-muted-foreground">Alasan koreksi</p><p className="mt-1 text-sm">{request.reason}</p></div>
            <label className="block space-y-1 text-xs font-medium text-muted-foreground">Catatan review<textarea className="min-h-20 w-full rounded-md border bg-background p-3 text-sm text-foreground" value={notes[request.id] ?? ""} onChange={event => setNotes(current => ({ ...current, [request.id]: event.target.value }))} placeholder="Wajib diisi jika menolak"/></label>
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="space-y-1 text-xs font-medium text-muted-foreground">Pengawas baru (untuk persetujuan)<select className="h-10 w-full rounded-md border bg-background px-3 text-sm text-foreground" value={assignment.supervisorUserId} onChange={event => setAssignments(current => ({ ...current, [request.id]: { ...assignment, supervisorUserId: event.target.value } }))}>{data.supervisors.map(person => <option key={person.id} value={person.id}>{person.name ?? person.nik} · {person.nik}</option>)}</select></label>
              <label className="space-y-1 text-xs font-medium text-muted-foreground">Shift/tim baru<select className="h-10 w-full rounded-md border bg-background px-3 text-sm text-foreground" value={assignment.shift} onChange={event => setAssignments(current => ({ ...current, [request.id]: { ...assignment, shift: event.target.value as Shift } }))}><option value="DAY">Shift 1</option><option value="MOBILE">Tim Mobile</option><option value="NIGHT">Shift 2</option></select></label>
            </div>
            <div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={processing === request.id} onClick={() => void review(request, "REJECTED")}>Tolak</Button><Button type="button" disabled={processing === request.id} onClick={() => void review(request, "APPROVED")}>{processing === request.id ? "Memproses..." : "Setujui"}</Button></div>
          </div>
        </article>;
      })}
      </div>
    </>}
  </div>;
}
