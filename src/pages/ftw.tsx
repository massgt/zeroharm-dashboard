import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { customFetch } from "@/api-client/custom-fetch";
import { useAuth } from "@/auth/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";

type Option = { id: string; optionLabel: string; optionValue: string; score: number; requiresNote: boolean };
type Question = { id: string; sequenceNo: number; questionText: string; answerType: "BOOLEAN" | "SINGLE_CHOICE" | "MULTIPLE_CHOICE" | "TEXT" | "NUMBER"; isRequired: boolean; helpText?: string | null; description?: string | null; options: Option[] };
type Questionnaire = { id: string; title: string; description?: string | null; category: string; questions: Question[] };
type Answer = { answerBoolean?: boolean; answerText?: string; answerNumber?: number; selectedOptionIds?: string[]; note?: string };
type Submission = { id: string; nik: string; eventDate: string; shift: "DAY" | "NIGHT"; category: string; submittedAt: string; answers: Answer[] };

export default function FTW() {
  const { role, isAuthenticated } = useAuth();
  const { toast } = useToast();
  const [form, setForm] = useState<Questionnaire | null>(null);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [eventDate, setEventDate] = useState(new Date().toLocaleDateString("en-CA"));
  const [shift, setShift] = useState<"DAY" | "NIGHT">("DAY");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [history, setHistory] = useState<Submission[]>([]);
  const canUseFtw = ["admin", "pjo", "supervisor", "worker"].includes(role);
  const canMonitor = ["admin", "pjo", "supervisor"].includes(role);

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
    ])
      .then(([data, submissions]) => {
        if (active) { setForm(data); setHistory(submissions); }
      })
      .catch(err => { if (active) setError(err instanceof Error ? err.message : "Gagal memuat data FTW."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [isAuthenticated, role, canUseFtw]);

  const requiredCount = form?.questions.filter(q => q.isRequired).length ?? 0;
  const answeredCount = useMemo(() => form?.questions.filter(q => q.isRequired).filter(q => {
    const a = answers[q.id];
    if (!a) return false;
    if (q.answerType === "BOOLEAN") return typeof a.answerBoolean === "boolean";
    if (q.answerType === "TEXT") return Boolean(a.answerText?.trim());
    if (q.answerType === "NUMBER") return typeof a.answerNumber === "number";
    return Boolean(a.selectedOptionIds?.length);
  }).length ?? 0, [form, answers]);

  function setAnswer(question: Question, answer: Answer) {
    setAnswers(current => ({ ...current, [question.id]: answer }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form) return;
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
        method: "POST", body: JSON.stringify({ eventDate, shift, answers: payload }),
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

  return <div className="mx-auto max-w-3xl space-y-5">
    <div><h1 className="text-2xl font-bold">Fit to Work (FTW)</h1><p className="mt-1 text-sm text-muted-foreground">Lengkapi pemeriksaan kondisi kesiapan kerja sebelum memulai pekerjaan.</p></div>
    {loading ? <p className="text-sm text-muted-foreground">Memuat formulir...</p> : !form ? <div className="rounded-lg border p-4 text-sm">{error || "Formulir FTW aktif belum tersedia."}</div> : <>
      <div className="rounded-lg border bg-card p-4 space-y-3">
        <h2 className="font-semibold">{form.title}</h2>
        {form.description && <p className="text-sm text-muted-foreground">{form.description}</p>}
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className="mb-1 block text-sm font-medium">Tanggal Pemeriksaan</label><Input type="date" value={eventDate} onChange={e => setEventDate(e.target.value)} required /></div>
          <div><label className="mb-1 block text-sm font-medium">Shift</label><select className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={shift} onChange={e => setShift(e.target.value as "DAY" | "NIGHT")}><option value="DAY">Day Shift</option><option value="NIGHT">Night Shift</option></select></div>
        </div>
        <p className="text-xs text-muted-foreground">Kategori: {form.category} · Terjawab: {answeredCount}/{requiredCount} pertanyaan wajib</p>
      </div>
      <form onSubmit={submit} className="space-y-4">
        {[...form.questions].sort((a,b) => a.sequenceNo-b.sequenceNo).map((q,index) => <section key={q.id} className="rounded-lg border bg-card p-4 space-y-3">
          <div><p className="font-medium">{index+1}. {q.questionText} {q.isRequired && <span className="text-destructive">*</span>}</p>{q.description && <p className="mt-1 text-sm text-muted-foreground">{q.description}</p>}{q.helpText && <p className="mt-1 text-xs text-muted-foreground">{q.helpText}</p>}</div>
          {q.answerType === "BOOLEAN" && <div className="flex gap-4"><label className="flex items-center gap-2 text-sm"><input type="radio" name={q.id} checked={answers[q.id]?.answerBoolean === true} onChange={() => setAnswer(q,{answerBoolean:true})}/> Ya</label><label className="flex items-center gap-2 text-sm"><input type="radio" name={q.id} checked={answers[q.id]?.answerBoolean === false} onChange={() => setAnswer(q,{answerBoolean:false})}/> Tidak</label></div>}
          {q.answerType === "TEXT" && <Input value={answers[q.id]?.answerText ?? ""} onChange={e => setAnswer(q,{answerText:e.target.value})} required={q.isRequired}/>}
          {q.answerType === "NUMBER" && <Input type="number" value={answers[q.id]?.answerNumber ?? ""} onChange={e => setAnswer(q,{answerNumber:e.target.value === "" ? undefined : Number(e.target.value)})} required={q.isRequired}/>}
          {(q.answerType === "SINGLE_CHOICE" || q.answerType === "MULTIPLE_CHOICE") && <div className="space-y-2">{q.options.map(option => <label key={option.id} className="flex items-center gap-2 text-sm"><input type={q.answerType === "SINGLE_CHOICE" ? "radio" : "checkbox"} name={q.id} checked={answers[q.id]?.selectedOptionIds?.includes(option.id) ?? false} onChange={e => { const selected = answers[q.id]?.selectedOptionIds ?? []; setAnswer(q,{...answers[q.id],selectedOptionIds:q.answerType === "SINGLE_CHOICE" ? [option.id] : e.target.checked ? [...selected,option.id] : selected.filter(id=>id!==option.id)}); }}/>{option.optionLabel}</label>)}</div>}
          {q.options.some(option => answers[q.id]?.selectedOptionIds?.includes(option.id) && option.requiresNote) && <div className="space-y-1"><label className="text-xs font-medium text-muted-foreground">Catatan wajib untuk jawaban ini</label><textarea className="min-h-20 w-full rounded-md border bg-background p-3 text-sm" value={answers[q.id]?.note ?? ""} onChange={e=>setAnswer(q,{...answers[q.id],note:e.target.value})} placeholder="Jelaskan kondisi atau alasan..." required /></div>}
        </section>)}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button type="submit" disabled={submitting || answeredCount !== requiredCount} className="w-full">{submitting ? "Mengirim..." : "Kirim FTW"}</Button>
      </form>
    </>}
  </div>;
}
