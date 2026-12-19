import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { customFetch } from "@/api-client/custom-fetch";
import { useAuth } from "@/auth/auth-context";
import { Button } from "@/components/ui/button";
import { DataLoading } from "@/components/data-loading";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";

type Option = { id: string; optionLabel: string; optionValue: string; score: number; requiresNote: boolean };
type Question = { id: string; sequenceNo: number; questionText: string; answerType: "BOOLEAN" | "SINGLE_CHOICE" | "MULTIPLE_CHOICE" | "TEXT" | "NUMBER"; isRequired: boolean; helpText?: string | null; description?: string | null; options: Option[] };
type Questionnaire = { id: string; title: string; description?: string | null; category: string; questions: Question[] };
type Answer = { answerBoolean?: boolean; answerText?: string; answerNumber?: number; selectedOptionIds?: string[]; note?: string };
type Submission = { id: string; nik: string; eventDate: string; shift: "DAY" | "NIGHT" | "MOBILE"; category: string; submittedAt: string; totalScore: number; fatigueStatus: string; answers: Answer[] };
type LateRequest = { id: string; reportType: "FTW" | "P5M"; eventDate: string; shift: "DAY" | "NIGHT" | "MOBILE"; reason: string; status: "PENDING" | "APPROVED" | "REJECTED"; reviewNote?: string | null };
const localTodayWita = () => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Makassar", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date());
  const value = (type: string) => parts.find(part => part.type === type)?.value ?? "00";
  return `${value("year")}-${value("month")}-${value("day")}`;
};
const getWitaShift = (): "DAY" | "NIGHT" => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Makassar", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date());
  const hour = Number(parts.find(part => part.type === "hour")?.value ?? 0);
  const minute = Number(parts.find(part => part.type === "minute")?.value ?? 0);
  const totalMinutes = hour * 60 + minute;
  return totalMinutes >= 7 * 60 && totalMinutes < 19 * 60 ? "DAY" : "NIGHT";
};
const statusLabel = (status: string) => status === "AMAN_BEKERJA" ? "Aman Bekerja" : status === "PENGAWASAN_PRIBADI" ? "Di Bawah Pengawasan Pribadi" : status === "PENGAWASAN_PENGAWAS" ? "Di Bawah Pengawasan Pengawas" : "Tidak Dapat Bekerja";
const formatDate = (value: string) => { const [y,m,d] = value.slice(0,10).split("-").map(Number); return new Date(y,m-1,d).toLocaleDateString("id-ID",{day:"2-digit",month:"long",year:"numeric"}); };
const statusTone = (status: string) => status === "AMAN_BEKERJA" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : status === "PENGAWASAN_PRIBADI" ? "border-amber-200 bg-amber-50 text-amber-800" : status === "PENGAWASAN_PENGAWAS" ? "border-orange-200 bg-orange-50 text-orange-800" : "border-rose-200 bg-rose-50 text-rose-800";
const statusMascot = (status: string) => status === "AMAN_BEKERJA" ? "/images/ftw/aman-bekerja.webp" : status === "PENGAWASAN_PRIBADI" ? "/images/ftw/pengawasan-pribadi.webp" : status === "PENGAWASAN_PENGAWAS" ? "/images/ftw/pengawasan-pengawas.webp" : "/images/ftw/tidak-dapat-bekerja.webp";
const statusCardTone = (status: string) => status === "AMAN_BEKERJA" ? { card: "border-emerald-200 bg-emerald-50", icon: "bg-emerald-100 text-emerald-700", heading: "text-emerald-900", body: "text-emerald-800", detail: "border-emerald-200" } : status === "PENGAWASAN_PRIBADI" ? { card: "border-amber-200 bg-amber-50", icon: "bg-amber-100 text-amber-700", heading: "text-amber-900", body: "text-amber-800", detail: "border-amber-200" } : status === "PENGAWASAN_PENGAWAS" ? { card: "border-orange-200 bg-orange-50", icon: "bg-orange-100 text-orange-700", heading: "text-orange-900", body: "text-orange-800", detail: "border-orange-200" } : { card: "border-rose-200 bg-rose-50", icon: "bg-rose-100 text-rose-700", heading: "text-rose-900", body: "text-rose-800", detail: "border-rose-200" };

export default function FTW() {
  const { role, nik, isAuthenticated } = useAuth();
  const { toast } = useToast();
  const [form, setForm] = useState<Questionnaire | null>(null);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [eventDate, setEventDate] = useState(localTodayWita);
  const [shift, setShift] = useState<"DAY" | "NIGHT" | "MOBILE">(getWitaShift);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [history, setHistory] = useState<Submission[]>([]);
  const [lateRequests, setLateRequests] = useState<LateRequest[]>([]);
  const [lateReason, setLateReason] = useState("");
  const [requestingLate, setRequestingLate] = useState(false);
  const [submittedSummary, setSubmittedSummary] = useState<Submission | null>(null);
  const canUseFtw = ["admin", "pjo", "supervisor", "worker"].includes(role);
  const canMonitor = ["admin", "pjo", "supervisor"].includes(role);
  const [, setClockTick] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => setClockTick(tick => tick + 1), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!isAuthenticated || !canUseFtw) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    Promise.all([
      customFetch<Questionnaire>("/api/ftw/questionnaire", { responseType: "json", credentials: "include" }),
      customFetch<Submission[]>("/api/ftw/history", { responseType: "json", credentials: "include" }),
      customFetch<LateRequest[]>("/api/ftw/late-requests/mine", { responseType: "json", credentials: "include" }),
    ])
      .then(([data, submissions, requests]) => {
        if (active) { setForm(data); setHistory(submissions); setLateRequests(requests); }
      })
      .catch(err => { if (active) setError(err instanceof Error ? err.message : "Gagal memuat data FTW."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [isAuthenticated, role, canUseFtw]);

  const todayWita = localTodayWita();
  const isFutureEventDate = eventDate > todayWita;
  const alreadySubmitted = history.find(item => item.nik === nik && item.eventDate === eventDate && item.shift === shift);
  const selectedLateRequest = lateRequests.find(item => item.reportType === "FTW" && item.eventDate === eventDate && item.shift === shift);
  const isLateSubmission = (() => {
    if (eventDate < todayWita) return true;
    if (eventDate > todayWita) return false;
    const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Makassar", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date());
    const hour = Number(parts.find(part => part.type === "hour")?.value ?? 0);
    const minute = Number(parts.find(part => part.type === "minute")?.value ?? 0);
    const deadline = shift === "NIGHT" ? 21 * 60 : 9 * 60;
    return hour * 60 + minute > deadline;
  })();
  const requiredCount = form?.questions.filter(q => q.isRequired).length ?? 0;
  const answeredCount = useMemo(() => form?.questions.filter(q => q.isRequired).filter(q => {
    const a = answers[q.id];
    if (!a) return false;
    if (q.answerType === "BOOLEAN") return typeof a.answerBoolean === "boolean";
    if (q.answerType === "TEXT") return Boolean(a.answerText?.trim());
    if (q.answerType === "NUMBER") return typeof a.answerNumber === "number";
    return Boolean(a.selectedOptionIds?.length);
  }).length ?? 0, [form, answers]);

  async function requestLatePermission() {
    if (!lateReason.trim()) { setError("Alasan keterlambatan wajib diisi."); return; }
    setRequestingLate(true); setError("");
    try {
      const created = await customFetch<LateRequest>("/api/ftw/late-requests", { method: "POST", body: JSON.stringify({ reportType: "FTW", eventDate, shift, reason: lateReason.trim() }), responseType: "json", credentials: "include" });
      setLateRequests(current => [created, ...current.filter(item => item.id !== created.id)]);
      toast({ title: "Pengajuan izin dikirim", description: "Menunggu persetujuan HSE/Admin." });
    } catch (err) { setError(err instanceof Error ? err.message : "Gagal mengajukan izin keterlambatan."); }
    finally { setRequestingLate(false); }
  }

  function setAnswer(question: Question, answer: Answer) {
    setAnswers(current => ({ ...current, [question.id]: answer }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form) return;
    if (isFutureEventDate) {
      const message = "Pengisian FTW tidak dapat dilakukan untuk tanggal mendatang.";
      setError(message);
      toast({ title: "Shift belum dimulai", description: message, variant: "destructive" });
      return;
    }
    if (isLateSubmission && selectedLateRequest?.status !== "APPROVED") {
      const message = selectedLateRequest?.status === "PENDING" ? "Pengajuan izin keterlambatan masih menunggu persetujuan HSE/Admin." : selectedLateRequest?.status === "REJECTED" ? "Pengajuan izin keterlambatan ditolak. Hubungi HSE/Admin untuk tindak lanjut." : "Batas H+2 WITA telah lewat. Ajukan izin keterlambatan kepada HSE/Admin terlebih dahulu.";
      setError(message); toast({ title: "Izin keterlambatan diperlukan", description: message, variant: "destructive" }); return;
    }
    setError(""); setSubmitting(true);
    try {
      const payload = form.questions.filter(q => {
        const answer = answers[q.id];
        if (q.isRequired) return true;
        if (!answer) return false;
        if (q.answerType === "BOOLEAN") return typeof answer.answerBoolean === "boolean";
        if (q.answerType === "TEXT") return Boolean(answer.answerText?.trim());
        if (q.answerType === "NUMBER") return typeof answer.answerNumber === "number" && Number.isFinite(answer.answerNumber);
        return Boolean(answer.selectedOptionIds?.length);
      }).map(q => ({ questionId: q.id, ...(answers[q.id] ?? {}) }));
      await customFetch("/api/ftw/submissions", {
        method: "POST", body: JSON.stringify({ eventDate, shift, answers: payload, ...(isLateSubmission && selectedLateRequest?.status === "APPROVED" ? { lateRequestId: selectedLateRequest.id } : {}) }),
        responseType: "json", credentials: "include",
      });
      toast({ title: "FTW berhasil dikirim", description: "Jawaban berhasil disimpan." });
      setAnswers({});
      const updatedHistory = await customFetch<Submission[]>("/api/ftw/history", { responseType: "json", credentials: "include" });
      setHistory(updatedHistory);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengirim FTW.");
    } finally { setSubmitting(false); }
  }

  if (!isAuthenticated) return <div className="rounded-lg border p-6">Silakan login menggunakan NIK untuk mengisi FTW.</div>;
  if (!canUseFtw) return <div className="rounded-lg border p-6">Akun Anda tidak memiliki akses untuk FTW.</div>;

  const formContent = loading ? (
    <DataLoading variant="form" title="Memuat formulir FTW" description="Sedang mengambil pertanyaan dan konfigurasi pemeriksaan." />
  ) : !form ? (
    <div className="rounded-lg border p-4 text-sm">{error || "Formulir FTW aktif belum tersedia."}</div>
  ) : (
    <div className="space-y-4">
      <div className="space-y-3 rounded-xl border border-sky-100 bg-gradient-to-br from-white to-sky-50 p-4 shadow-sm sm:p-5">
        <h2 className="font-semibold">{form.title}</h2>
        {form.description && <p className="text-sm text-muted-foreground">{form.description}</p>}
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className="mb-1 block text-sm font-medium">Tanggal Pemeriksaan</label><Input type="date" value={eventDate} onChange={e => setEventDate(e.target.value)} required /></div>
          <div><label className="mb-1 block text-sm font-medium">Shift</label><select className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={shift} onChange={e => { const next = e.target.value as "DAY" | "NIGHT" | "MOBILE"; setShift(next); }}><option value="DAY">Shift 1 · 07:00–09:00 batas H+2</option><option value="MOBILE">Tim Mobile · 07:00–09:00 batas H+2</option><option value="NIGHT">Shift 2 · 19:00–21:00 batas H+2</option></select><p className="mt-1 text-xs text-muted-foreground">{isFutureEventDate ? "Tanggal mendatang belum dapat diisi." : "Pilih shift sesuai kelompok kerja saat pemeriksaan dilakukan. Batas pengisian: Shift 1 dan Tim Mobile pukul 09:00 WITA; Shift 2 pukul 21:00 WITA."}</p></div>
        </div>
        <div className="flex items-center justify-between gap-3"><p className="text-xs text-slate-600">Kategori: General · Terjawab: {alreadySubmitted ? requiredCount : answeredCount}/{requiredCount} pertanyaan wajib</p><span className={`rounded-full px-3 py-1 text-xs font-semibold ${alreadySubmitted ? "bg-emerald-100 text-emerald-800" : "bg-sky-100 text-sky-800"}`}>{alreadySubmitted ? "Sudah diisi" : "Wajib diisi"}</span></div>
      </div>
      {alreadySubmitted ? (
        <section className={`rounded-xl border p-4 shadow-sm sm:p-6 ${statusCardTone(alreadySubmitted.fatigueStatus).card}`}>
          <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-start sm:gap-4"><img src={statusMascot(alreadySubmitted.fatigueStatus)} alt={`Maskot ${statusLabel(alreadySubmitted.fatigueStatus)}`} className="h-28 w-24 shrink-0 object-contain sm:h-44 sm:w-36" /><div className="w-full min-w-0">
            <h2 className={`text-lg font-bold ${statusCardTone(alreadySubmitted.fatigueStatus).heading}`}>FTW sudah diisi untuk shift ini</h2>
            <p className={`mt-1 text-sm ${statusCardTone(alreadySubmitted.fatigueStatus).body}`}>Kamu sudah mengirim pemeriksaan pada {formatDate(alreadySubmitted.eventDate)} untuk {alreadySubmitted.shift === "DAY" ? "Shift 1" : alreadySubmitted.shift === "MOBILE" ? "Tim Mobile" : "Shift 2"}. Pengisian FTW hanya dapat dilakukan satu kali dalam satu shift.</p>
            <div className={`mt-4 rounded-lg border bg-white p-4 ${statusCardTone(alreadySubmitted.fatigueStatus).detail}`}><p className="text-xs text-slate-500">Status pemeriksaan</p><p className={`mt-1 font-semibold ${statusCardTone(alreadySubmitted.fatigueStatus).heading}`}>{statusLabel(alreadySubmitted.fatigueStatus)}</p><p className="mt-1 text-sm text-slate-600">Total skor: {alreadySubmitted.totalScore}</p></div>
          </div></div>
        </section>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {[...form.questions].sort((a,b) => a.sequenceNo-b.sequenceNo).map((q,index) => (
            <section key={q.id} className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
              <div><p className="font-medium">{index+1}. {q.questionText} {q.isRequired && <span className="text-destructive">*</span>}</p>{q.description && <p className="mt-1 text-sm text-muted-foreground">{q.description}</p>}{q.helpText && <p className="mt-1 text-xs text-muted-foreground">{q.helpText}</p>}</div>
              {q.answerType === "BOOLEAN" && <div className="flex flex-wrap gap-3"><label className={`flex min-h-12 flex-1 cursor-pointer items-center gap-2 rounded-lg border px-3 py-3 text-sm sm:px-4 ${answers[q.id]?.answerBoolean === true ? "border-emerald-400 bg-emerald-50 text-emerald-800" : "border-slate-200"}`}><input type="radio" name={q.id} checked={answers[q.id]?.answerBoolean === true} onChange={() => setAnswer(q,{answerBoolean:true})}/> Ya</label><label className={`flex min-h-12 flex-1 cursor-pointer items-center gap-2 rounded-lg border px-3 py-3 text-sm sm:px-4 ${answers[q.id]?.answerBoolean === false ? "border-rose-400 bg-rose-50 text-rose-800" : "border-slate-200"}`}><input type="radio" name={q.id} checked={answers[q.id]?.answerBoolean === false} onChange={() => setAnswer(q,{answerBoolean:false})}/> Tidak</label></div>}
              {q.answerType === "BOOLEAN" && answers[q.id]?.answerBoolean === false && <div className="space-y-1 rounded-lg border border-rose-200 bg-rose-50 p-3"><label className="text-xs font-semibold text-rose-800">Jelaskan alasan jawaban Tidak (wajib)</label><textarea className="min-h-20 w-full rounded-md border border-rose-200 bg-white p-3 text-sm" value={answers[q.id]?.note ?? ""} onChange={e=>setAnswer(q,{...answers[q.id],note:e.target.value})} placeholder="Tuliskan alasan atau kondisi yang dialami..." required /></div>}
              {q.answerType === "TEXT" && <Input value={answers[q.id]?.answerText ?? ""} onChange={e => setAnswer(q,{answerText:e.target.value})} required={q.isRequired}/>} 
              {q.answerType === "NUMBER" && <Input type="number" value={answers[q.id]?.answerNumber ?? ""} onChange={e => setAnswer(q,{answerNumber:e.target.value === "" ? undefined : Number(e.target.value)})} required={q.isRequired}/>} 
              {(q.answerType === "SINGLE_CHOICE" || q.answerType === "MULTIPLE_CHOICE") && <div className="grid gap-2 sm:grid-cols-2">{q.options.map(option => { const checked=answers[q.id]?.selectedOptionIds?.includes(option.id) ?? false; const negative=option.requiresNote || option.score>0; return <label key={option.id} className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm transition ${checked ? negative ? "border-rose-400 bg-rose-50 text-rose-900" : "border-emerald-400 bg-emerald-50 text-emerald-900" : "border-slate-200 hover:border-sky-300 hover:bg-sky-50"}`}><input type={q.answerType === "SINGLE_CHOICE" ? "radio" : "checkbox"} name={q.id} checked={checked} onChange={e => { const selected = answers[q.id]?.selectedOptionIds ?? []; setAnswer(q,{...answers[q.id],selectedOptionIds:q.answerType === "SINGLE_CHOICE" ? [option.id] : e.target.checked ? [...selected,option.id] : selected.filter(id=>id!==option.id)}); }}/><span className="flex-1">{option.optionLabel}</span>{negative&&<span className="text-[10px] font-semibold uppercase text-rose-600">Perlu penjelasan</span>}</label>; })}</div>}
              {q.options.some(option => answers[q.id]?.selectedOptionIds?.includes(option.id) && (option.requiresNote || option.score > 0)) && <div className="space-y-1 rounded-lg border border-rose-200 bg-rose-50 p-3"><label className="text-xs font-semibold text-rose-800">Jelaskan alasan jawaban yang dipilih (wajib)</label><textarea className="min-h-20 w-full rounded-md border border-rose-200 bg-white p-3 text-sm" value={answers[q.id]?.note ?? ""} onChange={e=>setAnswer(q,{...answers[q.id],note:e.target.value})} placeholder="Tuliskan alasan atau kondisi yang dialami..." required /></div>}
            </section>
          ))}
          {isLateSubmission && <section className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4"><div><h3 className="font-semibold text-amber-950">Batas pengisian H+2 telah lewat</h3><p className="mt-1 text-sm text-amber-900">Pengisian FTW memerlukan izin HSE/Admin. Pengajuan harus sesuai tanggal dan shift yang dipilih.</p></div>{selectedLateRequest ? <div className="rounded-lg border border-amber-200 bg-white p-3 text-sm"><p>Status pengajuan: <b>{selectedLateRequest.status === "PENDING" ? "Menunggu persetujuan" : selectedLateRequest.status === "APPROVED" ? "Disetujui" : "Ditolak"}</b></p><p className="mt-1">Alasan: {selectedLateRequest.reason}</p>{selectedLateRequest.reviewNote && <p className="mt-1">Catatan HSE/Admin: {selectedLateRequest.reviewNote}</p>}</div> : <><label className="block space-y-1 text-sm font-medium text-amber-950">Alasan keterlambatan<textarea className="min-h-20 w-full rounded-md border border-amber-200 bg-white p-3 text-sm text-slate-900" value={lateReason} onChange={e=>setLateReason(e.target.value)} placeholder="Jelaskan alasan keterlambatan..." maxLength={1000}/></label><Button type="button" variant="outline" className="w-full border-amber-300 bg-white" onClick={requestLatePermission} disabled={requestingLate}>{requestingLate ? "Mengirim pengajuan..." : "Ajukan Izin Keterlambatan"}</Button></>}</section>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <Button type="submit" disabled={submitting || answeredCount !== requiredCount} className="w-full">{submitting ? "Mengirim..." : "Kirim FTW"}</Button>
        </form>
      )}
    </div>
  );

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 sm:space-y-5">
      <header className="relative isolate h-[132px] min-h-[132px] overflow-hidden rounded-xl bg-gradient-to-br from-sky-500 via-blue-600 to-indigo-800 px-4 py-3 text-white shadow-lg sm:h-[150px] sm:min-h-[150px] sm:rounded-2xl sm:px-5 sm:py-4 md:h-[160px] md:min-h-[160px] md:px-6 lg:h-[205px] lg:min-h-[205px] lg:px-8 lg:py-6">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
          <div className="absolute -right-12 -top-28 h-64 w-64 rounded-full bg-cyan-300/50 blur-3xl"/>
          <div className="absolute bottom-[-7rem] left-[38%] h-56 w-80 rounded-full bg-blue-300/35 blur-3xl"/>
          <div className="absolute -right-8 top-[-35%] h-[175%] w-[42%] rotate-[-24deg] rounded-[48%] border border-white/15 bg-gradient-to-br from-white/12 via-white/5 to-transparent"/>
          <div className="absolute right-[12%] top-[-45%] h-[190%] w-[20%] rotate-[-24deg] bg-gradient-to-b from-white/15 via-white/5 to-transparent"/>
          <div className="absolute -left-[8%] top-[-75%] h-[250%] w-[17%] -rotate-[28deg] bg-gradient-to-r from-transparent via-white/[0.09] to-transparent"/>
          <div className="absolute left-[34%] top-[-80%] h-[260%] w-[10%] -rotate-[28deg] bg-gradient-to-r from-transparent via-white/[0.12] to-transparent"/>
          <div className="absolute right-[31%] top-[-70%] h-[240%] w-[8%] -rotate-[28deg] bg-gradient-to-r from-transparent via-white/[0.10] to-transparent"/>
        </div>
        <div className="relative z-10 max-w-[76%] sm:max-w-[72%] lg:max-w-[66%]">
          <p className="text-[8px] font-bold uppercase tracking-[.18em] text-sky-100 sm:text-[9px] md:text-[10px] lg:text-xs lg:tracking-[.2em]">Zero Harm 2.0 · Safety First</p>
          <h1 className="mt-1 text-[21px] font-extrabold leading-none tracking-tight sm:mt-1.5 sm:text-[24px] md:text-[26px] lg:mt-2 lg:text-4xl">Fit to Work</h1>
          <p className="mt-1 max-w-[calc(100%-3.25rem)] text-[10px] leading-[1.4] text-blue-50 sm:max-w-[calc(100%-4rem)] sm:text-[11px] md:text-xs lg:mt-2 lg:max-w-[560px] lg:text-base lg:leading-relaxed">Pastikan kondisi tubuh dan kesiapan diri sebelum memulai aktivitas kerja. Jawab setiap pertanyaan dengan jujur.</p>
          <div className="mt-2 flex max-w-[calc(100%-2.5rem)] flex-nowrap items-center gap-1 whitespace-nowrap text-[7px] sm:mt-2.5 sm:max-w-[calc(100%-5rem)] sm:gap-2 sm:text-[9px] md:text-[10px] lg:mt-4 lg:max-w-none lg:gap-2 lg:text-xs">
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/15 bg-white/15 px-1.5 py-1 backdrop-blur-sm sm:px-2.5 sm:py-1.5 lg:gap-2 lg:px-3 lg:py-2">✓ Pemeriksaan sebelum bekerja</span>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/15 bg-white/15 px-1.5 py-1 backdrop-blur-sm sm:px-2.5 sm:py-1.5 lg:gap-2 lg:px-3 lg:py-2">◎ General · Semua Personel</span>
          </div>
        </div>
        <img src="/images/ftw/ftw-mascot-minergo-red.png" alt="Maskot Minergo Fit to Work dengan seragam merah dan clipboard" className="pointer-events-none absolute bottom-0 right-2 h-[91%] w-[25%] max-w-[108px] select-none object-contain object-bottom drop-shadow-xl sm:right-3 sm:h-[94%] sm:w-[25%] sm:max-w-[135px] md:max-w-[150px] lg:right-4 lg:h-[94%] lg:w-[25%] lg:max-w-[205px]" />
      </header>
      {formContent}
      {submittedSummary && <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"><section role="dialog" aria-modal="true" aria-labelledby="ftw-success-title" className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white shadow-2xl"><div className="bg-gradient-to-r from-emerald-600 to-teal-600 px-6 py-7 text-center text-white"><div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-white/20 text-3xl">✓</div><h2 id="ftw-success-title" className="mt-3 text-xl font-bold">FTW Berhasil Dikirim</h2><p className="mt-1 text-sm text-emerald-50">Data pemeriksaan kamu sudah tersimpan.</p></div><div className="space-y-3 p-4 sm:p-6"><div className="flex justify-between text-sm"><span className="text-slate-500">Tanggal</span><b>{formatDate(submittedSummary.eventDate)}</b></div><div className="flex justify-between text-sm"><span className="text-slate-500">Shift</span><b>{submittedSummary.shift === "DAY" ? "Day Shift" : "Night Shift"}</b></div><div className="rounded-xl border p-4"><p className="text-xs text-slate-500">Hasil pemeriksaan</p><p className={`mt-2 inline-flex rounded-full border px-3 py-1.5 text-sm font-bold ${statusTone(submittedSummary.fatigueStatus)}`}>{statusLabel(submittedSummary.fatigueStatus)}</p><p className="mt-3 text-sm text-slate-600">Total skor <b className="text-slate-900">{submittedSummary.totalScore}</b></p></div><p className="text-xs text-slate-500">Pengisian FTW hanya dapat dilakukan satu kali dalam satu shift.</p><Button className="w-full" onClick={()=>setSubmittedSummary(null)}>Tutup</Button></div></section></div>}
    </div>
  );
}
