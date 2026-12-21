import { useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
import { customFetch } from "@/api-client/custom-fetch";
import { useAuth } from "@/auth/auth-context";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Clipboard, Download, FileSpreadsheet, Plus, Send, Upload, X } from "lucide-react";

type Option = { key: string; text: string };
type Question = { questionText: string; options: Option[]; correctOptionKey: string; weight: number | "" };
type Agenda = {
  id: string; title: string; description: string | null; speakerName: string; speakerNik: string | null; speakerPosition: string | null;
  eventDate: string; shift: "DAY" | "NIGHT" | "MOBILE"; status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  qrToken: string; createdByRole: string; publishedAt: string | null;
};
type Speaker = { nik: string; name: string; jabatan: string; department: string };
type AgendaParticipant = { id: string; nik: string; participantName: string; jabatan: string; scorePercentage: string | number; durationSeconds: number; submittedAt: string };
type AgendaReport = { participants: AgendaParticipant[] };
type HistoryAnswer = { id: string; questionTextSnapshot: string; optionsSnapshot: Option[]; selectedOptionKey: string; correctOptionKeySnapshot: string; isCorrect: boolean };
type HistoryEntry = Result & { id: string; agendaId: string; nik: string; participantName: string; agenda: Agenda | null; answers: HistoryAnswer[] };
type TestAgenda = { id: string; title: string; speakerName: string; eventDate: string; shift: "DAY" | "NIGHT" | "MOBILE" };
type PublicQuestion = { id: string; sequenceNo: number; questionText: string; options: Option[]; weight: string };
type Result = { submittedAt: string; totalWeight: number; earnedWeight: number; scorePercentage: number; durationSeconds: number };
const emptyQuestion = (): Question => ({
  questionText: "", options: [{ key: "A", text: "" }, { key: "B", text: "" }, { key: "C", text: "" }, { key: "D", text: "" }],
  correctOptionKey: "A", weight: "",
});
const shiftLabel = (shift: Agenda["shift"]) => shift === "DAY" ? "Shift 1" : shift === "MOBILE" ? "Tim Mobile" : "Shift 2";
const formatDuration = (seconds: number) => { const hours = Math.floor(seconds / 3600); const minutes = Math.floor((seconds % 3600) / 60); const remaining = seconds % 60; return [hours, minutes, remaining].map(value => String(value).padStart(2, "0")).join(":"); };
const formatDate = (value: string) => {
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" });
};
const safeErrorMessage = (error: unknown, fallback: string) => {
  const message = error instanceof Error ? error.message.trim() : "";
  if (!message || /<\/?(?:!doctype|html|head|body|pre)\b/i.test(message)) return fallback;
  return message.length > 180 ? fallback : message;
};

export default function SafetyTalkPostTest() {
  const { role, isAuthenticated, loading: authLoading } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const canManage = ["admin", "pjo", "supervisor"].includes(role);
  const isParticipantLink = Boolean(new URLSearchParams(window.location.search).get("agenda"));
  const [agendas, setAgendas] = useState<Agenda[]>([]);
  const [agendaReport, setAgendaReport] = useState<AgendaReport | null>(null);
  const [agendaReportLoading, setAgendaReportLoading] = useState(false);
  const [myHistory, setMyHistory] = useState<HistoryEntry[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [expandedHistoryId, setExpandedHistoryId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [publishConfirmOpen, setPublishConfirmOpen] = useState(false);
  const [selectedAgendaId, setSelectedAgendaId] = useState("");
  const [questions, setQuestions] = useState<Question[]>([emptyQuestion(), emptyQuestion(), emptyQuestion(), emptyQuestion(), emptyQuestion()]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [speakers, setSpeakers] = useState<Speaker[]>([]);
  const [speakerNik, setSpeakerNik] = useState("");
  const [manualSpeakerNik, setManualSpeakerNik] = useState("");
  const [speakerLookupLoading, setSpeakerLookupLoading] = useState(false);
  const [showOtherSpeaker, setShowOtherSpeaker] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editSpeakerNik, setEditSpeakerNik] = useState("");
  const [editEventDate, setEditEventDate] = useState("");
  const [editShift, setEditShift] = useState<Agenda["shift"]>("DAY");
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [eventDate, setEventDate] = useState(new Date().toLocaleDateString("en-CA"));
  const [shift, setShift] = useState<Agenda["shift"]>("DAY");
  const [participantQuestions, setParticipantQuestions] = useState<PublicQuestion[]>([]);
  const [participantAnswers, setParticipantAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<Result | null>(null);
  const [testAgendaId, setTestAgendaId] = useState("");
  const [testAgenda, setTestAgenda] = useState<TestAgenda | null>(null);
  const [testStarted, setTestStarted] = useState(false);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [testLoading, setTestLoading] = useState(false);

  const selectedAgenda = agendas.find(item => item.id === selectedAgendaId) ?? null;

  useEffect(() => {
    if (!selectedAgenda || selectedAgenda.status !== "PUBLISHED" || !canManage || isParticipantLink) {
      setAgendaReport(null);
      return;
    }
    let active = true;
    setAgendaReportLoading(true);
    customFetch<AgendaReport>("/api/safety-talk-post-test/agendas/" + selectedAgenda.id + "/report", { responseType: "json", credentials: "include" })
      .then(response => { if (active) setAgendaReport(response); })
      .catch(error => { if (active) toast({ title: "Hasil peserta belum dapat dimuat", description: safeErrorMessage(error, "Silakan coba kembali."), variant: "destructive" }); })
      .finally(() => { if (active) setAgendaReportLoading(false); });
    return () => { active = false; };
  }, [selectedAgendaId, selectedAgenda?.status, canManage, isParticipantLink]);


  useEffect(() => {
    if (startedAt === null || result) return;
    const updateElapsed = () => setElapsedSeconds(Math.max(0, Math.floor((Date.now() - startedAt) / 1000)));
    updateElapsed();
    const interval = window.setInterval(updateElapsed, 1000);
    return () => window.clearInterval(interval);
  }, [startedAt, result]);


  useEffect(() => {
    if (!selectedAgenda) return;
    setEditTitle(selectedAgenda.title);
    setEditDescription(selectedAgenda.description ?? "");
    setEditSpeakerNik(selectedAgenda.speakerNik ?? "");
    setEditEventDate(selectedAgenda.eventDate.slice(0, 10));
    setEditShift(selectedAgenda.shift);
    if (selectedAgenda.speakerNik && !speakers.some(item => item.nik === selectedAgenda.speakerNik)) {
      customFetch<{ speaker: Speaker }>("/api/safety-talk-post-test/speakers/lookup?nik=" + encodeURIComponent(selectedAgenda.speakerNik), { responseType: "json", credentials: "include" })
        .then(response => setSpeakers(current => current.some(item => item.nik === response.speaker.nik) ? current : [...current, response.speaker]))
        .catch(() => undefined);
    }
  }, [selectedAgendaId, selectedAgenda?.id, speakers]);

  useEffect(() => {
    if (!selectedAgenda || selectedAgenda.status !== "DRAFT") return;
    let active = true;
    customFetch<{ questions: Array<Question & { id: string; sequenceNo: number; weight: string }> }>("/api/safety-talk-post-test/agendas/" + selectedAgenda.id + "/manage-questions", { responseType: "json", credentials: "include" })
      .then(response => {
        if (active && response.questions.length) {
          setQuestions(response.questions.map(question => ({ questionText: question.questionText, options: question.options, correctOptionKey: question.correctOptionKey, weight: Number(question.weight) })));
        } else if (active) setQuestions([emptyQuestion(), emptyQuestion(), emptyQuestion(), emptyQuestion(), emptyQuestion()]);
      })
      .catch(() => { if (active) setQuestions([emptyQuestion(), emptyQuestion(), emptyQuestion(), emptyQuestion(), emptyQuestion()]); });
    return () => { active = false; };
  }, [selectedAgendaId, selectedAgenda?.status]);

  const publishedAgendas = useMemo(() => agendas.filter(item => item.status === "PUBLISHED"), [agendas]);
  const todayDate = new Date().toLocaleDateString("en-CA");
  const todayAgendas = useMemo(() => publishedAgendas.filter(item => item.eventDate.slice(0, 10) === todayDate), [publishedAgendas, todayDate]);
  const historyByAgenda = useMemo(() => new Map(myHistory.map(item => [item.agendaId, item])), [myHistory]);

  async function loadAgendas() {
    setLoading(true);
    try {
      const response = await customFetch<{ agendas: Agenda[] }>("/api/safety-talk-post-test/agendas", { responseType: "json", credentials: "include" });
      setAgendas(response.agendas);
    } catch (error) {
      toast({ title: "Agenda belum dapat dimuat", description: safeErrorMessage(error, "Terjadi kesalahan. Silakan coba kembali."), variant: "destructive" });
    } finally { setLoading(false); }
  }

  useEffect(() => {
    if (!isAuthenticated || !canManage) return;
    customFetch<{ speakers: Speaker[] }>("/api/safety-talk-post-test/speakers", { responseType: "json", credentials: "include" })
      .then(response => setSpeakers(response.speakers))
      .catch(error => toast({ title: "Data pembicara belum dapat dimuat", description: safeErrorMessage(error, "Silakan muat ulang halaman."), variant: "destructive" }));
  }, [isAuthenticated, canManage]);

  async function lookupSpeakerByNik() {
    const nikValue = manualSpeakerNik.trim();
    if (!nikValue) return;
    setSpeakerLookupLoading(true);
    try {
      const response = await customFetch<{ speaker: Speaker }>("/api/safety-talk-post-test/speakers/lookup?nik=" + encodeURIComponent(nikValue), { responseType: "json", credentials: "include" });
      setSpeakerNik(response.speaker.nik);
      setSpeakers(current => current.some(item => item.nik === response.speaker.nik) ? current : [...current, response.speaker]);
      toast({ title: "Pembicara ditemukan", description: response.speaker.name + " · " + response.speaker.jabatan, variant: "success" });
    } catch (error) {
      setSpeakerNik("");
      toast({ title: "Pembicara tidak ditemukan", description: safeErrorMessage(error, "Periksa NIK atau pastikan data karyawan aktif."), variant: "destructive" });
    } finally { setSpeakerLookupLoading(false); }
  }

  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated) {
      const returnTo = window.location.pathname + window.location.search;
      setLocation("/login?returnTo=" + encodeURIComponent(returnTo));
      return;
    }
    void loadAgendas();
  }, [authLoading, isAuthenticated, setLocation]);

  useEffect(() => {
    const agendaId = new URLSearchParams(window.location.search).get("agenda");
    if (isAuthenticated && agendaId) void openTest(agendaId);
  }, [isAuthenticated, canManage]);

  async function updateAgenda() {
    if (!selectedAgenda || selectedAgenda.status !== "DRAFT") return;
    setSaving(true);
    try {
      const response = await customFetch<{ agenda: Agenda }>("/api/safety-talk-post-test/agendas/" + selectedAgenda.id, {
        method: "PUT",
        body: JSON.stringify({ title: editTitle, description: editDescription, speakerNik: editSpeakerNik, eventDate: editEventDate, shift: editShift }),
        responseType: "json", credentials: "include",
      });
      setAgendas(current => current.map(item => item.id === response.agenda.id ? response.agenda : item));
      toast({ title: "Materi berhasil diperbarui", description: "Informasi materi Safety Talk telah disimpan.", variant: "success" });
    } catch (error) {
      toast({ title: "Materi gagal diperbarui", description: safeErrorMessage(error, "Periksa kembali data materi."), variant: "destructive" });
    } finally { setSaving(false); }
  }

  async function deleteAgenda() {
    if (!selectedAgenda) return;
    setSaving(true);
    try {
      await customFetch("/api/safety-talk-post-test/agendas/" + selectedAgenda.id, { method: "DELETE", responseType: "json", credentials: "include" });
      setAgendas(current => current.filter(item => item.id !== selectedAgenda.id));
      setSelectedAgendaId("");
      setDeleteConfirmOpen(false);
      toast({ title: "Materi berhasil dihapus", description: "Materi Draft telah dihapus.", variant: "success" });
    } catch (error) {
      toast({ title: "Materi tidak dapat dihapus", description: safeErrorMessage(error, "Materi yang memiliki data peserta tidak dapat dihapus."), variant: "destructive" });
    } finally { setSaving(false); }
  }

  async function createAgenda(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await customFetch<{ agenda: Agenda }>("/api/safety-talk-post-test/agendas", {
        method: "POST", body: JSON.stringify({ title, description, speakerNik, eventDate, shift }),
        responseType: "json", credentials: "include",
      });
      setAgendas(current => [response.agenda, ...current]);
      setSelectedAgendaId(response.agenda.id);
      setTitle(""); setDescription(""); setSpeakerNik(""); setManualSpeakerNik("");
      toast({ title: "Agenda berhasil dibuat", description: "Lengkapi minimal lima soal sebelum publish.", variant: "success" });
    } catch (error) {
      toast({ title: "Agenda gagal dibuat", description: safeErrorMessage(error, "Terjadi kesalahan. Silakan coba kembali."), variant: "destructive" });
    } finally { setSaving(false); }
  }

  function updateQuestion(index: number, update: Partial<Question>) {
    setQuestions(current => current.map((question, itemIndex) => itemIndex === index ? { ...question, ...update } : question));
  }

  async function saveQuestions() {
    if (!selectedAgendaId) return;
    if (questions.some(question => question.weight === "" || !Number.isFinite(Number(question.weight)) || Number(question.weight) <= 0)) {
      toast({ title: "Bobot nilai belum valid", description: "Isi bobot setiap soal dengan angka lebih dari 0.", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const normalizedQuestions = questions.map(question => ({ ...question, weight: Number(question.weight) }));
      await customFetch("/api/safety-talk-post-test/agendas/" + selectedAgendaId + "/questions", {
        method: "PUT", body: JSON.stringify({ questions: normalizedQuestions }), responseType: "json", credentials: "include",
      });
      toast({ title: "Soal berhasil disimpan", description: questions.length + " soal tersimpan.", variant: "success" });
    } catch (error) {
      toast({ title: "Soal gagal disimpan", description: safeErrorMessage(error, "Periksa kembali isian soal."), variant: "destructive" });
    } finally { setSaving(false); }
  }

  async function importQuestions(file: File | undefined) {
    if (!file || !selectedAgendaId) return;
    const data = new FormData();
    data.append("file", file);
    setSaving(true);
    setUploadProgress(0);
    try {
      const body = await new Promise<{ imported: number }>((resolve, reject) => {
        const request = new XMLHttpRequest();
        request.open("POST", "/api/safety-talk-post-test/agendas/" + selectedAgendaId + "/questions/import");
        request.withCredentials = true;
        request.responseType = "json";
        request.upload.onprogress = event => {
          if (event.lengthComputable) setUploadProgress(Math.round((event.loaded / event.total) * 100));
        };
        request.onload = () => {
          if (request.status >= 200 && request.status < 300) {
            resolve(request.response as { imported: number });
          } else {
            const payload = request.response;
            const message = payload && typeof payload === "object" && "message" in payload && typeof payload.message === "string" ? payload.message : "Server gagal memproses file Excel.";
            reject(new Error(message));
          }
        };
        request.onerror = () => reject(new Error("Koneksi upload terputus. Silakan coba kembali."));
        request.onabort = () => reject(new Error("Upload dibatalkan."));
        request.send(data);
      });
      const saved = await customFetch<{ questions: Array<Question & { id: string; sequenceNo: number; weight: string }> }>("/api/safety-talk-post-test/agendas/" + selectedAgendaId + "/manage-questions", { responseType: "json", credentials: "include" });
      setQuestions(saved.questions.map(question => ({ questionText: question.questionText, options: question.options, correctOptionKey: question.correctOptionKey, weight: Number(question.weight) })));
      toast({ title: "Import soal berhasil", description: body.imported + " soal berhasil dimasukkan.", variant: "success" });
    } catch (error) {
      toast({ title: "Import soal gagal", description: safeErrorMessage(error, "Terjadi kesalahan. Silakan coba kembali."), variant: "destructive" });
    } finally { setSaving(false); setUploadProgress(null); }
  }

  async function downloadTemplate() {
    if (!selectedAgendaId) return;
    try {
      const blob = await customFetch<Blob>("/api/safety-talk-post-test/agendas/" + selectedAgendaId + "/questions/template", { responseType: "blob", credentials: "include" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url; anchor.download = "Template_Soal_Safety_Talk.xlsx"; anchor.click();
      URL.revokeObjectURL(url);
      toast({ title: "Template berhasil diunduh", description: "Template Excel siap digunakan.", variant: "success" });
    } catch (error) {
      toast({ title: "Template gagal diunduh", description: safeErrorMessage(error, "Terjadi kesalahan. Silakan coba kembali."), variant: "destructive" });
    }
  }

  async function publishAgenda() {
    if (!selectedAgendaId) return;
    setSaving(true);
    try {
      await customFetch("/api/safety-talk-post-test/agendas/" + selectedAgendaId + "/publish", { method: "POST", responseType: "json", credentials: "include" });
      await loadAgendas();
      toast({ title: "Agenda dipublikasikan", description: "Peserta sekarang dapat membuka Post Test.", variant: "success" });
    } catch (error) {
      toast({ title: "Agenda belum dapat dipublikasikan", description: safeErrorMessage(error, "Minimal lima soal harus tersimpan."), variant: "destructive" });
    } finally { setSaving(false); }
  }

  async function openTest(agendaId: string) {
    setTestAgendaId(agendaId); setTestLoading(true); setResult(null); setParticipantAnswers({}); setTestAgenda(null); setTestStarted(false); setStartedAt(null); setElapsedSeconds(0);
    try {
      const response = await customFetch<{ agenda: TestAgenda; questions: PublicQuestion[] }>("/api/safety-talk-post-test/agendas/" + agendaId + "/questions", { responseType: "json", credentials: "include" });
      setTestAgenda(response.agenda);
      setParticipantQuestions(response.questions);
      const previous = await customFetch<{ participant: Result; answers: Array<{ questionId: string; selectedOptionKey: string }> }>("/api/safety-talk-post-test/agendas/" + agendaId + "/my-result", { responseType: "json", credentials: "include" }).catch(() => null);
      if (previous) {
        setResult(previous.participant);
        setParticipantAnswers(Object.fromEntries(previous.answers.map(answer => [answer.questionId, answer.selectedOptionKey])));
      }
    } catch (error) {
      toast({ title: "Post Test belum dapat dibuka", description: safeErrorMessage(error, "Terjadi kesalahan. Silakan coba kembali."), variant: "destructive" });
    } finally { setTestLoading(false); }
  }

  async function startTest() {
    if (!testAgendaId) return;
    setTestLoading(true);
    try {
      const response = await customFetch<{ startedAt: string }>("/api/safety-talk-post-test/agendas/" + testAgendaId + "/start", {
        method: "POST", responseType: "json", credentials: "include",
      });
      const timestamp = new Date(response.startedAt).getTime();
      setStartedAt(timestamp);
      setElapsedSeconds(Math.max(0, Math.floor((Date.now() - timestamp) / 1000)));
      setTestStarted(true);
    } catch (error) {
      toast({ title: "Post Test belum dapat dimulai", description: safeErrorMessage(error, "Silakan muat ulang halaman."), variant: "destructive" });
    } finally { setTestLoading(false); }
  }

  async function submitTest() {
    if (!testAgendaId || participantQuestions.some(question => !participantAnswers[question.id])) {
      toast({ title: "Jawaban belum lengkap", description: "Semua pertanyaan wajib dijawab.", variant: "destructive" }); return;
    }
    setTestLoading(true);
    try {
      const response = await customFetch<{ result: Result }>("/api/safety-talk-post-test/agendas/" + testAgendaId + "/submit", {
        method: "POST", body: JSON.stringify({ answers: participantQuestions.map(question => ({ questionId: question.id, selectedOptionKey: participantAnswers[question.id] })) }),
        responseType: "json", credentials: "include",
      });
      setResult(response.result);
      setTestStarted(false);
      toast({ title: "Post Test berhasil dikirim", description: "Jawaban dan nilai telah tersimpan.", variant: "success" });
    } catch (error) {
      toast({ title: "Post Test gagal dikirim", description: safeErrorMessage(error, "Terjadi kesalahan. Silakan coba kembali."), variant: "destructive" });
    } finally { setTestLoading(false); }
  }

  if (!isAuthenticated) return <div className="rounded-xl border bg-white p-6 text-sm text-muted-foreground">Mengalihkan ke halaman login...</div>;

  return (
    <div className="mx-auto max-w-6xl space-y-4 sm:space-y-5">
      <header className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-sky-700 via-blue-800 to-blue-950 px-5 py-5 text-white shadow-sm sm:px-6 sm:py-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-sky-100">Program Zero Harm 2.0</p>
        <h1 className="mt-1.5 text-xl font-bold tracking-tight sm:text-2xl">Safety Talk &amp; Post Test</h1>
        <p className="mt-1 max-w-3xl text-xs leading-relaxed text-sky-100 sm:text-sm">Kelola agenda, susun soal, publikasikan Post Test, dan pantau hasil peserta.</p>
      </header>

      {!isParticipantLink && <section className="rounded-2xl border bg-white p-4 shadow-sm sm:p-5">
        <details>
          <summary className="cursor-pointer list-none font-semibold">Riwayat Post Test sebelumnya <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs">{myHistory.length}</span></summary>
          {historyLoading ? <p className="mt-3 text-sm text-muted-foreground">Memuat riwayat...</p> : myHistory.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">Belum ada riwayat pengerjaan Post Test.</p> : <div className="mt-3 space-y-2">{myHistory.map(item => <div key={item.id} className="rounded-lg border p-3"><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-medium">{item.agenda?.title ?? "Materi Safety Talk"}</p><p className="text-xs text-muted-foreground">{item.agenda ? formatDate(item.agenda.eventDate) + " · " + shiftLabel(item.agenda.shift) : ""} · {new Date(item.submittedAt).toLocaleString("id-ID")}</p></div><div className="text-right"><p className="font-bold tabular-nums">{Number(item.scorePercentage).toFixed(2)}</p><p className="text-xs text-muted-foreground">{formatDuration(item.durationSeconds)}</p></div></div><div className="mt-2"><Button type="button" size="sm" variant="outline" onClick={() => setExpandedHistoryId(current => current === item.id ? "" : item.id)}>{expandedHistoryId === item.id ? "Tutup pembahasan" : "Lihat soal & jawaban"}</Button></div>{expandedHistoryId === item.id && <div className="mt-3 space-y-3 border-t pt-3">{item.answers.map((answer,index) => { const selected = answer.optionsSnapshot.find(option => option.key === answer.selectedOptionKey); const correct = answer.optionsSnapshot.find(option => option.key === answer.correctOptionKeySnapshot); return <div key={answer.id} className="rounded-lg bg-slate-50 p-3 text-sm"><p className="font-medium">{index+1}. {answer.questionTextSnapshot}</p><p className={answer.isCorrect ? "mt-2 text-emerald-700" : "mt-2 text-red-700"}>Jawaban Anda: {selected?.key ?? "-"} · {selected?.text ?? "-"}</p>{!answer.isCorrect && <p className="mt-1 text-emerald-700">Jawaban benar: {correct?.key ?? "-"} · {correct?.text ?? "-"}</p>}</div>; })}</div>}</div>)}</div>}
        </details>
      </section>}

      {canManage && !isParticipantLink && <section className="space-y-4">
        <form onSubmit={createAgenda} className="space-y-3 rounded-2xl border bg-white p-4 shadow-sm sm:p-5">
          <div><h2 className="text-lg font-semibold">Buat agenda</h2><p className="text-sm text-muted-foreground">HSE, Pengawas, dan PJO dapat membuat agenda sendiri.</p></div>
          <label className="block space-y-1 text-sm font-medium">Judul materi Safety Talk<Input value={title} onChange={event => setTitle(event.target.value)} required maxLength={200} placeholder="Contoh: Safety Talk Defensive Driving" /></label>
          <label className="block space-y-1 text-sm font-medium">Deskripsi<textarea className="min-h-16 w-full rounded-lg border p-2.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" value={description} onChange={event => setDescription(event.target.value)} /></label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1 text-sm font-medium sm:col-span-2">Pembicara (PIC SAP)<select className="h-10 w-full rounded-md border bg-background px-3" value={speakerNik} onChange={event => { setSpeakerNik(event.target.value); setManualSpeakerNik(""); }} required><option value="">Pilih nama pembicara - NIK</option>{speakers.map(speaker => <option key={speaker.nik} value={speaker.nik}>{speaker.name} - {speaker.nik}</option>)}</select></label>
            <div className="sm:col-span-2"><button type="button" className="text-sm font-medium text-sky-700 underline-offset-4 hover:underline" onClick={() => setShowOtherSpeaker(current => !current)}>{showOtherSpeaker ? "Tutup Pembicara Lain" : "Tambah Pembicara Lain"}</button>{showOtherSpeaker && <div className="mt-2 space-y-1"><label className="block text-sm font-medium" htmlFor="speaker-nik-manual">NIK pembicara lain</label><div className="flex gap-2"><Input id="speaker-nik-manual" value={manualSpeakerNik} onChange={event => setManualSpeakerNik(event.target.value)} onBlur={() => { if (manualSpeakerNik.trim()) void lookupSpeakerByNik(); }} placeholder="Masukkan NIK karyawan" /><Button type="button" variant="outline" disabled={speakerLookupLoading || !manualSpeakerNik.trim()} onClick={() => void lookupSpeakerByNik()}>{speakerLookupLoading ? "Mencari..." : "Cari NIK"}</Button></div><p className="text-xs text-muted-foreground">Nama dan jabatan akan diambil otomatis dari data karyawan aktif.</p></div>}</div>
            <label className="block space-y-1 text-sm font-medium">Tanggal<Input type="date" value={eventDate} onChange={event => setEventDate(event.target.value)} required /></label>
            <label className="block space-y-1 text-sm font-medium">Shift<select className="h-10 w-full rounded-md border bg-background px-3" value={shift} onChange={event => setShift(event.target.value as Agenda["shift"])}><option value="DAY">Shift 1</option><option value="MOBILE">Tim Mobile</option><option value="NIGHT">Shift 2</option></select></label>
          </div>
          <Button type="submit" disabled={saving || !speakerNik} className="w-full"><Plus className="mr-2 h-4 w-4" />Buat agenda</Button>
        </form>

        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(280px,0.85fr)_minmax(0,1.65fr)]">
        <div className="space-y-3 rounded-2xl border bg-white p-4 shadow-sm sm:p-5 lg:sticky lg:top-4">
          <div><h2 className="text-lg font-semibold">Daftar agenda</h2><p className="text-sm text-muted-foreground">Pilih agenda Draft untuk mengelola soal dan publish.</p></div>
          {loading ? <p className="text-sm text-muted-foreground">Memuat agenda...</p> : agendas.length === 0 ? <p className="rounded-lg bg-slate-50 p-4 text-sm text-muted-foreground">Belum ada agenda Post Test.</p> :
            <div className="max-h-[460px] space-y-2 overflow-y-auto pr-1">{agendas.map(agenda => <button key={agenda.id} type="button" onClick={() => setSelectedAgendaId(agenda.id)} className={`w-full rounded-xl border p-3.5 text-left transition-colors ${selectedAgendaId === agenda.id ? "border-sky-400 bg-sky-50 ring-1 ring-sky-100" : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"}`}><div className="flex items-start justify-between gap-3"><span className="font-medium">{agenda.title}</span><span className={`shrink-0 rounded-full px-2 py-1 text-xs font-semibold ${agenda.status === "PUBLISHED" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>{agenda.status === "PUBLISHED" ? "Published" : "Draft"}</span></div><p className="mt-1 text-xs text-muted-foreground">{formatDate(agenda.eventDate)} · {agenda.shift === "DAY" ? "Shift 1" : agenda.shift === "MOBILE" ? "Tim Mobile" : "Shift 2"} · {agenda.speakerName}</p></button>)}</div>}
        </div>

      {canManage && !isParticipantLink && selectedAgenda && <section className="space-y-4 rounded-2xl border bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-lg font-semibold">Detail materi: {selectedAgenda.title}</h2><p className="text-sm text-muted-foreground">{selectedAgenda.status === "DRAFT" ? "Periksa informasi materi dan kelola soal sebelum dipublikasikan." : "Materi sudah dipublikasikan. Soal terkunci."}</p></div><span className={`rounded-full px-3 py-1 text-xs font-semibold ${selectedAgenda.status === "PUBLISHED" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>{selectedAgenda.status === "PUBLISHED" ? "Published" : "Draft"}</span></div>
        {selectedAgenda.status === "DRAFT" && <div className="space-y-3 rounded-xl border bg-slate-50/60 p-3 sm:p-4">
          <h3 className="text-sm font-semibold">Informasi materi</h3>
          <label className="block space-y-1 text-sm font-medium">Judul materi<Input value={editTitle} onChange={event => setEditTitle(event.target.value)} maxLength={200} /></label>
          <label className="block space-y-1 text-sm font-medium">Deskripsi<textarea className="min-h-16 w-full rounded-lg border p-2.5 text-sm" value={editDescription} onChange={event => setEditDescription(event.target.value)} /></label>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block space-y-1 text-sm font-medium">Pembicara<select className="h-10 w-full rounded-md border bg-background px-3" value={editSpeakerNik} onChange={event => setEditSpeakerNik(event.target.value)}><option value="">Pilih pembicara</option>{speakers.map(speaker => <option key={speaker.nik} value={speaker.nik}>{speaker.name} - {speaker.nik}</option>)}</select></label>
            <label className="block space-y-1 text-sm font-medium">Tanggal<Input type="date" value={editEventDate} onChange={event => setEditEventDate(event.target.value)} /></label>
            <label className="block space-y-1 text-sm font-medium">Shift<select className="h-10 w-full rounded-md border bg-background px-3" value={editShift} onChange={event => setEditShift(event.target.value as Agenda["shift"])}><option value="DAY">Shift 1</option><option value="MOBILE">Tim Mobile</option><option value="NIGHT">Shift 2</option></select></label>
          </div>
          <div className="flex flex-wrap justify-end gap-2"><Button type="button" variant="outline" onClick={() => setDeleteConfirmOpen(true)} disabled={saving}>Hapus materi</Button><Button type="button" onClick={() => void updateAgenda()} disabled={saving || !editTitle.trim() || !editSpeakerNik}>Simpan perubahan</Button></div>
        </div>}
        {selectedAgenda.status === "PUBLISHED" && <div className="rounded-xl border bg-slate-50 p-3 sm:p-4"><p className="text-sm font-medium">Akses peserta</p><p className="mt-1 break-all text-xs text-muted-foreground">{window.location.origin}/safety-talk-post-test?agenda={selectedAgenda.id}</p><div className="mt-3 flex flex-wrap gap-2"><Button type="button" size="sm" variant="outline" onClick={() => { void navigator.clipboard.writeText(window.location.origin + "/safety-talk-post-test?agenda=" + selectedAgenda.id); toast({ title: "Link berhasil disalin", description: "Bagikan link atau QR Code kepada peserta.", variant: "success" }); }}><Clipboard className="mr-2 h-4 w-4" />Salin link</Button><Button type="button" size="sm" variant="outline" onClick={async () => { try { const blob = await customFetch<Blob>("/api/safety-talk-post-test/agendas/" + selectedAgenda.id + "/export", { responseType: "blob", credentials: "include" }); const url = URL.createObjectURL(blob); const anchor = document.createElement("a"); anchor.href = url; anchor.download = "Post_Test_" + selectedAgenda.title.replace(/[^a-zA-Z0-9_-]/g, "_") + ".xlsx"; anchor.click(); URL.revokeObjectURL(url); toast({ title: "Export berhasil", description: "Laporan Post Test berhasil diunduh.", variant: "success" }); } catch (error) { toast({ title: "Export gagal", description: safeErrorMessage(error, "Terjadi kesalahan."), variant: "destructive" }); } }}><FileSpreadsheet className="mr-2 h-4 w-4" />Export hasil</Button></div></div>}
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-lg font-semibold">Kelola soal: {selectedAgenda.title}</h2><p className="text-sm text-muted-foreground">{selectedAgenda.status === "DRAFT" ? "Minimal 5 soal. Jumlah soal dapat ditambah sesuai kebutuhan." : "Agenda sudah dipublikasikan; soal terkunci."}</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold">{questions.length} soal</span></div>
        {selectedAgenda.status === "PUBLISHED" && <div className="space-y-3 rounded-xl border p-3 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-semibold">Hasil peserta</h3><p className="text-xs text-muted-foreground">Ranking nilai tertinggi dan durasi tercepat.</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold">{agendaReport?.participants.length ?? 0} peserta</span></div>
          {agendaReportLoading ? <p className="text-sm text-muted-foreground">Memuat hasil peserta...</p> : !agendaReport?.participants.length ? <p className="rounded-lg bg-slate-50 p-3 text-sm text-muted-foreground">Belum ada peserta yang mengirim Post Test.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead><tr className="border-b text-xs text-muted-foreground"><th className="px-2 py-2">#</th><th className="px-2 py-2">Nama / NIK</th><th className="px-2 py-2">Jabatan</th><th className="px-2 py-2 text-right">Nilai</th><th className="px-2 py-2">Waktu submit</th><th className="px-2 py-2">Durasi</th></tr></thead><tbody>{[...agendaReport.participants].sort((a,b) => Number(b.scorePercentage)-Number(a.scorePercentage) || a.durationSeconds-b.durationSeconds).map((participant,index) => <tr key={participant.id} className="border-b last:border-0"><td className="px-2 py-3 tabular-nums">{index+1}</td><td className="px-2 py-3"><p className="font-medium">{participant.participantName}</p><p className="text-xs text-muted-foreground">{participant.nik}</p></td><td className="px-2 py-3">{participant.jabatan}</td><td className="px-2 py-3 text-right font-semibold tabular-nums">{Number(participant.scorePercentage).toFixed(2)}{Number(participant.scorePercentage) === 100 ? <span className="ml-1 text-xs text-emerald-600">Tepat</span> : null}</td><td className="px-2 py-3 text-xs">{new Date(participant.submittedAt).toLocaleString("id-ID")}</td><td className="px-2 py-3 tabular-nums">{formatDuration(participant.durationSeconds)}</td></tr>)}</tbody></table></div>}
        </div>}
        {selectedAgenda.status === "DRAFT" ? <>
          <div className="flex flex-wrap gap-2"><Button type="button" variant="outline" onClick={downloadTemplate}><Download className="mr-2 h-4 w-4" />Unduh template Excel</Button><label className={`inline-flex h-10 items-center rounded-md border px-4 text-sm font-medium transition-colors ${saving ? "cursor-not-allowed opacity-60" : "cursor-pointer hover:bg-slate-50"}`}><Upload className="mr-2 h-4 w-4" />{uploadProgress !== null ? "Mengupload..." : "Upload soal Excel"}<input type="file" accept=".xlsx" disabled={saving} className="hidden" onChange={event => { void importQuestions(event.target.files?.[0]); event.target.value = ""; }} /></label><Button type="button" variant="outline" onClick={() => setQuestions(current => [...current, emptyQuestion()])}><Plus className="mr-2 h-4 w-4" />Tambah soal</Button></div>
          {uploadProgress !== null && <div className="space-y-2 rounded-xl border border-sky-100 bg-sky-50/70 p-3" role="status" aria-live="polite"><div className="flex items-center justify-between gap-3 text-sm"><span className="font-medium text-sky-900">Mengunggah dan memproses Excel</span><span className="tabular-nums font-semibold text-sky-800">{uploadProgress}%</span></div><Progress value={uploadProgress} className="h-2 bg-sky-100 [&>div]:bg-sky-600" /><p className="text-xs text-sky-700">Jangan tutup halaman sampai proses selesai.</p></div>}
          {questions.map((question, index) => <div key={index} className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/40 p-3 sm:p-4"><div className="flex items-center justify-between"><h3 className="font-semibold">Soal {index + 1}</h3>{questions.length > 5 && <Button type="button" variant="ghost" size="sm" onClick={() => setQuestions(current => current.filter((_, itemIndex) => itemIndex !== index))}><X className="h-4 w-4" />Hapus</Button>}</div><textarea className="min-h-16 w-full rounded-lg border p-2.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" placeholder="Tulis pertanyaan..." value={question.questionText} onChange={event => updateQuestion(index, { questionText: event.target.value })} /> <div className="grid gap-2 sm:grid-cols-2">{question.options.map(option => <label key={option.key} className="flex items-center gap-2"><span className="w-5 text-sm font-semibold">{option.key}.</span><Input value={option.text} placeholder={`Pilihan ${option.key}`} onChange={event => updateQuestion(index, { options: question.options.map(item => item.key === option.key ? { ...item, text: event.target.value } : item) })} /></label>)}</div><div className="grid gap-3 sm:grid-cols-2"><div className="space-y-2"><p className="text-sm font-medium">Kunci jawaban</p><div className="grid grid-cols-4 gap-2" role="group" aria-label={"Pilih kunci jawaban soal " + (index + 1)}>{question.options.map(option => <button key={option.key} type="button" aria-pressed={question.correctOptionKey === option.key} onClick={() => updateQuestion(index, { correctOptionKey: option.key })} className={`min-h-11 rounded-lg border text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${question.correctOptionKey === option.key ? "border-sky-600 bg-sky-600 text-white shadow-sm" : "border-slate-200 bg-white text-slate-700 hover:border-sky-300 hover:bg-sky-50"}`}>{option.key}</button>)}</div></div><label className="block space-y-1 text-sm font-medium">Bobot nilai<Input type="number" min="0.01" step="0.01" placeholder="20" value={question.weight} onChange={event => updateQuestion(index, { weight: event.target.value === "" ? "" : Number(event.target.value) })} /></label></div></div>)}
          <div className="flex flex-wrap justify-end gap-2"><Button type="button" variant="outline" onClick={() => void saveQuestions()} disabled={saving || questions.length < 5}>Simpan soal</Button><Button type="button" onClick={() => setPublishConfirmOpen(true)} disabled={saving}>Publish agenda <Send className="ml-2 h-4 w-4" /></Button></div>
        </> : <div className="rounded-lg bg-emerald-50 p-4 text-sm text-emerald-800">Agenda telah dipublikasikan. Link peserta: <span className="break-all font-medium">{window.location.origin}/safety-talk-post-test?agenda={selectedAgenda.id}</span></div>}
      </section>
        </div>}
        </div>
      </section>}
      {!canManage && !isParticipantLink && <section className="space-y-3 rounded-2xl border bg-white p-4 shadow-sm sm:p-5"><div><h2 className="text-lg font-semibold">Agenda Post Test tersedia</h2><p className="text-sm text-muted-foreground">Pilih agenda untuk mulai mengerjakan. Setiap akun hanya dapat mengirim jawaban satu kali.</p></div>{loading ? <p className="text-sm">Memuat agenda...</p> : todayAgendas.length === 0 ? <p className="rounded-lg bg-slate-50 p-4 text-sm text-muted-foreground">Tidak ada Post Test Safety Talk yang dijadwalkan hari ini ({formatDate(todayDate)}).</p> : todayAgendas.map(agenda => { const completed = historyByAgenda.get(agenda.id); return <div key={agenda.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4"><div><p className="font-medium">{agenda.title}</p><p className="text-xs text-muted-foreground">{formatDate(agenda.eventDate)} · {shiftLabel(agenda.shift)} · {agenda.speakerName}</p>{completed && <p className="mt-1 text-xs font-medium text-emerald-700">Sudah mengisi · Nilai {Number(completed.scorePercentage).toFixed(2)}</p>}</div>{completed ? <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">Selesai</span> : <Button type="button" onClick={() => void openTest(agenda.id)}>Buka Post Test</Button>}</div>; })}</section>}


      <AlertDialog open={publishConfirmOpen} onOpenChange={setPublishConfirmOpen}>
        <AlertDialogContent className="max-w-[calc(100%-2rem)] rounded-2xl sm:max-w-md">
          <AlertDialogHeader>
            <div className="mx-auto mb-1 flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-600 sm:mx-0"><Send className="h-5 w-5" /></div>
            <AlertDialogTitle>Publikasikan agenda?</AlertDialogTitle>
            <AlertDialogDescription>Agenda <span className="font-semibold text-foreground">{selectedAgenda?.title}</span> akan dapat diakses peserta. Setelah dipublikasikan, soal tidak dapat diedit kembali.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saving}>Batal</AlertDialogCancel>
            <AlertDialogAction disabled={saving} onClick={event => { event.preventDefault(); setPublishConfirmOpen(false); void publishAgenda(); }}>{saving ? "Memproses..." : "Ya, publikasikan"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <AlertDialogContent className="max-w-[calc(100%-2rem)] rounded-2xl sm:max-w-md">
          <AlertDialogHeader><AlertDialogTitle>Hapus materi Safety Talk?</AlertDialogTitle><AlertDialogDescription>Materi Draft "{selectedAgenda?.title}" akan dihapus. Materi yang sudah memiliki peserta tidak dapat dihapus agar riwayat nilai tetap aman.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel disabled={saving}>Batal</AlertDialogCancel><AlertDialogAction disabled={saving} onClick={event => { event.preventDefault(); void deleteAgenda(); }}>{saving ? "Menghapus..." : "Ya, hapus materi"}</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {testAgendaId && <section className="space-y-3 rounded-2xl border bg-white p-4 shadow-sm sm:p-5"><div className="flex items-center justify-between"><h2 className="text-lg font-semibold">Post Test Safety Talk</h2><Button type="button" variant="ghost" size="sm" onClick={() => { setTestAgendaId(""); setTestAgenda(null); setResult(null); setStartedAt(null); setTestStarted(false); }}><X className="mr-1 h-4 w-4" />Tutup</Button></div>{testLoading ? <p className="text-sm">Memuat materi dan soal...</p> : result ? <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5"><p className="font-semibold text-emerald-900">Post Test telah dikirim</p><p className="mt-2 text-4xl font-bold text-emerald-800">{Number(result.scorePercentage).toFixed(2)}</p><p className="text-sm text-emerald-800">Nilai akhir · {result.earnedWeight} dari {result.totalWeight} bobot</p><div className="mt-3 grid gap-2 text-xs text-emerald-800 sm:grid-cols-2"><p>Durasi pengerjaan: <strong>{formatDuration(result.durationSeconds)}</strong></p><p>Waktu submit: <strong>{new Date(result.submittedAt).toLocaleString("id-ID")}</strong></p></div></div> : !testStarted ? <div className="space-y-4 rounded-xl border bg-slate-50 p-4"><div><p className="text-lg font-semibold">{testAgenda?.title ?? "Materi Safety Talk"}</p><p className="mt-1 text-sm text-muted-foreground">{testAgenda ? formatDate(testAgenda.eventDate) : ""} · {testAgenda?.shift === "DAY" ? "Shift 1" : testAgenda?.shift === "MOBILE" ? "Tim Mobile" : "Shift 2"} · Pembicara: {testAgenda?.speakerName}</p></div><p className="text-sm text-muted-foreground">Pastikan Anda siap sebelum memulai. Timer akan berjalan setelah tombol di bawah ditekan. Setiap akun hanya dapat mengirim jawaban satu kali.</p><Button type="button" className="w-full" onClick={() => void startTest()} disabled={testLoading}>Isi Post Test</Button></div> : <><div className="flex items-center justify-between rounded-lg border bg-sky-50 px-3 py-2 text-sm"><span className="font-medium text-sky-900">Waktu pengerjaan</span><span className="font-bold tabular-nums text-sky-900">{formatDuration(elapsedSeconds)}</span></div><div className="space-y-4">{participantQuestions.map((question, index) => <div key={question.id} className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/40 p-3 sm:p-4"><p className="font-medium">{index + 1}. {question.questionText}</p>{question.options.map(option => <label key={option.key} className={`flex cursor-pointer items-center gap-3 rounded-md border p-3 text-sm ${participantAnswers[question.id] === option.key ? "border-sky-400 bg-sky-50" : ""}`}><input type="radio" name={question.id} checked={participantAnswers[question.id] === option.key} onChange={() => setParticipantAnswers(current => ({ ...current, [question.id]: option.key }))} />{option.text}</label>)}</div>)}</div><Button type="button" className="w-full" disabled={testLoading || participantQuestions.some(question => !participantAnswers[question.id])} onClick={() => void submitTest()}>Kirim jawaban</Button></>}</section>}
    </div>
  );
}
