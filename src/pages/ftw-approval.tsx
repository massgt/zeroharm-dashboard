import { useEffect, useMemo, useState } from "react";
import { customFetch } from "@/api-client/custom-fetch";
import { useAuth } from "@/auth/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ClipboardCheck, Clock3, CheckCircle2, Users, LoaderCircle } from "lucide-react";

type ApprovalItem = {
  id: string; nik: string; eventDate: string; shift: "DAY" | "NIGHT" | "MOBILE";
  totalScore: number; fatigueStatus: string; submittedAt: string;
  approvalStatus: "QUEUED" | "PENDING"; assignedSupervisorUserId?: string | null;
  name?: string | null; jabatan?: string | null; department?: string | null;
};
const formatDate = (value: string) => {
  const [y,m,d] = value.slice(0,10).split("-").map(Number);
  return new Date(y,m-1,d).toLocaleDateString("id-ID",{day:"2-digit",month:"short",year:"numeric"});
};
const shiftLabel = (shift: ApprovalItem["shift"]) => shift === "DAY" ? "Shift 1" : shift === "MOBILE" ? "Tim Mobile" : "Shift 2";
const resultLabel = (value: string) => value === "AMAN_BEKERJA" ? "Aman Bekerja" : value === "PENGAWASAN_PRIBADI" ? "Pengawasan Pribadi" : value === "PENGAWASAN_PENGAWAS" ? "Pengawasan Pengawas" : "Tidak Dapat Bekerja";
const resultBadgeClass = (value: string) => {
  switch (value) {
    case "AMAN_BEKERJA":
      return "border border-emerald-200 bg-emerald-100 text-emerald-800";
    case "PENGAWASAN_PRIBADI":
      return "border border-amber-200 bg-amber-100 text-amber-800";
    case "PENGAWASAN_PENGAWAS":
      return "border border-orange-200 bg-orange-100 text-orange-800";
    default:
      return "border border-rose-200 bg-rose-100 text-rose-800";
  }
};

export default function FTWApproval() {
  const { role, isAuthenticated } = useAuth();
  const [rows,setRows] = useState<ApprovalItem[]>([]);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState("");
  const [search,setSearch] = useState("");
  const [shift,setShift] = useState("ALL");
  const [notes,setNotes] = useState<Record<string,string>>({});
  const [backupReasons,setBackupReasons] = useState<Record<string,string>>({});
  const [processing,setProcessing] = useState("");
  const isAdmin = role === "admin";
  const canAccess = ["admin","pjo","supervisor"].includes(role);
  const canApprove = ["admin","supervisor"].includes(role);
  const load = async () => {
    setLoading(true); setError("");
    try { setRows(await customFetch<ApprovalItem[]>("/api/ftw/approval-queue",{responseType:"json",credentials:"include"})); }
    catch(e) { setError(e instanceof Error ? e.message : "Gagal memuat antrean approval."); }
    finally { setLoading(false); }
  };
  useEffect(()=>{ if(isAuthenticated && canAccess) void load(); },[isAuthenticated,canAccess,role]);
  const visible = useMemo(()=>rows.filter(row=>{
    const q=search.trim().toLowerCase();
    return (shift==="ALL"||row.shift===shift) && (!q||[row.name,row.nik,row.jabatan,row.department].some(v=>(v??"").toLowerCase().includes(q)));
  }),[rows,search,shift]);
  const pending = rows.filter(row=>row.approvalStatus==="PENDING").length;
  const queued = rows.filter(row=>row.approvalStatus==="QUEUED").length;
  async function decide(row:ApprovalItem,decision:"APPROVED"|"REJECTED") {
    const note=(notes[row.id]??"").trim(), backupReason=(backupReasons[row.id]??"").trim();
    if(decision==="REJECTED"&&!note){setError("Catatan wajib diisi untuk menolak FTW.");return;}
    if(isAdmin&&!backupReason){setError("Alasan backup HSE/Admin wajib diisi.");return;}
    setProcessing(row.id);setError("");
    try {
      await customFetch("/api/ftw/submissions/"+row.id+"/approval",{method:"PATCH",body:JSON.stringify({decision,note,backupReason}),responseType:"json",credentials:"include"});
      setRows(items=>items.filter(item=>item.id!==row.id));
    } catch(e){setError(e instanceof Error?e.message:"Gagal memproses approval FTW.");}
    finally{setProcessing("");}
  }
  if(!isAuthenticated||!canAccess)return <div className="rounded-xl border p-6 text-sm">Anda tidak memiliki akses Approval FTW.</div>;
  return <div className="mx-auto max-w-7xl space-y-5">
    <header className="overflow-hidden rounded-2xl bg-gradient-to-r from-slate-950 via-blue-950 to-indigo-800 p-6 text-white shadow-lg">
      <div className="flex items-start gap-3"><div className="rounded-xl bg-white/15 p-3"><ClipboardCheck className="h-7 w-7"/></div><div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-200">Zero Harm 2.0 · Workflow</p><h1 className="mt-1 text-2xl font-bold">Approval Fit to Work</h1><p className="mt-1 max-w-2xl text-sm text-blue-100">Tinjau dan putuskan laporan FTW Crew yang menjadi tanggung jawab Anda.</p></div></div>
    </header>
    <section className="grid gap-3 sm:grid-cols-3">
      <div className="rounded-xl border border-blue-200 bg-gradient-to-br from-blue-50 to-white p-4 shadow-sm"><p className="text-xs font-semibold uppercase text-blue-700">Total antrean</p><p className="mt-2 text-3xl font-bold text-blue-950">{rows.length}</p><p className="text-xs text-blue-700">Laporan belum selesai diproses</p></div>
      <div className="rounded-xl border border-amber-200 bg-gradient-to-br from-amber-50 to-white p-4 shadow-sm"><p className="text-xs font-semibold uppercase text-amber-700">Menunggu approval</p><p className="mt-2 text-3xl font-bold text-amber-900">{pending}</p><p className="text-xs text-amber-700">Siap diputuskan pengawas</p></div>
      <div className="rounded-xl border border-violet-200 bg-gradient-to-br from-violet-50 to-white p-4 shadow-sm"><p className="text-xs font-semibold uppercase text-violet-700">Menunggu penanggung jawab</p><p className="mt-2 text-3xl font-bold text-violet-900">{queued}</p><p className="text-xs text-violet-700">P5M / penugasan belum tersedia</p></div>
    </section>
    <section className="flex flex-wrap gap-3 rounded-xl border bg-card p-4 shadow-sm">
      <div className="min-w-[220px] flex-1"><label className="mb-1 block text-xs font-medium text-muted-foreground">Cari nama / NIK / jabatan</label><Input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Ketik nama, NIK, atau jabatan"/></div>
      <div className="w-full sm:w-52"><label className="mb-1 block text-xs font-medium text-muted-foreground">Shift</label><select className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={shift} onChange={e=>setShift(e.target.value)}><option value="ALL">Semua Shift</option><option value="DAY">Shift 1</option><option value="MOBILE">Tim Mobile</option><option value="NIGHT">Shift 2</option></select></div>
      <div className="flex items-end"><Button variant="outline" onClick={()=>{setSearch("");setShift("ALL");void load();}}>Muat ulang</Button></div>
    </section>
    {error&&<p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
    {loading?<div className="flex items-center gap-2 rounded-xl border p-8 text-sm text-muted-foreground"><LoaderCircle className="h-4 w-4 animate-spin"/>Memuat antrean approval...</div>:visible.length===0?<div className="rounded-xl border border-dashed bg-card p-10 text-center"><CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600"/><h2 className="mt-3 font-semibold">Tidak ada antrean approval</h2><p className="mt-1 text-sm text-muted-foreground">Semua laporan pada filter ini sudah diproses atau belum ada FTW yang perlu ditinjau.</p></div>:<div className="grid gap-4 lg:grid-cols-2">{visible.map(row=><article key={row.id} className="overflow-hidden rounded-xl border border-blue-200 bg-card shadow-sm"><div className="h-1.5 bg-gradient-to-r from-blue-600 via-indigo-500 to-violet-500"/><div className="space-y-3 p-4"><div className="flex flex-wrap items-start justify-between gap-2"><div><h2 className="font-semibold">{row.name??"Nama tidak ditemukan"}</h2><p className="text-xs text-muted-foreground">{row.nik} · {row.jabatan??"—"}</p><p className="mt-1 text-xs text-muted-foreground">{formatDate(row.eventDate)} · {shiftLabel(row.shift)} · {new Date(row.submittedAt).toLocaleString("id-ID")}</p></div><span className={row.approvalStatus==="QUEUED"?"rounded-full bg-violet-100 px-3 py-1 text-xs font-semibold text-violet-800":"rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800"}>{row.approvalStatus==="QUEUED"?"Menunggu penanggung jawab":"Menunggu approval"}</span></div><div className="flex flex-wrap gap-2"><span className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm ${resultBadgeClass(row.fatigueStatus)}`}>Hasil: <b>{resultLabel(row.fatigueStatus)}</b></span><span className="rounded-lg bg-slate-100 px-3 py-2 text-sm">Skor: <b>{row.totalScore}</b></span></div>{row.approvalStatus==="PENDING"&&canApprove?<><label className="block space-y-1 text-xs font-medium text-muted-foreground">Catatan approval / penolakan<textarea className="min-h-20 w-full rounded-md border bg-background p-3 text-sm text-foreground" value={notes[row.id]??""} onChange={e=>setNotes(old=>({...old,[row.id]:e.target.value}))} placeholder="Wajib diisi jika menolak"/></label>{isAdmin&&<label className="block space-y-1 text-xs font-medium text-muted-foreground">Alasan HSE/Admin mengambil alih<textarea className="min-h-16 w-full rounded-md border bg-background p-3 text-sm text-foreground" value={backupReasons[row.id]??""} onChange={e=>setBackupReasons(old=>({...old,[row.id]:e.target.value}))} placeholder="Wajib untuk approval backup"/></label>}<div className="flex justify-end gap-2"><Button variant="outline" disabled={processing===row.id} onClick={()=>void decide(row,"REJECTED")}>Tolak</Button><Button disabled={processing===row.id} onClick={()=>void decide(row,"APPROVED")}>{processing===row.id?"Memproses...":"Setujui FTW"}</Button></div></>:<p className="rounded-lg bg-violet-50 p-3 text-xs text-violet-800">{row.approvalStatus==="QUEUED"?"Laporan belum dapat diproses karena penanggung jawab P5M belum tersedia.":"Anda dapat melihat detail antrean ini, tetapi keputusan approval hanya dapat dilakukan oleh Pengawas yang ditugaskan atau HSE/Admin sebagai backup."}</p>}</div></article>)}</div>}
  </div>;
}
