import { useEffect, useState } from "react";
import { customFetch } from "@/api-client/custom-fetch";
import { useAuth } from "@/auth/auth-context";
import { Button } from "@/components/ui/button";
import { ClipboardList, RefreshCw } from "lucide-react";

type Shift = "DAY" | "NIGHT" | "MOBILE";
type CorrectionRequest = {
  id: string;
  p5mSubmissionId: string;
  currentShift: Shift;
  reason: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  reviewNote?: string | null;
  createdAt?: string;
};
type CorrectionAssignment = {
  p5mSubmissionId: string;
  eventDate: string;
  shift: Shift;
  supervisorUserId: string;
};

const shiftLabel = (shift: Shift) =>
  shift === "DAY" ? "Shift 1" : shift === "MOBILE" ? "Tim Mobile" : "Shift 2";

export default function P5MCorrectionRequest() {
  const { role, isAuthenticated } = useAuth();
  const [requests, setRequests] = useState<CorrectionRequest[]>([]);
  const [assignments, setAssignments] = useState<CorrectionAssignment[]>([]);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [submittingId, setSubmittingId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  async function loadRequests() {
    setLoading(true);
    setError("");
    try {
      const [requestRows, assignmentRows] = await Promise.all([
        customFetch<CorrectionRequest[]>("/api/p5m/responsibility-corrections/mine", {
          responseType: "json",
          credentials: "include",
        }),
        customFetch<CorrectionAssignment[]>("/api/p5m/responsibility-corrections/assignments/mine", {
          responseType: "json",
          credentials: "include",
        }),
      ]);
      setRequests(requestRows);
      setAssignments(assignmentRows);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Gagal memuat data pengajuan koreksi P5M.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (isAuthenticated && role === "supervisor") void loadRequests();
    else setLoading(false);
  }, [isAuthenticated, role]);

  async function submitRequest(assignment: CorrectionAssignment) {
    const key = assignment.p5mSubmissionId + ":" + assignment.shift;
    const reason = (reasons[key] ?? "").trim();
    if (!reason) {
      setError("Alasan koreksi penanggung jawab wajib diisi.");
      return;
    }

    setSubmittingId(key);
    setError("");
    setFeedback("");
    try {
      const created = await customFetch<CorrectionRequest>("/api/p5m/responsibility-corrections", {
        method: "POST",
        body: JSON.stringify({
          p5mSubmissionId: assignment.p5mSubmissionId,
          currentShift: assignment.shift,
          reason,
        }),
        responseType: "json",
        credentials: "include",
      });
      setRequests(current => [created, ...current]);
      setReasons(current => ({ ...current, [key]: "" }));
      setFeedback("Pengajuan koreksi berhasil dikirim dan menunggu review HSE/Admin.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Gagal mengajukan koreksi penanggung jawab.");
    } finally {
      setSubmittingId("");
    }
  }

  if (!isAuthenticated || role !== "supervisor") {
    return <div className="rounded-xl border p-6 text-sm">Halaman ini khusus untuk akun Pengawas.</div>;
  }

  const pendingRequest = (assignment: CorrectionAssignment) =>
    requests.find(request =>
      request.p5mSubmissionId === assignment.p5mSubmissionId &&
      request.currentShift === assignment.shift &&
      request.status === "PENDING"
    );

  return <main className="mx-auto w-full max-w-5xl space-y-5 px-3 pb-6 sm:px-5">
    <header className="rounded-2xl bg-gradient-to-r from-slate-950 via-blue-950 to-indigo-800 p-5 text-white shadow-lg sm:p-7">
      <div className="flex items-start gap-3">
        <div className="rounded-xl bg-white/15 p-3"><ClipboardList className="h-7 w-7"/></div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-200">Zero Harm 2.0 · P5M</p>
          <h1 className="mt-1 text-2xl font-bold">Pengajuan Koreksi P5M</h1>
          <p className="mt-1 text-sm text-blue-100">Ajukan perubahan penanggung jawab P5M dengan menyertakan alasan. Perubahan hanya dilakukan setelah review HSE/Admin.</p>
        </div>
      </div>
    </header>

    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="font-semibold">Penugasan P5M saya</h2><p className="text-sm text-muted-foreground">Pilih penugasan yang perlu dikoreksi.</p></div>
      <Button type="button" variant="outline" size="sm" onClick={() => void loadRequests()} disabled={loading}><RefreshCw className="mr-2 h-4 w-4"/>Muat ulang</Button>
    </div>

    {error && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
    {feedback && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{feedback}</p>}

    {loading ? <div className="rounded-xl border p-8 text-center text-sm text-muted-foreground">Memuat penugasan P5M...</div> :
      assignments.length === 0 ? <div className="rounded-xl border border-dashed p-10 text-center"><ClipboardList className="mx-auto h-9 w-9 text-muted-foreground"/><h2 className="mt-3 font-semibold">Belum ada penugasan yang dapat dikoreksi</h2><p className="mt-1 text-sm text-muted-foreground">Penugasan P5M yang menjadi tanggung jawab Anda akan tampil di sini.</p></div> :
      <div className="space-y-3">{assignments.map(assignment => {
        const key = assignment.p5mSubmissionId + ":" + assignment.shift;
        const request = pendingRequest(assignment);
        const latestRequest = requests.find(row => row.p5mSubmissionId === assignment.p5mSubmissionId && row.currentShift === assignment.shift);
        return <article key={key} className="space-y-3 rounded-xl border bg-card p-4 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div><h3 className="font-semibold">{new Date(assignment.eventDate + "T00:00:00").toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" })} · {shiftLabel(assignment.shift)}</h3><p className="text-xs text-muted-foreground">Penanggung jawab saat ini adalah akun Anda.</p></div>
            {request && <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">Menunggu HSE/Admin</span>}
            {!request && latestRequest?.status === "REJECTED" && <span className="rounded-full bg-rose-100 px-3 py-1 text-xs font-semibold text-rose-800">Ditolak</span>}
            {!request && latestRequest?.status === "APPROVED" && <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">Disetujui</span>}
          </div>
          {request ? <div className="rounded-lg bg-muted/40 p-3 text-sm"><p>Alasan: {request.reason}</p><p className="mt-1 text-muted-foreground">Permintaan sedang menunggu review HSE/Admin.</p></div> :
            <><textarea className="min-h-20 w-full rounded-md border bg-background p-3 text-sm text-foreground" value={reasons[key] ?? ""} onChange={event => setReasons(current => ({ ...current, [key]: event.target.value }))} placeholder="Jelaskan alasan koreksi penanggung jawab..." maxLength={1000}/><div className="flex justify-end"><Button type="button" variant="outline" disabled={submittingId === key} onClick={() => void submitRequest(assignment)}>{submittingId === key ? "Mengirim..." : latestRequest?.status === "REJECTED" ? "Ajukan Ulang Koreksi" : "Ajukan Koreksi"}</Button></div></>}
          {latestRequest?.reviewNote && <div className="rounded-lg border bg-muted/20 p-3 text-sm"><p className="text-xs font-semibold uppercase text-muted-foreground">Catatan HSE/Admin</p><p className="mt-1">{latestRequest.reviewNote}</p></div>}
        </article>;
      })}</div>
    }
    {requests.length > 0 && <section className="space-y-3"><h2 className="font-semibold">Riwayat pengajuan koreksi</h2><div className="overflow-x-auto rounded-xl border"><table className="w-full min-w-[620px] text-sm"><thead className="bg-muted/50"><tr><th className="p-3 text-left">Tanggal pengajuan</th><th className="p-3 text-left">Shift</th><th className="p-3 text-left">Alasan</th><th className="p-3 text-left">Status</th><th className="p-3 text-left">Catatan review</th></tr></thead><tbody>{requests.map(request => <tr key={request.id} className="border-t"><td className="p-3">{request.createdAt ? new Date(request.createdAt).toLocaleString("id-ID") : "—"}</td><td className="p-3">{shiftLabel(request.currentShift)}</td><td className="p-3">{request.reason}</td><td className="p-3">{request.status === "PENDING" ? "Menunggu HSE/Admin" : request.status === "APPROVED" ? "Disetujui" : "Ditolak"}</td><td className="p-3">{request.reviewNote || "—"}</td></tr>)}</tbody></table></div></section>}
  </main>;
}
