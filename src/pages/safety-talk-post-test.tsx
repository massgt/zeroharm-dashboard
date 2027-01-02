import { Fragment, useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
import { customFetch } from "@/api-client/custom-fetch";
import { useAuth } from "@/auth/auth-context";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Clipboard, Download, FileSpreadsheet, Plus, Send, Upload, X } from "lucide-react";
import logoMVM from "@/assets/mvm-symbol.svg";

type Option = { key: string; text: string };
type Question = { questionText: string; options: Option[]; correctOptionKey: string; weight: number | "" };
type Agenda = {
  id: string; title: string; description: string | null; speakerName: string; speakerNik: string | null; speakerPosition: string | null;
  eventDate: string; shift: "DAY" | "NIGHT" | "MOBILE"; status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  qrToken: string; createdByRole: string; publishedAt: string | null;
};
type Speaker = { nik: string; name: string; jabatan: string; department: string };
type AgendaParticipant = { id: string; nik: string; participantName: string; jabatan: string; scorePercentage: string | number; durationSeconds: number; submittedAt: string };
type AgendaReport = { participants: AgendaParticipant[]; answers: Array<HistoryAnswer & { participantId: string }> };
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
  const isAdmin = role === "admin";
  const isParticipantLink = Boolean(new URLSearchParams(window.location.search).get("agenda"));
  const [agendas, setAgendas] = useState<Agenda[]>([]);
  const [agendaReport, setAgendaReport] = useState<AgendaReport | null>(null);
  const [agendaReportLoading, setAgendaReportLoading] = useState(false);
  const [myHistory, setMyHistory] = useState<HistoryEntry[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [activeListTab, setActiveListTab] = useState<"history" | "agendas">(canManage ? "agendas" : "history");
  const [historyPage, setHistoryPage] = useState(1);
  const historyPageSize = 10;
  const [detailAnswers, setDetailAnswers] = useState<HistoryAnswer[]>([]);
  const [detailTitle, setDetailTitle] = useState("");
  const [detailOpen, setDetailOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [publishConfirmOpen, setPublishConfirmOpen] = useState(false);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardStep, setWizardStep] = useState<1 | 2>(1);
  const [questionsSaved, setQuestionsSaved] = useState(false);
  const [agendaMenuId, setAgendaMenuId] = useState("");
  const [qrAgenda, setQrAgenda] = useState<Agenda | null>(null);
  const [agendaPage, setAgendaPage] = useState(1);
  const agendaPageSize = 10;
  const [resultPage, setResultPage] = useState(1);
  const resultPageSize = 10;
  const [agendaEditOpen, setAgendaEditOpen] = useState(false);
  const [agendaDetailOpen, setAgendaDetailOpen] = useState(false);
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
  const agendaPageCount = Math.max(1, Math.ceil(agendas.length / agendaPageSize));
  const paginatedAgendas = agendas.slice((agendaPage - 1) * agendaPageSize, agendaPage * agendaPageSize);
  const historyPageCount = Math.max(1, Math.ceil(myHistory.length / historyPageSize));
  const paginatedHistory = myHistory.slice((historyPage - 1) * historyPageSize, historyPage * historyPageSize);
  const rankedParticipants = [...(agendaReport?.participants ?? [])].sort((a,b) => Number(b.scorePercentage) - Number(a.scorePercentage) || a.durationSeconds - b.durationSeconds);
  const resultPageCount = Math.max(1, Math.ceil(rankedParticipants.length / resultPageSize));
  const paginatedParticipants = rankedParticipants.slice((resultPage - 1) * resultPageSize, resultPage * resultPageSize);

  useEffect(() => { setResultPage(1); }, [selectedAgendaId]);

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

  async function loadMyHistory() {
    setHistoryLoading(true);
    try {
      const response = await customFetch<{ history: HistoryEntry[] }>("/api/safety-talk-post-test/my-history", { responseType: "json", credentials: "include" });
      setMyHistory(response.history);
    } catch (error) {
      toast({ title: "Riwayat Post Test belum dapat dimuat", description: safeErrorMessage(error, "Silakan muat ulang halaman."), variant: "destructive" });
    } finally { setHistoryLoading(false); }
  }

  async function loadAgendas() {
    setLoading(true);
    try {
      const response = await customFetch<{ agendas: Agenda[] }>("/api/safety-talk-post-test/agendas", { responseType: "json", credentials: "include" });
      setAgendas(response.agendas.filter(agenda => agenda.status !== "ARCHIVED"));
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
    void loadMyHistory();
  }, [authLoading, isAuthenticated, setLocation]);

  useEffect(() => {
    const agendaId = new URLSearchParams(window.location.search).get("agenda");
    if (isAuthenticated && agendaId) void openTest(agendaId);
  }, [isAuthenticated, canManage]);

  const participantUrl = (agenda: Agenda) => window.location.origin + "/safety-talk-post-test?agenda=" + encodeURIComponent(agenda.id);
  const qrImageUrl = (agenda: Agenda) => "https://api.qrserver.com/v1/create-qr-code/?size=700x700&margin=12&ecc=H&format=png&data=" + encodeURIComponent(participantUrl(agenda));

  async function downloadAgendaQr(agenda: Agenda) {
    try {
      const response = await fetch(qrImageUrl(agenda));
      if (!response.ok) throw new Error("Gagal mengambil file QR Code");
      const qrBlob = await response.blob();
      const qrBitmap = await createImageBitmap(qrBlob);
      const logo = new Image();
      logo.src = logoMVM;
      await new Promise<void>((resolve, reject) => { logo.onload = () => resolve(); logo.onerror = () => reject(new Error("Logo Minergo gagal dimuat")); });
      const canvas = document.createElement("canvas");
      canvas.width = qrBitmap.width; canvas.height = qrBitmap.height;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas tidak tersedia");
      context.drawImage(qrBitmap, 0, 0);
      const logoSize = Math.round(canvas.width * 0.15);
      const center = canvas.width / 2;
      context.drawImage(logo, center - logoSize / 2, center - logoSize / 2, logoSize, logoSize);
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error("Gagal membuat PNG")), "image/png"));
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = "QR-Post-Test-" + agenda.title.replace(/[^a-z0-9-_]+/gi, "-").replace(/^-|-$/g, "") + ".png";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);
    } catch {
      toast({ title: "Download QR gagal", description: "Periksa koneksi internet lalu coba lagi.", variant: "destructive" });
    }
  }

  function printAgendaQr(agenda: Agenda) {
    const printWindow = window.open("", "_blank", "noopener,noreferrer,width=720,height=820");
    if (!printWindow) { toast({ title: "Popup diblokir", description: "Izinkan popup browser untuk mencetak QR Code.", variant: "destructive" }); return; }
    const imageUrl = qrImageUrl(agenda);
    printWindow.document.write("<!doctype html><html><head><title>QR Post Test</title><style>body{font-family:Arial,sans-serif;text-align:center;padding:32px;color:#172033}.qr{position:relative;width:360px;height:360px;margin:0 auto}.qr>img:first-child{width:100%;height:100%;object-fit:contain}.qr .logo{position:absolute;left:50%;top:50%;width:15%;height:15%;transform:translate(-50%,-50%);object-fit:contain}h1{font-size:22px}p{color:#475569}</style></head><body><h1>" + agenda.title.replace(/[<>&\\"]/g, "") + "</h1><p>" + formatDate(agenda.eventDate) + " · " + shiftLabel(agenda.shift) + "</p><div class='qr'><img src='" + imageUrl + "' onload='window.print()'><img class='logo' src='" + logoMVM + "'></div><p>Scan QR Code untuk mengisi Post Test Safety Talk</p></body></html>");
    printWindow.document.close();
  }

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
      const response = await customFetch<{ success: boolean; archived?: boolean }>("/api/safety-talk-post-test/agendas/" + selectedAgenda.id, { method: "DELETE", responseType: "json", credentials: "include" });
      setAgendas(current => current.filter(item => item.id !== selectedAgenda.id));
      setSelectedAgendaId("");
      setDeleteConfirmOpen(false);
      toast({
        title: response.archived ? "Materi berhasil diarsipkan" : "Materi berhasil dihapus",
        description: response.archived ? "Materi disembunyikan dari daftar aktif. Riwayat dan nilai peserta tetap tersimpan." : "Agenda berhasil dihapus.",
        variant: "success",
      });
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
      setQuestionsSaved(false);
      setWizardStep(2);
      toast({ title: "Informasi agenda tersimpan", description: "Lanjutkan ke tahap penyusunan soal.", variant: "success" });
    } catch (error) {
      toast({ title: "Agenda gagal dibuat", description: safeErrorMessage(error, "Terjadi kesalahan. Silakan coba kembali."), variant: "destructive" });
    } finally { setSaving(false); }
  }

  function updateQuestion(index: number, update: Partial<Question>) {
    setQuestionsSaved(false);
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
      setQuestionsSaved(true);
      toast({ title: "Soal berhasil disimpan", description: questions.length + " soal tersimpan. Agenda siap dipublikasikan.", variant: "success" });
    } catch (error) {
      toast({ title: "Soal gagal disimpan", description: safeErrorMessage(error, "Periksa kembali isian soal."), variant: "destructive" });
    } finally { setSaving(false); }
  }

  async function importQuestions(file: File | undefined) {
    if (!file || !selectedAgendaId) return;
    setQuestionsSaved(false);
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
      setWizardOpen(false);
      setWizardStep(1);
      setQuestionsSaved(false);
      setTitle(""); setDescription(""); setSpeakerNik(""); setManualSpeakerNik("");
      setShowOtherSpeaker(false);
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
      const previous = await customFetch<{ participant: Result; answers: HistoryAnswer[] }>("/api/safety-talk-post-test/agendas/" + agendaId + "/my-result", { responseType: "json", credentials: "include" }).catch(() => null);
      if (previous) {
        setResult(previous.participant);
        setDetailAnswers(previous.answers);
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
      const saved = await customFetch<{ participant: Result; answers: HistoryAnswer[] }>("/api/safety-talk-post-test/agendas/" + testAgendaId + "/my-result", { responseType: "json", credentials: "include" });
      setDetailAnswers(saved.answers);
      setDetailTitle(testAgenda?.title ?? "Post Test Safety Talk");
      await loadMyHistory();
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

      {!isParticipantLink && <>
        <div className="rounded-xl border bg-white p-1.5 shadow-sm">
          <div className={`grid ${canManage ? "grid-cols-2" : "grid-cols-1"} gap-1.5`}>
            {canManage && <button type="button" onClick={() => setActiveListTab("agendas")} className={`rounded-lg px-3 py-3 text-sm font-semibold transition-colors ${activeListTab === "agendas" ? "bg-sky-700 text-white shadow-sm" : "text-slate-600 hover:bg-slate-50"}`}>Daftar Post Test <span className={`ml-1 rounded-full px-2 py-0.5 text-xs ${activeListTab === "agendas" ? "bg-white/20" : "bg-slate-100"}`}>{agendas.length}</span></button>}
            <button type="button" onClick={() => setActiveListTab("history")} className={`rounded-lg px-3 py-3 text-sm font-semibold transition-colors ${activeListTab === "history" ? "bg-sky-700 text-white shadow-sm" : "text-slate-600 hover:bg-slate-50"}`}>Riwayat Saya <span className={`ml-1 rounded-full px-2 py-0.5 text-xs ${activeListTab === "history" ? "bg-white/20" : "bg-slate-100"}`}>{myHistory.length}</span></button>
          </div>
        </div>
      </>}

      {!isParticipantLink && activeListTab === "history" && <section className="space-y-3 rounded-2xl border bg-white p-4 shadow-sm sm:p-5">
        <div className="flex items-center gap-2"><h2 className="text-lg font-semibold">Riwayat Post Test sebelumnya</h2><span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">{myHistory.length}</span></div>
        {historyLoading ? <p className="py-4 text-sm text-muted-foreground">Memuat riwayat...</p> : myHistory.length === 0 ? <p className="rounded-lg bg-slate-50 p-4 text-sm text-muted-foreground">Belum ada riwayat pengerjaan Post Test.</p> : <>
          <div className="hidden overflow-x-auto rounded-xl border md:block">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="bg-slate-50 text-xs text-muted-foreground"><tr><th className="px-3 py-3">No.</th><th className="px-3 py-3">Materi Safety Talk</th><th className="px-3 py-3">Tanggal / Shift</th><th className="px-3 py-3">Pembicara</th><th className="px-3 py-3">Nilai</th><th className="px-3 py-3">Durasi</th><th className="px-3 py-3">Waktu Submit</th><th className="px-3 py-3 text-right">Aksi</th></tr></thead>
              <tbody>{paginatedHistory.map((item,index) => <tr key={item.id} className="border-t align-middle">
                <td className="px-3 py-3 text-muted-foreground">{index + 1}</td>
                <td className="px-3 py-3"><p className="font-medium">{item.agenda?.title ?? "Materi Safety Talk"}</p><p className="mt-0.5 max-w-xs truncate text-xs text-muted-foreground">{item.agenda?.description || "Tanpa deskripsi"}</p></td>
                <td className="whitespace-nowrap px-3 py-3">{item.agenda ? formatDate(item.agenda.eventDate) : formatDate(item.submittedAt.slice(0,10))}<p className="text-xs text-muted-foreground">{item.agenda ? shiftLabel(item.agenda.shift) : "-"}</p></td>
                <td className="px-3 py-3">{item.agenda?.speakerName ?? "-"}</td>
                <td className="px-3 py-3 font-semibold tabular-nums">{Number(item.scorePercentage).toFixed(2)}</td>
                <td className="whitespace-nowrap px-3 py-3 tabular-nums">{formatDuration(item.durationSeconds)}</td>
                <td className="whitespace-nowrap px-3 py-3 text-xs">{new Date(item.submittedAt).toLocaleString("id-ID")}</td>
                <td className="px-3 py-3 text-right"><Button type="button" size="sm" variant="outline" onClick={() => { setDetailAnswers(item.answers); setDetailTitle((item.agenda?.title ?? "Materi Safety Talk") + " · Nilai " + Number(item.scorePercentage).toFixed(2)); setDetailOpen(true); }}>Detail Skor</Button></td>
              </tr>)}</tbody>
            </table>
          </div>
          <div className="space-y-2 md:hidden">{paginatedHistory.map((item,index) => <article key={item.id} className="rounded-lg border p-3"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="text-xs font-semibold text-sky-700">Riwayat #{(historyPage - 1) * historyPageSize + index + 1}</p><p className="break-words font-medium">{item.agenda?.title ?? "Materi Safety Talk"}</p><p className="text-xs text-muted-foreground">{item.agenda?.speakerName ?? "Pembicara tidak tersedia"}</p></div><p className="shrink-0 text-lg font-bold tabular-nums">{Number(item.scorePercentage).toFixed(2)}</p></div><div className="mt-2 grid grid-cols-2 gap-2 border-t pt-2 text-xs"><div><p className="text-muted-foreground">Tanggal / Shift</p><p className="font-medium">{item.agenda ? formatDate(item.agenda.eventDate) + " · " + shiftLabel(item.agenda.shift) : formatDate(item.submittedAt.slice(0,10))}</p></div><div><p className="text-muted-foreground">Durasi</p><p className="font-medium tabular-nums">{formatDuration(item.durationSeconds)}</p></div><div className="col-span-2"><p className="text-muted-foreground">Waktu Submit</p><p className="font-medium">{new Date(item.submittedAt).toLocaleString("id-ID")}</p></div></div><Button type="button" size="sm" variant="outline" className="mt-3 w-full" onClick={() => { setDetailAnswers(item.answers); setDetailTitle((item.agenda?.title ?? "Materi Safety Talk") + " · Nilai " + Number(item.scorePercentage).toFixed(2)); setDetailOpen(true); }}>Lihat Detail Skor</Button></article>)}</div>
          {historyPageCount > 1 && <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3"><p className="text-xs text-muted-foreground">Menampilkan {(historyPage - 1) * historyPageSize + 1}–{Math.min(historyPage * historyPageSize, myHistory.length)} dari {myHistory.length} riwayat</p><div className="flex items-center gap-2"><Button type="button" size="sm" variant="outline" disabled={historyPage === 1} onClick={() => setHistoryPage(page => Math.max(1, page - 1))}>Sebelumnya</Button><span className="text-sm tabular-nums">Halaman {historyPage} / {historyPageCount}</span><Button type="button" size="sm" variant="outline" disabled={historyPage === historyPageCount} onClick={() => setHistoryPage(page => Math.min(historyPageCount, page + 1))}>Berikutnya</Button></div></div>}
        </>}
      </section>}

      {canManage && !isParticipantLink && activeListTab === "agendas" && <section className="space-y-4 rounded-2xl border bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="text-lg font-semibold">Daftar Post Test Safety Talk</h2><p className="text-sm text-muted-foreground">Kelola agenda dan Post Test dari daftar berikut.</p></div>
          <Button type="button" onClick={() => { setTitle(""); setDescription(""); setSpeakerNik(""); setManualSpeakerNik(""); setEventDate(new Date().toLocaleDateString("en-CA")); setShift("DAY"); setSelectedAgendaId(""); setQuestions([emptyQuestion(),emptyQuestion(),emptyQuestion(),emptyQuestion(),emptyQuestion()]); setWizardStep(1); setWizardOpen(true); }}><Plus className="mr-2 h-4 w-4" />Buat Agenda Safety Talk</Button>
        </div>
        {loading ? <p className="py-6 text-center text-sm text-muted-foreground">Memuat agenda...</p> : agendas.length === 0 ? <p className="rounded-lg bg-slate-50 p-6 text-center text-sm text-muted-foreground">Belum ada agenda Post Test.</p> : <div className="space-y-3"><div className="hidden md:block overflow-x-auto rounded-xl border"><table className="w-full min-w-[980px] text-left text-sm">
          <thead className="bg-slate-50 text-xs text-muted-foreground"><tr><th className="px-3 py-3">No.</th><th className="px-3 py-3">Materi Safety Talk</th><th className="px-3 py-3">Tanggal / Shift</th><th className="px-3 py-3">Pembicara</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Dibuat Oleh</th><th className="px-3 py-3 text-right">Aksi</th></tr></thead>
          <tbody>{paginatedAgendas.map((agenda,index) => <Fragment key={agenda.id}><tr className="border-t">
            <td className="w-10 px-3 py-3 text-muted-foreground">{(agendaPage - 1) * agendaPageSize + index + 1}</td>
            <td className="px-3 py-3"><p className="font-medium">{agenda.title}</p><p className="mt-0.5 max-w-sm truncate text-xs text-muted-foreground">{agenda.description || "Tanpa deskripsi"}</p></td>
            <td className="px-3 py-3 whitespace-nowrap">{formatDate(agenda.eventDate)}<p className="text-xs text-muted-foreground">{shiftLabel(agenda.shift)}</p></td>
            <td className="px-3 py-3">{agenda.speakerName}</td>
            <td className="px-3 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${agenda.status === "PUBLISHED" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>{agenda.status === "PUBLISHED" ? "Published" : "Draft"}</span></td><td className="px-3 py-3 text-sm">{agenda.createdByName || "-"}</td>
            <td className="px-3 py-3"><div className="flex items-center justify-end gap-2">
              <Button type="button" size="sm" className="bg-sky-700 text-white hover:bg-sky-800" disabled={agenda.status === "PUBLISHED"} onClick={() => { setSelectedAgendaId(agenda.id); setWizardStep(2); setWizardOpen(true); }}> {agenda.status === "PUBLISHED" ? "Soal Terkunci" : "Tambah/Edit Soal"} </Button>
              <button type="button" aria-label="Menu aksi agenda" aria-expanded={agendaMenuId === agenda.id} onClick={() => setAgendaMenuId(current => current === agenda.id ? "" : agenda.id)} className="h-9 w-9 shrink-0 rounded-md border text-lg hover:bg-slate-50">⋯</button>
            </div></td>
          </tr>{agendaMenuId === agenda.id && <tr className="border-t bg-slate-50"><td colSpan={6} className="px-3 py-3"><div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => { setSelectedAgendaId(agenda.id); setAgendaDetailOpen(true); setAgendaMenuId(""); }}>Detail / Hasil</Button>
            {agenda.status === "DRAFT" && <Button size="sm" variant="outline" onClick={() => { setSelectedAgendaId(agenda.id); setAgendaEditOpen(true); setAgendaMenuId(""); }}>Edit Agenda</Button>}
            
            {agenda.status === "PUBLISHED" && <><Button size="sm" variant="outline" onClick={() => { setQrAgenda(agenda); setAgendaMenuId(""); }}>Lihat QR Code</Button><Button size="sm" variant="outline" onClick={() => { void navigator.clipboard.writeText(participantUrl(agenda)); toast({title:"Link berhasil disalin",variant:"success"}); setAgendaMenuId(""); }}>Salin Link Peserta</Button></>}
            {isAdmin && <Button size="sm" variant="outline" className="text-red-600" onClick={() => { setSelectedAgendaId(agenda.id); setDeleteConfirmOpen(true); setAgendaMenuId(""); }}>Hapus Agenda</Button>}
            <Button size="sm" variant="ghost" onClick={() => setAgendaMenuId("")}>Tutup</Button>
          </div></td></tr>}</Fragment>)}</tbody></table></div>
          <div className="space-y-3 md:hidden">{paginatedAgendas.map((agenda,index) => <article key={agenda.id} className="rounded-xl border bg-white p-3 shadow-sm"><div className="mb-2 flex items-start justify-between gap-2"><div className="min-w-0"><p className="text-xs text-muted-foreground">No. {(agendaPage - 1) * agendaPageSize + index + 1}</p><h3 className="mt-0.5 break-words font-semibold leading-snug">{agenda.title}</h3><p className="mt-1 break-words text-xs text-muted-foreground">{agenda.description || "Tanpa deskripsi"}</p></div><span className={`shrink-0 rounded-full px-2 py-1 text-xs font-semibold ${agenda.status === "PUBLISHED" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>{agenda.status === "PUBLISHED" ? "Published" : "Draft"}</span></div><div className="grid grid-cols-2 gap-x-3 gap-y-2 border-t py-3 text-sm"><div className="min-w-0"><p className="text-xs text-muted-foreground">Tanggal / Shift</p><p className="font-medium">{formatDate(agenda.eventDate)}</p><p className="text-xs text-muted-foreground">{shiftLabel(agenda.shift)}</p></div><div className="min-w-0"><p className="text-xs text-muted-foreground">Pembicara</p><p className="break-words font-medium">{agenda.speakerName}</p></div><div className="col-span-2 min-w-0"><p className="text-xs text-muted-foreground">Dibuat Oleh</p><p className="break-words font-medium">{agenda.createdByName || "-"}</p></div></div><div className="flex items-center gap-2 border-t pt-3"><Button type="button" size="sm" className="min-w-0 flex-1 bg-sky-700 text-white hover:bg-sky-800" disabled={agenda.status === "PUBLISHED"} onClick={() => { setSelectedAgendaId(agenda.id); setWizardStep(2); setWizardOpen(true); }}>{agenda.status === "PUBLISHED" ? "Soal Terkunci" : "Tambah/Edit Soal"}</Button><button type="button" aria-label="Menu aksi agenda" aria-expanded={agendaMenuId === agenda.id} onClick={() => setAgendaMenuId(current => current === agenda.id ? "" : agenda.id)} className="h-9 w-10 shrink-0 rounded-md border text-lg hover:bg-slate-50">⋯</button></div>{agendaMenuId === agenda.id && <div className="mt-2 flex flex-wrap gap-2 border-t pt-3"><Button size="sm" variant="outline" onClick={() => { setSelectedAgendaId(agenda.id); setAgendaDetailOpen(true); setAgendaMenuId(""); }}>Detail / Hasil</Button>{agenda.status === "DRAFT" && <Button size="sm" variant="outline" onClick={() => { setSelectedAgendaId(agenda.id); setAgendaEditOpen(true); setAgendaMenuId(""); }}>Edit Agenda</Button>}{agenda.status === "PUBLISHED" && <><Button size="sm" variant="outline" onClick={() => { setQrAgenda(agenda); setAgendaMenuId(""); }}>Lihat QR Code</Button><Button size="sm" variant="outline" onClick={() => { void navigator.clipboard.writeText(participantUrl(agenda)); toast({title:"Link berhasil disalin",variant:"success"}); setAgendaMenuId(""); }}>Salin Link Peserta</Button></>}{isAdmin && <Button size="sm" variant="outline" className="text-red-600" onClick={() => { setSelectedAgendaId(agenda.id); setDeleteConfirmOpen(true); setAgendaMenuId(""); }}>Hapus Agenda</Button>}<Button size="sm" variant="ghost" onClick={() => setAgendaMenuId("")}>Tutup</Button></div>}</article>)}</div>
          {agendaPageCount > 1 && <div className="flex flex-wrap items-center justify-between gap-3 border-t px-3 py-3"><p className="text-xs text-muted-foreground">Menampilkan {(agendaPage - 1) * agendaPageSize + 1}–{Math.min(agendaPage * agendaPageSize, agendas.length)} dari {agendas.length} agenda</p><div className="flex items-center gap-2"><Button type="button" size="sm" variant="outline" disabled={agendaPage === 1} onClick={() => { setAgendaPage(page => Math.max(1, page - 1)); setAgendaMenuId(""); }}>Sebelumnya</Button><span className="text-sm tabular-nums">Halaman {agendaPage} / {agendaPageCount}</span><Button type="button" size="sm" variant="outline" disabled={agendaPage === agendaPageCount} onClick={() => { setAgendaPage(page => Math.min(agendaPageCount, page + 1)); setAgendaMenuId(""); }}>Berikutnya</Button></div></div>}
        </div>}
      </section>}

      {wizardOpen && canManage && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 sm:p-5" role="dialog" aria-modal="true" aria-labelledby="safety-talk-wizard-title">
        <div className="flex max-h-[94dvh] w-full max-w-5xl flex-col overflow-hidden rounded-xl bg-white text-[13px] shadow-2xl sm:rounded-2xl sm:text-sm">
          <div className="flex items-center justify-between border-b px-3 py-2.5 sm:px-6 sm:py-3"><div><p className="text-xs font-semibold uppercase tracking-wider text-sky-700">Safety Talk &amp; Post Test</p><h2 id="safety-talk-wizard-title" className="mt-0.5 text-base font-bold leading-tight sm:text-lg">{wizardStep === 1 ? "Buat Agenda Safety Talk" : "Susun Soal dan Jawaban"}</h2><p className="mt-0.5 text-[11px] text-muted-foreground sm:text-xs">Tahap {wizardStep} dari 2</p></div><button type="button" onClick={() => { setWizardOpen(false); setWizardStep(1); }} className="rounded-lg p-2 text-xl text-slate-500 hover:bg-slate-100" aria-label="Tutup">×</button></div>
          <div className="grid grid-cols-2 gap-2 px-3 pt-2.5 sm:px-6 sm:pt-3"><div aria-current={wizardStep === 1 ? "step" : undefined} className={`flex min-w-0 items-center gap-1.5 rounded-lg px-2 py-2 text-[11px] font-semibold leading-tight sm:gap-2 sm:px-3 sm:text-sm ${wizardStep === 2 ? "bg-emerald-100 text-emerald-800" : "bg-sky-700 text-white"}`}><span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs ${wizardStep === 2 ? "bg-emerald-600 text-white" : "bg-white/20 text-white"}`}>{wizardStep === 2 ? "✓" : "1"}</span><span>Informasi Agenda</span>{wizardStep === 2 && <span className="ml-auto text-xs">Selesai</span>}</div><div aria-current={wizardStep === 2 ? "step" : undefined} aria-disabled={wizardStep === 1} className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold ${wizardStep === 2 ? "bg-sky-700 text-white" : "bg-slate-100 text-slate-400"}`}><span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs ${wizardStep === 2 ? "bg-white/20 text-white" : "bg-slate-200 text-slate-400"}`}>2</span><span>Soal &amp; Jawaban</span>{wizardStep === 1 && <span className="ml-auto text-xs">Belum aktif</span>}</div></div>
          <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3 sm:px-6 sm:py-4">
            {wizardStep === 1 ? <form id="agenda-wizard-form" onSubmit={createAgenda} className="space-y-4">
              <label className="block space-y-1 text-sm font-medium">Judul materi Safety Talk<Input value={title} onChange={event => setTitle(event.target.value)} required maxLength={200} placeholder="Contoh: Safety Talk Defensive Driving" /></label>
              <label className="block space-y-1 text-sm font-medium">Deskripsi Materi<textarea className="min-h-24 w-full rounded-lg border p-3 text-sm" value={description} onChange={event => setDescription(event.target.value)} placeholder="Ringkasan materi (opsional)" /></label>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block space-y-1 text-sm font-medium sm:col-span-2">Pembicara (PIC SAP)<select className="h-10 w-full rounded-md border bg-background px-3" value={speakerNik} onChange={event => { setSpeakerNik(event.target.value); setManualSpeakerNik(""); }} required><option value="">Pilih nama pembicara - NIK</option>{speakers.map(speaker => <option key={speaker.nik} value={speaker.nik}>{speaker.name} - {speaker.nik}</option>)}</select></label>
                <div className="sm:col-span-2"><button type="button" className="text-sm font-medium text-sky-700 hover:underline" onClick={() => setShowOtherSpeaker(current => !current)}>{showOtherSpeaker ? "Tutup Pembicara Lain" : "Tambah Pembicara Lain"}</button>{showOtherSpeaker && <div className="mt-2 space-y-2"><label className="block text-sm font-medium" htmlFor="speaker-nik-manual">NIK pembicara lain</label><div className="flex gap-2"><Input id="speaker-nik-manual" value={manualSpeakerNik} onChange={event => setManualSpeakerNik(event.target.value)} onBlur={() => { if (manualSpeakerNik.trim()) void lookupSpeakerByNik(); }} placeholder="Masukkan NIK karyawan" /><Button type="button" variant="outline" disabled={speakerLookupLoading || !manualSpeakerNik.trim()} onClick={() => void lookupSpeakerByNik()}>{speakerLookupLoading ? "Mencari..." : "Cari NIK"}</Button></div><p className="text-xs text-muted-foreground">Nama dan jabatan diambil otomatis dari data karyawan.</p></div>}</div>
                <label className="block space-y-1 text-sm font-medium">Tanggal Kegiatan<Input type="date" value={eventDate} onChange={event => setEventDate(event.target.value)} required /></label>
                <label className="block space-y-1 text-sm font-medium">Shift<select className="h-10 w-full rounded-md border bg-background px-3" value={shift} onChange={event => setShift(event.target.value as Agenda["shift"])}><option value="DAY">Shift 1</option><option value="MOBILE">Tim Mobile</option><option value="NIGHT">Shift 2</option></select></label>
              </div>
            </form> : <div className="space-y-4">
              <div className="rounded-lg bg-slate-50 p-3"><p className="font-semibold">{selectedAgenda?.title || title}</p><p className="text-xs text-muted-foreground">{selectedAgenda ? formatDate(selectedAgenda.eventDate) + " · " + shiftLabel(selectedAgenda.shift) : formatDate(eventDate) + " · " + shiftLabel(shift)}</p></div>
              <div className="flex flex-wrap items-center gap-2"><Button type="button" variant="outline" onClick={downloadTemplate}><Download className="mr-2 h-4 w-4" />Template Excel</Button><label className={`inline-flex h-10 items-center rounded-md border px-4 text-sm font-medium ${saving ? "pointer-events-none opacity-60" : "cursor-pointer hover:bg-slate-50"}`}><Upload className="mr-2 h-4 w-4" />{uploadProgress !== null ? "Mengupload..." : "Upload soal Excel"}<input type="file" accept=".xlsx" disabled={saving} className="hidden" onChange={event => { void importQuestions(event.target.files?.[0]); event.target.value = ""; }} /></label><Button type="button" variant="outline" onClick={() => setQuestions(current => [...current, emptyQuestion()])}><Plus className="mr-2 h-4 w-4" />Tambah Soal</Button><span className="ml-auto text-sm font-semibold">{questions.length} soal</span></div>
              {uploadProgress !== null && <div className="space-y-2 rounded-lg border border-sky-100 bg-sky-50 p-3"><div className="flex justify-between text-sm"><span>Mengunggah dan memproses Excel</span><strong>{uploadProgress}%</strong></div><Progress value={uploadProgress} className="h-2" /></div>}
              {questions.map((question,index) => <div key={index} className="min-w-0 space-y-2.5 rounded-lg border p-2.5 sm:space-y-3 sm:rounded-xl sm:p-4"><div className="flex items-center justify-between"><h3 className="font-semibold">Soal {index+1}</h3>{questions.length>5 && <Button type="button" size="sm" variant="ghost" onClick={() => setQuestions(current => current.filter((_,i) => i!==index))}><X className="mr-1 h-4 w-4" />Hapus</Button>}</div><textarea rows={2} className="min-h-14 w-full resize-y rounded-md border border-slate-300 px-3 py-2 text-[13px] leading-5 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-200 sm:text-sm" placeholder="Tulis pertanyaan..." value={question.questionText} onChange={event => updateQuestion(index,{questionText:event.target.value})}/><div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2">{question.options.map(option => <label key={option.key} className="flex min-w-0 items-start gap-2"><span className="w-5 shrink-0 pt-2 text-xs font-bold text-slate-600">{option.key}.</span><textarea rows={2} value={option.text} placeholder={`Teks pilihan ${option.key}`} className="min-h-10 min-w-0 flex-1 resize-y overflow-hidden rounded-md border border-slate-300 px-2.5 py-2 text-[13px] leading-5 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-200 sm:text-sm" onChange={event => updateQuestion(index,{options:question.options.map(item => item.key===option.key?{...item,text:event.target.value}:item)})}/></label>)}</div><div className="grid min-w-0 grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3"><div><p className="mb-2 text-sm font-medium">Kunci Jawaban</p><div className="grid grid-cols-4 gap-2">{question.options.map(option => <button key={option.key} type="button" onClick={() => updateQuestion(index,{correctOptionKey:option.key})} className={`h-10 rounded-lg border text-sm font-semibold ${question.correctOptionKey===option.key?"border-sky-700 bg-sky-700 text-white":"bg-white hover:bg-slate-50"}`}>{option.key}</button>)}</div></div><label className="block space-y-1 text-sm font-medium">Bobot Nilai<Input type="number" min="0.01" step="0.01" placeholder="20" className="placeholder:text-slate-300" value={question.weight} onChange={event => updateQuestion(index,{weight:event.target.value===""?"":Number(event.target.value)})}/></label></div></div>)}
              <p className="text-xs text-muted-foreground">Minimal 5 soal. Pastikan setiap pertanyaan, pilihan jawaban, kunci, dan bobot sudah terisi.</p>
            </div>}
          </div>
          <div className="flex flex-wrap justify-between gap-2 border-t bg-slate-50 px-3 py-2.5 sm:px-6 sm:py-3"><Button type="button" variant="outline" onClick={() => wizardStep === 1 ? setWizardOpen(false) : setWizardStep(1)}>{wizardStep === 1 ? "Batal" : "Kembali"}</Button>{wizardStep === 1 ? <Button type="submit" form="agenda-wizard-form" disabled={saving || !title.trim() || !speakerNik}>Lanjut ke Soal <span className="ml-2">→</span></Button> : <div className="flex flex-wrap items-center gap-2">{!questionsSaved ? <Button type="button" onClick={() => void saveQuestions()} disabled={saving || questions.length < 5}>{saving ? "Menyimpan..." : "Submit Soal"}</Button> : <><span className="mr-1 text-sm font-medium text-emerald-700">✓ Soal tersimpan</span><Button type="button" className="bg-emerald-600 text-white hover:bg-emerald-700" onClick={() => setPublishConfirmOpen(true)} disabled={saving}>Publish Agenda</Button></>}</div>}</div>
        </div>
      </div>}

      {qrAgenda && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3" onClick={() => setQrAgenda(null)}><div role="dialog" aria-modal="true" aria-label="QR Code Post Test" className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl" onClick={event => event.stopPropagation()}><div className="flex items-start justify-between gap-3"><div className="min-w-0"><h2 className="text-lg font-semibold">QR Code Post Test</h2><p className="mt-1 break-words text-sm text-muted-foreground">{qrAgenda.title}</p><p className="text-xs text-muted-foreground">{formatDate(qrAgenda.eventDate)} · {shiftLabel(qrAgenda.shift)}</p></div><Button type="button" size="sm" variant="outline" onClick={() => setQrAgenda(null)}>Tutup</Button></div><div className="mx-auto my-4 flex max-w-[280px] items-center justify-center rounded-xl border bg-white p-3"><div className="relative w-full"><img src={qrImageUrl(qrAgenda)} alt={"QR Code Post Test " + qrAgenda.title} className="h-auto w-full" /><div className="absolute left-1/2 top-1/2 flex h-[15%] w-[15%] -translate-x-1/2 -translate-y-1/2 items-center justify-center"><img src={logoMVM} alt="Logo Minergo" className="h-full w-full object-contain" /></div></div></div><p className="text-center text-xs text-muted-foreground">Peserta scan untuk membuka agenda Post Test. Login diperlukan jika belum masuk.</p><div className="mt-4 grid grid-cols-2 gap-2"><Button type="button" variant="outline" onClick={() => { void navigator.clipboard.writeText(participantUrl(qrAgenda)); toast({title:"Link berhasil disalin",variant:"success"}); }}>Salin Link</Button><Button type="button" onClick={() => printAgendaQr(qrAgenda)}>Cetak QR</Button></div><Button type="button" variant="link" className="mt-2 h-auto w-full text-sm text-sky-700" onClick={() => { void downloadAgendaQr(qrAgenda); }}>Download QR PNG</Button></div></div>}

      {agendaEditOpen && selectedAgenda && <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-3"><div className="w-full max-w-2xl rounded-2xl bg-white p-5 shadow-xl"><div className="mb-4 flex justify-between"><h2 className="text-lg font-semibold">Edit Agenda</h2><button type="button" onClick={() => setAgendaEditOpen(false)} className="text-xl">×</button></div><div className="space-y-3"><label className="block space-y-1 text-sm font-medium">Judul<Input value={editTitle} onChange={event=>setEditTitle(event.target.value)} /></label><label className="block space-y-1 text-sm font-medium">Deskripsi<textarea className="min-h-20 w-full rounded-lg border p-3" value={editDescription} onChange={event=>setEditDescription(event.target.value)}/></label><label className="block space-y-1 text-sm font-medium">Pembicara<select className="h-10 w-full rounded-md border bg-background px-3" value={editSpeakerNik} onChange={event=>setEditSpeakerNik(event.target.value)}><option value="">Pilih pembicara</option>{speakers.map(s=><option key={s.nik} value={s.nik}>{s.name} - {s.nik}</option>)}</select></label><div className="grid gap-3 sm:grid-cols-2"><label className="block space-y-1 text-sm font-medium">Tanggal<Input type="date" value={editEventDate} onChange={event=>setEditEventDate(event.target.value)}/></label><label className="block space-y-1 text-sm font-medium">Shift<select className="h-10 w-full rounded-md border bg-background px-3" value={editShift} onChange={event=>setEditShift(event.target.value as Agenda["shift"])}><option value="DAY">Shift 1</option><option value="MOBILE">Tim Mobile</option><option value="NIGHT">Shift 2</option></select></label></div></div><div className="mt-5 flex justify-end gap-2"><Button variant="outline" onClick={()=>setAgendaEditOpen(false)}>Batal</Button><Button disabled={saving || !editTitle.trim() || !editSpeakerNik} onClick={async()=>{await updateAgenda();setAgendaEditOpen(false);}}>Simpan</Button></div></div></div>}

      {agendaDetailOpen && selectedAgenda && <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-1.5 sm:p-3"><div className="flex max-h-[96dvh] w-full max-w-6xl flex-col overflow-hidden rounded-xl bg-white p-3 shadow-xl sm:rounded-2xl sm:p-5"><div className="mb-3 flex shrink-0 items-start justify-between gap-3"><div className="min-w-0"><h2 className="break-words text-base font-semibold sm:text-lg">{selectedAgenda.title}</h2><p className="mt-1 text-xs text-muted-foreground sm:text-sm">{formatDate(selectedAgenda.eventDate)} · {shiftLabel(selectedAgenda.shift)} · {selectedAgenda.speakerName}</p></div><Button size="sm" variant="outline" onClick={()=>setAgendaDetailOpen(false)}>Tutup</Button></div>{selectedAgenda.status === "PUBLISHED" ? <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto"><div className="flex shrink-0 flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">Hasil Peserta</h3><Button size="sm" variant="outline" onClick={async()=>{try{const blob=await customFetch<Blob>("/api/safety-talk-post-test/agendas/"+selectedAgenda.id+"/export",{responseType:"blob",credentials:"include"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="Post_Test_"+selectedAgenda.title.replace(/[^a-zA-Z0-9_-]/g,"_")+".xlsx";a.click();URL.revokeObjectURL(url);}catch(error){toast({title:"Export gagal",description:safeErrorMessage(error,"Terjadi kesalahan"),variant:"destructive"});}}}><FileSpreadsheet className="mr-2 h-4 w-4"/>Export Excel</Button></div>{agendaReportLoading?<p>Memuat hasil...</p>:!agendaReport?.participants.length?<p className="text-sm text-muted-foreground">Belum ada peserta.</p>:<><div className="hidden md:block overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b text-xs text-muted-foreground"><th className="p-2">Rank</th><th className="p-2">Nama / NIK</th><th className="p-2">Jabatan</th><th className="p-2">Nilai</th><th className="p-2">Waktu Submit</th><th className="p-2">Durasi</th><th className="p-2 text-right">Detail</th></tr></thead><tbody>{paginatedParticipants.map((p,i)=><tr key={p.id} className="border-b"><td className="p-2 font-semibold">{(resultPage - 1) * resultPageSize + i + 1}</td><td className="p-2">{p.participantName}<p className="text-xs text-muted-foreground">{p.nik}</p></td><td className="p-2">{p.jabatan}</td><td className="p-2 font-semibold tabular-nums">{Number(p.scorePercentage).toFixed(2)}</td><td className="p-2 text-xs">{new Date(p.submittedAt).toLocaleString("id-ID")}</td><td className="p-2 tabular-nums">{formatDuration(p.durationSeconds)}</td><td className="p-2 text-right"><Button type="button" size="sm" variant="outline" onClick={() => { setDetailAnswers((agendaReport?.answers ?? []).filter(answer => answer.participantId === p.id)); setDetailTitle(p.participantName + " · Nilai " + Number(p.scorePercentage).toFixed(2)); setDetailOpen(true); }}>Detail Skor</Button></td></tr>)}</tbody></table></div><div className="space-y-2 md:hidden">{paginatedParticipants.map((p,i)=><article key={p.id} className="rounded-lg border p-3"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="text-xs font-semibold text-sky-700">Peringkat {(resultPage - 1) * resultPageSize + i + 1}</p><p className="break-words text-sm font-semibold">{p.participantName}</p><p className="text-xs text-muted-foreground">{p.nik}</p></div><div className="shrink-0 text-right"><p className="text-base font-bold tabular-nums">{Number(p.scorePercentage).toFixed(2)}</p><p className="text-[11px] text-muted-foreground">Nilai</p></div></div><p className="mt-2 break-words text-xs text-slate-700">{p.jabatan}</p><div className="mt-2 grid grid-cols-2 gap-2 border-t pt-2 text-xs"><div><p className="text-muted-foreground">Durasi</p><p className="font-medium tabular-nums">{formatDuration(p.durationSeconds)}</p></div><div><p className="text-muted-foreground">Waktu Submit</p><p className="font-medium">{new Date(p.submittedAt).toLocaleString("id-ID")}</p></div></div><div className="mt-3 border-t pt-2"><Button type="button" size="sm" variant="outline" block onClick={() => { setDetailAnswers((agendaReport?.answers ?? []).filter(answer => answer.participantId === p.id)); setDetailTitle(p.participantName + " · Nilai " + Number(p.scorePercentage).toFixed(2)); setDetailOpen(true); }}>Lihat Detail Skor</Button></div></article>)}</div>{resultPageCount > 1 && <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t pt-3"><p className="text-xs text-muted-foreground">Menampilkan {(resultPage - 1) * resultPageSize + 1}–{Math.min(resultPage * resultPageSize, rankedParticipants.length)} dari {rankedParticipants.length} peserta</p><div className="flex items-center gap-2"><Button type="button" size="sm" variant="outline" disabled={resultPage === 1} onClick={() => setResultPage(page => Math.max(1, page - 1))}>Sebelumnya</Button><span className="text-xs tabular-nums">Halaman {resultPage}/{resultPageCount}</span><Button type="button" size="sm" variant="outline" disabled={resultPage === resultPageCount} onClick={() => setResultPage(page => Math.min(resultPageCount, page + 1))}>Berikutnya</Button></div></div>}</>}</div>:<div className="space-y-2"><p className="text-sm text-muted-foreground">Agenda masih Draft.</p><Button onClick={()=>{setAgendaDetailOpen(false);setWizardStep(2);setWizardOpen(true);}}>Kelola Soal</Button></div>}</div></div>}
      {!canManage && !isParticipantLink && <section className="space-y-3 rounded-2xl border bg-white p-4 shadow-sm sm:p-5"><div><h2 className="text-lg font-semibold">Agenda Post Test tersedia</h2><p className="text-sm text-muted-foreground">Pilih agenda untuk mulai mengerjakan. Setiap akun hanya dapat mengirim jawaban satu kali.</p></div>{loading ? <p className="text-sm">Memuat agenda...</p> : todayAgendas.length === 0 ? <p className="rounded-lg bg-slate-50 p-4 text-sm text-muted-foreground">Tidak ada Post Test Safety Talk yang dijadwalkan hari ini ({formatDate(todayDate)}).</p> : todayAgendas.map(agenda => { const completed = historyByAgenda.get(agenda.id); return <div key={agenda.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4"><div><p className="font-medium">{agenda.title}</p><p className="text-xs text-muted-foreground">{formatDate(agenda.eventDate)} · {shiftLabel(agenda.shift)} · {agenda.speakerName}</p>{completed && <p className="mt-1 text-xs font-medium text-emerald-700">Sudah mengisi · Nilai {Number(completed.scorePercentage).toFixed(2)}</p>}</div>{completed ? <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">Selesai</span> : <Button type="button" onClick={() => void openTest(agenda.id)}>Buka Post Test</Button>}</div>; })}</section>}


      {detailOpen && <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-3" onClick={() => setDetailOpen(false)}><div role="dialog" aria-modal="true" aria-label="Detail skor Post Test" className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl" onClick={event => event.stopPropagation()}><div className="flex items-start justify-between gap-3 border-b p-4"><div><h2 className="text-lg font-semibold">Detail Skor Post Test</h2><p className="mt-1 text-sm text-muted-foreground">{detailTitle}</p></div><Button type="button" size="sm" variant="outline" onClick={() => setDetailOpen(false)}>Tutup</Button></div><div className="space-y-3 overflow-y-auto p-4">{detailAnswers.map((answer,index) => { const selected = answer.optionsSnapshot.find(option => option.key === answer.selectedOptionKey); const correct = answer.optionsSnapshot.find(option => option.key === answer.correctOptionKeySnapshot); return <article key={answer.id} className="rounded-xl border p-3 text-sm"><div className="flex items-start justify-between gap-2"><p className="font-semibold">{index+1}. {answer.questionTextSnapshot}</p><span className={answer.isCorrect ? "shrink-0 rounded-full bg-emerald-100 px-2 py-1 text-xs font-semibold text-emerald-800" : "shrink-0 rounded-full bg-red-100 px-2 py-1 text-xs font-semibold text-red-800"}>{answer.isCorrect ? "Benar" : "Salah"}</span></div><p className={answer.isCorrect ? "mt-2 text-emerald-700" : "mt-2 text-red-700"}>Jawaban Anda: {selected?.key ?? "-"} · {selected?.text ?? "-"}</p>{!answer.isCorrect && <p className="mt-1 font-medium text-emerald-700">Jawaban benar: {correct?.key ?? "-"} · {correct?.text ?? "-"}</p>}<p className="mt-2 text-xs text-muted-foreground">Bobot: {answer.weightSnapshot} · Nilai diperoleh: {answer.awardedWeight}</p></article>; })}</div></div></div>}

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
          <AlertDialogHeader><AlertDialogTitle>Hapus agenda Safety Talk?</AlertDialogTitle><AlertDialogDescription>Agenda "{selectedAgenda?.title}" akan dihapus dari daftar. Jika sudah memiliki peserta, sistem akan mengarsipkannya agar riwayat dan nilai peserta tetap tersimpan. Jika belum ada peserta, agenda akan dihapus permanen.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel disabled={saving}>Batal</AlertDialogCancel><AlertDialogAction disabled={saving} onClick={event => { event.preventDefault(); void deleteAgenda(); }}>{saving ? "Menghapus..." : "Ya, hapus materi"}</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {testAgendaId && <section className="space-y-3 rounded-2xl border bg-white p-4 shadow-sm sm:p-5"><div className="flex items-center justify-between"><h2 className="text-lg font-semibold">Post Test Safety Talk</h2><Button type="button" variant="ghost" size="sm" onClick={() => { setTestAgendaId(""); setTestAgenda(null); setResult(null); setStartedAt(null); setTestStarted(false); }}><X className="mr-1 h-4 w-4" />Tutup</Button></div>{testLoading ? <p className="text-sm">Memuat materi dan soal...</p> : result ? <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5"><p className="font-semibold text-emerald-900">Post Test telah dikirim</p><p className="mt-2 text-4xl font-bold text-emerald-800">{Number(result.scorePercentage).toFixed(2)}</p><p className="text-sm text-emerald-800">Nilai akhir · {result.earnedWeight} dari {result.totalWeight} bobot</p><button type="button" className="mt-3 text-sm font-semibold text-sky-700 underline underline-offset-4" onClick={() => { setDetailTitle(testAgenda?.title ?? "Post Test Safety Talk"); setDetailOpen(true); }}>Lihat Detail Skor</button><div className="mt-3 grid gap-2 text-xs text-emerald-800 sm:grid-cols-2"><p>Durasi pengerjaan: <strong>{formatDuration(result.durationSeconds)}</strong></p><p>Waktu submit: <strong>{new Date(result.submittedAt).toLocaleString("id-ID")}</strong></p></div></div> : !testStarted ? <div className="space-y-4 rounded-xl border bg-slate-50 p-4"><div><p className="text-lg font-semibold">{testAgenda?.title ?? "Materi Safety Talk"}</p><p className="mt-1 text-sm text-muted-foreground">{testAgenda ? formatDate(testAgenda.eventDate) : ""} · {testAgenda?.shift === "DAY" ? "Shift 1" : testAgenda?.shift === "MOBILE" ? "Tim Mobile" : "Shift 2"} · Pembicara: {testAgenda?.speakerName}</p></div><p className="text-sm text-muted-foreground">Pastikan Anda siap sebelum memulai. Timer akan berjalan setelah tombol di bawah ditekan. Setiap akun hanya dapat mengirim jawaban satu kali.</p><Button type="button" className="w-full" onClick={() => void startTest()} disabled={testLoading}>Isi Post Test</Button></div> : <><div className="flex items-center justify-between rounded-lg border bg-sky-50 px-3 py-2 text-sm"><span className="font-medium text-sky-900">Waktu pengerjaan</span><span className="font-bold tabular-nums text-sky-900">{formatDuration(elapsedSeconds)}</span></div><div className="space-y-4">{participantQuestions.map((question, index) => <div key={question.id} className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/40 p-3 sm:p-4"><p className="font-medium">{index + 1}. {question.questionText}</p>{question.options.map(option => <label key={option.key} className={`flex cursor-pointer items-center gap-3 rounded-md border p-3 text-sm ${participantAnswers[question.id] === option.key ? "border-sky-400 bg-sky-50" : ""}`}><input type="radio" name={question.id} checked={participantAnswers[question.id] === option.key} onChange={() => setParticipantAnswers(current => ({ ...current, [question.id]: option.key }))} />{option.key}. {option.text}</label>)}</div>)}</div><Button type="button" className="w-full" disabled={testLoading || participantQuestions.some(question => !participantAnswers[question.id])} onClick={() => void submitTest()}>Kirim jawaban</Button></>}</section>}
    </div>
  );
}
