import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/auth/auth-context";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, ClipboardCheck, LogOut, Plus, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";

type Account = { id: string; username: string; role: string; nik: string | null; mustChangePassword: boolean };
type P5MItem = { id: string; sequenceNo: number; activityTitle: string; activityDetail: string | null; location: string | null };
type Schedule = { id: string; scheduleDate: string; title: string; notes: string | null; status: string; items?: P5MItem[]; submissions?: Array<{ id: string; shift: string; submittedAt: string; items: Array<{ id: string; isCompliant: boolean; actualTitle: string | null; notes: string | null; scheduleItemId: string }> }> };
type Question = { id: string; questionText: string; answerType: "BOOLEAN" | "SINGLE_CHOICE" | "MULTIPLE_CHOICE" | "TEXT" | "NUMBER"; isRequired: boolean; helpText: string | null; options: Array<{ id: string; optionLabel: string }> };
type Questionnaire = { id: string; title: string; category: string; questions: Question[] };
type FtwSubmission = { id: string; nik: string; eventDate: string; shift: string; category: string; submittedAt: string; answers: Array<{ questionId: string; questionText: string; answerBoolean: boolean | null; answerText: string | null; answerNumber: string | null; selectedOptionIds: string[] }> };

const api = async <T,>(path: string, init: RequestInit = {}): Promise<T> => {
  const response = await fetch(`${import.meta.env.VITE_API_URL || ""}/api${path}`, {
    ...init, credentials: "include",
    headers: { "Content-Type": "application/json", ...(init.headers || {}) },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `Request gagal (${response.status})`);
  return data as T;
};
const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Makassar" });

export default function OperationalReports() {
  const qc = useQueryClient();
  const [, setLocation] = useLocation();
  const { logout: logoutSession } = useAuth();
  const [account, setAccount] = useState<Account | null>(null);
  const [checking, setChecking] = useState(true);
  const [tab, setTab] = useState<"p5m" | "ftw">("p5m");
  const [notice, setNotice] = useState("");
  const [scheduleDate, setScheduleDate] = useState(today);
  const [scheduleTitle, setScheduleTitle] = useState("Jadwal P5M");
  const [scheduleLines, setScheduleLines] = useState("");
  const [activeSchedule, setActiveSchedule] = useState("");
  const [shift, setShift] = useState("DAY");
  const [lateReason, setLateReason] = useState("");
  const [p5mAnswers, setP5mAnswers] = useState<Record<string, { compliant: boolean; actual: string; notes: string }>>({});
  const [eventDate, setEventDate] = useState(today);
  const [ftwShift, setFtwShift] = useState("DAY");
  const [ftwCategory, setFtwCategory] = useState("GENERAL");
  const [answers, setAnswers] = useState<Record<string, { boolean?: boolean; text?: string; number?: string; options?: string[] }>>({});

  useEffect(() => {
    api<{ authenticated: boolean; account: Account }>("/auth/accounts/me")
      .then((result) => { setAccount(result.account); if (result.account.mustChangePassword) setLocation("/login"); })
      .catch(() => setAccount(null))
      .finally(() => setChecking(false));
  }, []);

  const schedulesQuery = useQuery({
    queryKey: ["p5m-schedules"],
    queryFn: () => api<Schedule[]>("/p5m/schedules"),
    enabled: !!account && ["admin", "pjo", "supervisor"].includes(account.role),
  });
  const scheduleQuery = useQuery({
    queryKey: ["p5m-schedule", activeSchedule],
    queryFn: () => api<Schedule>(`/p5m/schedules/${activeSchedule}`),
    enabled: !!activeSchedule && !!account,
  });

  const questionnaireQuery = useQuery({
    queryKey: ["ftw-questionnaire", account?.id, ftwCategory],
    queryFn: () => api<Questionnaire>(`/ftw/questionnaire?category=${ftwCategory}`),
    enabled: !!account,
    retry: false,
  });

  const ftwHistoryQuery = useQuery({
    queryKey: ["ftw-history", account?.id],
    queryFn: () => api<FtwSubmission[]>("/ftw/history"),
    enabled: !!account,
    retry: false,
  });

  const canManageSchedule = account?.role === "admin";
  const canSubmitP5M = account && ["admin", "supervisor"].includes(account.role);
  const canMonitor = account && ["admin", "pjo", "supervisor"].includes(account.role);
  const schedule = scheduleQuery.data;
  const questionnaire = questionnaireQuery.data;
  const selectedItems = schedule?.items ?? [];

  const logout = async () => {
    await logoutSession();
    setAccount(null); setActiveSchedule(""); setNotice("Anda telah logout.");
    qc.clear();
  };
  const createSchedule = async (event: React.FormEvent) => {
    event.preventDefault(); setNotice("");
    const items = scheduleLines.split("\n").map((line) => line.trim()).filter(Boolean).map((activityTitle) => ({ activityTitle }));
    if (!items.length) { setNotice("Isi minimal satu aktivitas P5M."); return; }
    try {
      const created = await api<Schedule>("/p5m/schedules", { method: "POST", body: JSON.stringify({ scheduleDate, title: scheduleTitle, items }) });
      await qc.invalidateQueries({ queryKey: ["p5m-schedules"] });
      setActiveSchedule(created.id); setScheduleLines(""); setNotice("Jadwal P5M berhasil dibuat.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Gagal membuat jadwal."); }
  };
  const submitP5M = async (event: React.FormEvent) => {
    event.preventDefault(); setNotice("");
    try {
      await api("/p5m/submissions", { method: "POST", body: JSON.stringify({
        scheduleId: activeSchedule, shift, lateReason,
        items: selectedItems.map((item) => ({ scheduleItemId: item.id, isCompliant: p5mAnswers[item.id]?.compliant ?? true, actualTitle: p5mAnswers[item.id]?.actual || null, notes: p5mAnswers[item.id]?.notes || null })),
      }) });
      await qc.invalidateQueries({ queryKey: ["p5m-schedule", activeSchedule] });
      setNotice("Laporan P5M berhasil dikirim."); setLateReason("");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Gagal mengirim laporan."); }
  };
  const submitFtw = async (event: React.FormEvent) => {
    event.preventDefault(); setNotice("");
    try {
      await api("/ftw/submissions", { method: "POST", body: JSON.stringify({
        eventDate, shift: ftwShift,
        answers: (questionnaire?.questions ?? []).filter((question) => {
          const answer = answers[question.id];
          if (!answer) return false;
          if (question.answerType === "BOOLEAN") return typeof answer.boolean === "boolean";
          if (question.answerType === "TEXT") return !!answer.text?.trim();
          if (question.answerType === "NUMBER") return answer.number !== undefined && answer.number !== "";
          return (answer.options ?? []).length > 0;
        }).map((question) => {
          const answer = answers[question.id] ?? {};
          return { questionId: question.id, answerBoolean: answer.boolean, answerText: answer.text, answerNumber: answer.number === undefined ? undefined : Number(answer.number), selectedOptionIds: answer.options ?? [] };
        }),
      }) });
      setNotice("Laporan FTW berhasil dikirim."); setAnswers({});
    } catch (error) { setNotice(error instanceof Error ? error.message : "Gagal mengirim FTW."); }
  };

  if (checking) return <div className="p-8 text-sm text-muted-foreground">Memeriksa akun...</div>;
  if (!account) return (
    <div className="mx-auto max-w-md py-12 text-center">
      <Card><CardHeader><CardTitle>Login diperlukan</CardTitle><p className="text-sm text-muted-foreground">Gunakan satu halaman login Zero Harm 2.0 dengan NIK untuk mengakses laporan operasional.</p></CardHeader>
        <CardContent><Link href="/login"><Button className="w-full">Login menggunakan NIK</Button></Link></CardContent>
      </Card>
    </div>
  );

  return <div className="space-y-6">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h1 className="text-2xl font-bold tracking-tight">Laporan Operasional</h1><p className="mt-1 text-sm text-muted-foreground">P5M dan Fit To Work — akun {account.nik} · {account.role.toUpperCase()}</p></div>
      <Button variant="outline" onClick={logout}><LogOut className="mr-2 h-4 w-4" />Logout Akun</Button>
    </div>
    <div className="flex gap-2 border-b">
      <Button variant={tab === "p5m" ? "default" : "ghost"} onClick={() => setTab("p5m")}>P5M</Button>
      <Button variant={tab === "ftw" ? "default" : "ghost"} onClick={() => setTab("ftw")}>Fit To Work</Button>
    </div>
    {notice && <div role="status" className="rounded-lg border bg-muted/40 p-3 text-sm">{notice}</div>}
    {tab === "p5m" && <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(320px,0.85fr)]">
      <Card><CardHeader><CardTitle className="flex items-center gap-2"><CalendarDays className="h-5 w-5" />Jadwal P5M</CardTitle></CardHeader><CardContent className="space-y-3">
        {schedulesQuery.isLoading ? <p className="text-sm text-muted-foreground">Memuat jadwal...</p> : schedulesQuery.error ? <p className="text-sm text-destructive">{(schedulesQuery.error as Error).message}</p> : (schedulesQuery.data ?? []).map((item) => <button key={item.id} onClick={() => { setActiveSchedule(item.id); setP5mAnswers({}); }} className={`w-full rounded-lg border p-3 text-left transition-colors hover:bg-muted/50 ${activeSchedule === item.id ? "border-primary bg-primary/5" : ""}`}><div className="flex flex-wrap items-center justify-between gap-2"><span className="font-medium">{item.title}</span><Badge variant="outline">{item.status}</Badge></div><p className="mt-1 text-xs text-muted-foreground">{item.scheduleDate}</p></button>)}
        {!schedulesQuery.data?.length && <p className="text-sm text-muted-foreground">Belum ada jadwal P5M.</p>}
        {canManageSchedule && <form onSubmit={createSchedule} className="mt-5 space-y-3 border-t pt-4">
          <h3 className="font-semibold">Buat jadwal baru</h3><Input type="date" value={scheduleDate} onChange={(e) => setScheduleDate(e.target.value)} required />
          <Input value={scheduleTitle} onChange={(e) => setScheduleTitle(e.target.value)} placeholder="Judul jadwal" required />
          <Textarea rows={5} value={scheduleLines} onChange={(e) => setScheduleLines(e.target.value)} placeholder={"Satu aktivitas per baris\nContoh: Pemeriksaan kondisi unit"} required />
          <Button type="submit"><Plus className="mr-2 h-4 w-4" />Simpan Jadwal</Button>
        </form>}
      </CardContent></Card>
      <Card><CardHeader><CardTitle className="flex items-center gap-2"><ClipboardCheck className="h-5 w-5" />Pelaporan P5M</CardTitle></CardHeader><CardContent>
        {!activeSchedule ? <p className="text-sm text-muted-foreground">Pilih jadwal untuk melihat detail dan mengirim laporan.</p> : scheduleQuery.isLoading ? <p className="text-sm text-muted-foreground">Memuat detail...</p> : scheduleQuery.error ? <p className="text-sm text-destructive">{(scheduleQuery.error as Error).message}</p> : <>
          <h3 className="font-semibold">{schedule?.title}</h3><p className="mb-4 text-xs text-muted-foreground">{schedule?.scheduleDate}</p>
          {canMonitor && <div className="mb-4 space-y-2"><p className="text-sm font-medium">Riwayat laporan per shift</p>{(schedule?.submissions ?? []).length ? schedule?.submissions?.map((s) => <div key={s.id} className="rounded-md bg-muted/40 p-3 text-xs"><div className="flex justify-between gap-2 font-semibold"><span>{s.shift === "DAY" ? "Day Shift" : "Night Shift"}</span><span>{new Date(s.submittedAt).toLocaleString("id-ID")}</span></div><div className="mt-2 space-y-1">{s.items.map((result) => { const activity = selectedItems.find((item) => item.id === result.scheduleItemId); return <div key={result.id} className="border-t pt-1"><span className="font-medium">{activity?.activityTitle ?? "Aktivitas"}</span><span className={result.isCompliant ? "ml-2 text-emerald-600" : "ml-2 text-destructive"}>{result.isCompliant ? "Sesuai" : "Tidak sesuai"}</span>{result.actualTitle && <p>Aktual: {result.actualTitle}</p>}{result.notes && <p>Catatan: {result.notes}</p>}</div>; })}</div></div>) : <p className="text-xs text-muted-foreground">Belum ada laporan.</p>}</div>}
          {canSubmitP5M ? <form onSubmit={submitP5M} className="space-y-4">
            <div className="grid grid-cols-2 gap-2"><label className="text-sm">Shift<select className="mt-1 h-10 w-full rounded-md border bg-background px-2" value={shift} onChange={(e) => setShift(e.target.value)}><option value="DAY">Day Shift</option><option value="NIGHT">Night Shift</option></select></label><label className="text-sm">Tanggal jadwal<input className="mt-1 h-10 w-full rounded-md border bg-background px-2" value={schedule?.scheduleDate ?? ""} readOnly /></label></div>
            {selectedItems.map((item) => <div key={item.id} className="rounded-lg border p-3"><p className="text-sm font-medium">{item.sequenceNo}. {item.activityTitle}</p>{item.activityDetail && <p className="text-xs text-muted-foreground">{item.activityDetail}</p>}<label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={p5mAnswers[item.id]?.compliant ?? true} onChange={(e) => setP5mAnswers((prev) => ({ ...prev, [item.id]: { ...prev[item.id], compliant: e.target.checked, actual: prev[item.id]?.actual ?? "", notes: prev[item.id]?.notes ?? "" } }))} />Sesuai / terlaksana</label>{p5mAnswers[item.id]?.compliant === false && <Input className="mt-2" placeholder="Aktivitas aktual / alasan tidak terlaksana" value={p5mAnswers[item.id]?.actual ?? ""} onChange={(e) => setP5mAnswers((prev) => ({ ...prev, [item.id]: { ...prev[item.id], compliant: false, actual: e.target.value, notes: prev[item.id]?.notes ?? "" } }))} required />}</div>)}
            {schedule?.scheduleDate && schedule.scheduleDate < today && <div><label className="text-sm font-medium">Alasan keterlambatan</label><Textarea value={lateReason} onChange={(e) => setLateReason(e.target.value)} required /></div>}
            <Button type="submit" className="w-full">Kirim Laporan P5M</Button>
          </form> : <p className="text-sm text-muted-foreground">Role akun ini tidak memiliki akses pengiriman laporan P5M.</p>}
        </>}
      </CardContent></Card>
    </div>}
    {tab === "ftw" && <div className="space-y-5"><Card><CardHeader><CardTitle>Form Fit To Work</CardTitle><p className="text-sm text-muted-foreground">Kuesioner aktif sesuai kategori personel yang terhubung ke akun.</p></CardHeader><CardContent>
      {questionnaireQuery.isLoading ? <p className="text-sm text-muted-foreground">Memuat kuesioner...</p> : questionnaireQuery.error ? <p className="text-sm text-destructive">{(questionnaireQuery.error as Error).message}</p> : questionnaire ? (account.nik && account.role !== "pjo" ? <form onSubmit={submitFtw} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-4"><div><label className="text-sm font-medium">Tanggal</label><Input className="mt-1" type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} required /></div><div><label className="text-sm font-medium">Shift</label><select className="mt-1 h-10 w-full rounded-md border bg-background px-3" value={ftwShift} onChange={(e) => setFtwShift(e.target.value)}><option value="DAY">Day Shift</option><option value="NIGHT">Night Shift</option></select></div><div><label className="text-sm font-medium">Kategori</label><Input className="mt-1" value={questionnaire.category} readOnly /></div></div>
        {questionnaire.questions.map((q, index) => <div key={q.id} className="rounded-lg border p-4"><p className="text-sm font-semibold">{index + 1}. {q.questionText}{q.isRequired && <span className="text-destructive"> *</span>}</p>{q.helpText && <p className="mt-1 text-xs text-muted-foreground">{q.helpText}</p>}
          {q.answerType === "BOOLEAN" ? <div className="mt-3 flex gap-4"><label className="flex items-center gap-2 text-sm"><input type="radio" name={q.id} checked={answers[q.id]?.boolean === true} onChange={() => setAnswers((p) => ({ ...p, [q.id]: { ...p[q.id], boolean: true } }))} required={q.isRequired} />Ya</label><label className="flex items-center gap-2 text-sm"><input type="radio" name={q.id} checked={answers[q.id]?.boolean === false} onChange={() => setAnswers((p) => ({ ...p, [q.id]: { ...p[q.id], boolean: false } }))} />Tidak</label></div> : null}
          {q.answerType === "TEXT" && <Textarea className="mt-3" value={answers[q.id]?.text ?? ""} onChange={(e) => setAnswers((p) => ({ ...p, [q.id]: { ...p[q.id], text: e.target.value } }))} required={q.isRequired} />}
          {q.answerType === "NUMBER" && <Input className="mt-3" type="number" value={answers[q.id]?.number ?? ""} onChange={(e) => setAnswers((p) => ({ ...p, [q.id]: { ...p[q.id], number: e.target.value } }))} required={q.isRequired} />}
          {(q.answerType === "SINGLE_CHOICE" || q.answerType === "MULTIPLE_CHOICE") && <div className="mt-3 space-y-2">{q.options.map((option) => <label key={option.id} className="flex items-center gap-2 text-sm"><input type={q.answerType === "SINGLE_CHOICE" ? "radio" : "checkbox"} name={q.id} checked={q.answerType === "SINGLE_CHOICE" ? answers[q.id]?.options?.[0] === option.id : answers[q.id]?.options?.includes(option.id) ?? false} onChange={(e) => setAnswers((p) => ({ ...p, [q.id]: { ...p[q.id], options: q.answerType === "SINGLE_CHOICE" ? [option.id] : e.target.checked ? [...(p[q.id]?.options ?? []), option.id] : (p[q.id]?.options ?? []).filter((id) => id !== option.id) } }))} required={q.isRequired && q.answerType === "SINGLE_CHOICE"} />{option.optionLabel}</label>)}</div>}
        </div>)}
        <Button type="submit" className="w-full">Kirim FTW</Button>
      </form> : <p className="text-sm text-muted-foreground">{account.role === "pjo" ? "Akses PJO bersifat read-only; pengiriman FTW tidak diizinkan." : "Akun belum terhubung dengan NIK personel."}</p>) : <p className="text-sm text-muted-foreground">Kuesioner aktif belum tersedia atau kategori belum memiliki kuesioner aktif.</p>}
    </CardContent></Card>
      <Card className="mt-5"><CardHeader><CardTitle>Riwayat Laporan Fit To Work</CardTitle><p className="text-sm text-muted-foreground">{account.role === "te" ? "Riwayat FTW milik sendiri." : "Daftar seluruh laporan FTW yang telah dikirim."}</p></CardHeader><CardContent>
        {ftwHistoryQuery.isLoading ? <p className="text-sm text-muted-foreground">Memuat riwayat...</p> : ftwHistoryQuery.error ? <p className="text-sm text-destructive">{(ftwHistoryQuery.error as Error).message}</p> : (ftwHistoryQuery.data ?? []).length === 0 ? <p className="text-sm text-muted-foreground">Belum ada laporan FTW.</p> : <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b text-muted-foreground"><th className="p-2">Tanggal</th><th className="p-2">Shift</th><th className="p-2">NIK</th><th className="p-2">Kategori</th><th className="p-2">Waktu Submit</th></tr></thead><tbody>{(ftwHistoryQuery.data ?? []).map((item) => <><tr key={item.id} className="border-b"><td className="p-2">{item.eventDate}</td><td className="p-2">{item.shift === "DAY" ? "Day" : "Night"}</td><td className="p-2">{item.nik}</td><td className="p-2">{item.category}</td><td className="p-2">{new Date(item.submittedAt).toLocaleString("id-ID")}</td></tr><tr key={`${item.id}-answers`} className="border-b bg-muted/20"><td colSpan={5} className="px-3 py-2"><details><summary className="cursor-pointer text-xs font-medium">Lihat jawaban ({item.answers.length})</summary><div className="mt-2 space-y-2">{item.answers.map((answer) => <div key={answer.questionId} className="text-xs"><p className="font-medium">{answer.questionText}</p><p className="text-muted-foreground">{answer.answerBoolean !== null ? (answer.answerBoolean ? "Ya" : "Tidak") : answer.answerText ?? answer.answerNumber ?? (answer.selectedOptionIds.length ? answer.selectedOptionIds.join(", ") : "—")}</p></div>)}</div></details></td></tr></>)}</tbody></table></div>}
      </CardContent></Card></div>}
  </div>;
}
