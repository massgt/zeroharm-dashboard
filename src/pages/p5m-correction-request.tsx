import { useEffect, useState } from "react";
import { customFetch } from "@/api-client/custom-fetch";
import { useAuth } from "@/auth/auth-context";
import { Button } from "@/components/ui/button";
import { ClipboardList, RefreshCw, ChevronDown, ChevronUp } from "lucide-react";

type Shift = "DAY" | "NIGHT" | "MOBILE";
type CorrectionRequest = {
  id: string;
  p5mSubmissionId: string;
  currentShift: Shift;
  newShift?: Shift | null;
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

const statusLabel = (status?: CorrectionRequest["status"]) => {
  if (status === "PENDING") return "Menunggu review";
  if (status === "APPROVED") return "Disetujui";
  if (status === "REJECTED") return "Ditolak";
  return "Belum diajukan";
};

const statusClass = (status?: CorrectionRequest["status"]) => {
  if (status === "PENDING") return "bg-amber-100 text-amber-800";
  if (status === "APPROVED") return "bg-emerald-100 text-emerald-800";
  if (status === "REJECTED") return "bg-rose-100 text-rose-800";
  return "bg-muted text-muted-foreground";
};

export default function P5MCorrectionRequest() {
  const { role, isAuthenticated } = useAuth();
  const [requests, setRequests] = useState<CorrectionRequest[]>([]);
  const [assignments, setAssignments] = useState<CorrectionAssignment[]>([]);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [expandedKey, setExpandedKey] = useState("");
  const [submittingId, setSubmittingId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [assignmentPage, setAssignmentPage] = useState(1);
  const [historyPage, setHistoryPage] = useState(1);
  const assignmentPageSize = 5;
  const historyPageSize = 10;
  const assignmentPageCount = Math.max(1, Math.ceil(assignments.length / assignmentPageSize));
  const historyPageCount = Math.max(1, Math.ceil(requests.length / historyPageSize));
  const visibleAssignments = assignments.slice((assignmentPage - 1) * assignmentPageSize, assignmentPage * assignmentPageSize);
  const visibleRequests = requests.slice((historyPage - 1) * historyPageSize, historyPage * historyPageSize);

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
      setAssignmentPage(1);
      setHistoryPage(1);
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

  function latestRequestFor(assignment: CorrectionAssignment) {
    return requests.find(request =>
      request.p5mSubmissionId === assignment.p5mSubmissionId &&
      (request.status === "APPROVED"
        ? request.newShift === assignment.shift
        : request.currentShift === assignment.shift)
    );
  }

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
      setHistoryPage(1);
      setReasons(current => ({ ...current, [key]: "" }));
      setExpandedKey("");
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

    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="font-semibold">Daftar penugasan P5M</h2><p className="text-sm text-muted-foreground">Pilih penugasan yang perlu dikoreksi. Form hanya dibuka saat diperlukan.</p></div>
        <Button type="button" variant="outline" size="sm" onClick={() => void loadRequests()} disabled={loading}><RefreshCw className="mr-2 h-4 w-4"/>Muat ulang</Button>
      </div>

      {error && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      {feedback && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{feedback}</p>}

      {loading ? <div className="rounded-xl border p-8 text-center text-sm text-muted-foreground">Memuat penugasan P5M...</div> :
        assignments.length === 0 ? <div className="rounded-xl border border-dashed p-8 text-center"><ClipboardList className="mx-auto h-8 w-8 text-muted-foreground"/><p className="mt-2 text-sm text-muted-foreground">Belum ada penugasan P5M yang dapat dikoreksi.</p></div> :
        <div className="overflow-hidden rounded-xl border bg-card">
          {visibleAssignments.map((assignment, index) => {
            const key = assignment.p5mSubmissionId + ":" + assignment.shift;
            const latestRequest = latestRequestFor(assignment);
            const isPending = latestRequest?.status === "PENDING";
            const isExpanded = expandedKey === key;
            return <div key={key} className={index > 0 ? "border-t" : ""}>
              <div className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{new Date(assignment.eventDate + "T00:00:00").toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" })}</span>
                    <span className="text-muted-foreground">·</span>
                    <span className="text-sm">{shiftLabel(assignment.shift)}</span>
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass(latestRequest?.status)}`}>{statusLabel(latestRequest?.status)}</span>
                  </div>
                  {latestRequest && <p className="text-sm text-muted-foreground">Alasan: {latestRequest.reason}</p>}
                  {latestRequest?.reviewNote && <p className="text-sm text-rose-700">Catatan HSE/Admin: {latestRequest.reviewNote}</p>}
                  {isPending && <p className="text-xs text-muted-foreground">Pengajuan sedang diperiksa HSE/Admin.</p>}
                </div>
                {!isPending && <Button type="button" size="sm" variant="outline" onClick={() => { setError(""); setExpandedKey(isExpanded ? "" : key); }}>
                  {isExpanded ? "Tutup" : latestRequest?.status === "REJECTED" ? "Ajukan Ulang" : "Ajukan Koreksi"}
                  {isExpanded ? <ChevronUp className="ml-2 h-4 w-4"/> : <ChevronDown className="ml-2 h-4 w-4"/>}
                </Button>}
              </div>
              {isExpanded && !isPending && <div className="space-y-2 border-t bg-muted/20 px-4 py-3">
                <label className="text-sm font-medium" htmlFor={`reason-${key}`}>Alasan koreksi</label>
                <textarea id={`reason-${key}`} className="min-h-20 w-full rounded-md border bg-background p-3 text-sm text-foreground" value={reasons[key] ?? ""} onChange={event => setReasons(current => ({ ...current, [key]: event.target.value }))} placeholder="Jelaskan alasan koreksi penanggung jawab..." maxLength={1000}/>
                <div className="flex justify-end"><Button type="button" size="sm" disabled={submittingId === key} onClick={() => void submitRequest(assignment)}>{submittingId === key ? "Mengirim..." : "Kirim Pengajuan"}</Button></div>
              </div>}
            </div>;
          })}
        </div>
      }
      {assignments.length > assignmentPageSize && <div className="flex items-center justify-between gap-3 text-sm">
        <span className="text-muted-foreground">Menampilkan {(assignmentPage - 1) * assignmentPageSize + 1}–{Math.min(assignmentPage * assignmentPageSize, assignments.length)} dari {assignments.length} penugasan</span>
        <div className="flex items-center gap-2">
          <Button type="button" size="sm" variant="outline" disabled={assignmentPage === 1} onClick={() => setAssignmentPage(page => Math.max(1, page - 1))}>Sebelumnya</Button>
          <span className="tabular-nums">{assignmentPage} / {assignmentPageCount}</span>
          <Button type="button" size="sm" variant="outline" disabled={assignmentPage === assignmentPageCount} onClick={() => setAssignmentPage(page => Math.min(assignmentPageCount, page + 1))}>Berikutnya</Button>
        </div>
      </div>}
    </section>

    {requests.length > 0 && <details className="rounded-xl border bg-card">
      <summary className="cursor-pointer px-4 py-3 text-sm font-semibold">Riwayat seluruh pengajuan ({requests.length})</summary>
      <div className="overflow-x-auto border-t"><table className="w-full min-w-[620px] text-sm"><thead className="bg-muted/50"><tr><th className="p-3 text-left">Tanggal pengajuan</th><th className="p-3 text-left">Shift</th><th className="p-3 text-left">Alasan</th><th className="p-3 text-left">Status</th><th className="p-3 text-left">Catatan review</th></tr></thead><tbody>{visibleRequests.map(request => <tr key={request.id} className="border-t"><td className="p-3">{request.createdAt ? new Date(request.createdAt).toLocaleString("id-ID") : "—"}</td><td className="p-3">{request.newShift && request.newShift !== request.currentShift ? shiftLabel(request.currentShift) + " → " + shiftLabel(request.newShift) : shiftLabel(request.currentShift)}</td><td className="p-3">{request.reason}</td><td className="p-3">{statusLabel(request.status)}</td><td className="p-3">{request.reviewNote || "—"}</td></tr>)}</tbody></table></div>
      {requests.length > historyPageSize && <div className="flex flex-wrap items-center justify-between gap-3 border-t px-3 py-3 text-sm">
        <span className="text-muted-foreground">Menampilkan {(historyPage - 1) * historyPageSize + 1}–{Math.min(historyPage * historyPageSize, requests.length)} dari {requests.length} pengajuan</span>
        <div className="flex items-center gap-2">
          <Button type="button" size="sm" variant="outline" disabled={historyPage === 1} onClick={() => setHistoryPage(page => Math.max(1, page - 1))}>Sebelumnya</Button>
          <span className="tabular-nums">{historyPage} / {historyPageCount}</span>
          <Button type="button" size="sm" variant="outline" disabled={historyPage === historyPageCount} onClick={() => setHistoryPage(page => Math.min(historyPageCount, page + 1))}>Berikutnya</Button>
        </div>
      </div>}
    </details>}
  </main>;
}
