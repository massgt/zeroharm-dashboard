import { useCallback, useEffect, useState } from "react";
import { customFetch } from "@/api-client/custom-fetch";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/auth/auth-context";
import { Copy, KeyRound, RefreshCw, Search } from "lucide-react";

type Account = {
  id: string;
  username: string;
  name: string | null;
  role: string;
  nik: string | null;
  isActive: boolean;
  createdAt: string;
  lastLoginAt: string | null;
};

type ResetResult = { reset: boolean; temporaryPassword: string; mustChangePassword: boolean };

const roleLabel = (role: string) => role === "admin" ? "HSE / Admin" : role === "pjo" ? "PJO" : role === "supervisor" ? "Pengawas" : role.toUpperCase();

export default function AccountManagement() {
  const { toast } = useToast();
  const { accountId } = useAuth();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Account | null>(null);
  const [resetting, setResetting] = useState(false);
  const [temporaryPassword, setTemporaryPassword] = useState("");
  const [passwordDialogOpen, setPasswordDialogOpen] = useState(false);

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    try {
      const data = await customFetch<Account[]>("/api/accounts", { responseType: "json", credentials: "include" });
      setAccounts(data);
    } catch (error) {
      toast({ title: "Gagal memuat akun", description: error instanceof Error ? error.message : "Terjadi kesalahan.", variant: "destructive" });
    } finally { setLoading(false); }
  }, [toast]);

  useEffect(() => { void loadAccounts(); }, [loadAccounts]);

  const filtered = accounts.filter(account => {
    const member = [account.name ?? "", account.username, account.nik ?? "", roleLabel(account.role)].join(" ").toLocaleLowerCase("id-ID");
    return member.includes(search.trim().toLocaleLowerCase("id-ID"));
  });

  async function handleReset() {
    if (!selected) return;
    setResetting(true);
    try {
      const result = await customFetch<ResetResult>(`/api/accounts/${selected.id}/reset-password`, {
        method: "POST", responseType: "json", credentials: "include",
      });
      setTemporaryPassword(result.temporaryPassword);
      setSelected(null);
      setPasswordDialogOpen(true);
      toast({ title: "Password berhasil direset", description: "Password sementara hanya ditampilkan satu kali." });
      await loadAccounts();
    } catch (error) {
      toast({ title: "Reset password gagal", description: error instanceof Error ? error.message : "Terjadi kesalahan.", variant: "destructive" });
    } finally { setResetting(false); }
  }

  async function copyPassword() {
    try {
      await navigator.clipboard.writeText(temporaryPassword);
      toast({ title: "Password disalin", description: "Berikan password sementara kepada pengguna melalui jalur komunikasi yang aman." });
    } catch {
      toast({ title: "Tidak dapat menyalin", description: "Silakan salin password sementara secara manual.", variant: "destructive" });
    }
  }

  return <section className="space-y-4">
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="text-xl font-semibold">Akun Pengguna</h2>
        <p className="text-sm text-muted-foreground">Pantau status akun dan bantu reset password pengguna.</p>
      </div>
      <Button variant="outline" size="sm" onClick={() => void loadAccounts()} disabled={loading}>
        <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`}/>Refresh
      </Button>
    </div>

    <div className="relative max-w-md">
      <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"/>
      <Input value={search} onChange={event => setSearch(event.target.value)} placeholder="Cari nama akun, NIK, atau role..." className="pl-9"/>
    </div>

    <div className="overflow-hidden rounded-xl border bg-card">
      {loading ? <p className="p-6 text-sm text-muted-foreground">Memuat akun pengguna...</p> : filtered.length === 0 ? <p className="p-8 text-center text-sm text-muted-foreground">Tidak ada akun yang sesuai.</p> :
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="bg-muted/50 text-left"><tr>
              <th className="px-4 py-3 font-semibold">Nama / Pengguna</th><th className="px-4 py-3 font-semibold">NIK</th><th className="px-4 py-3 font-semibold">Role</th><th className="px-4 py-3 font-semibold">Status Akun</th><th className="px-4 py-3 font-semibold">Login Terakhir</th><th className="px-4 py-3 text-right font-semibold">Aksi</th>
            </tr></thead>
            <tbody className="divide-y">
              {filtered.map(account => <tr key={account.id} className="hover:bg-muted/30">
                <td className="px-4 py-3"><div className="font-medium">{account.name || account.username}</div>{account.name && <div className="text-xs text-muted-foreground">{account.username}</div>}</td>
                <td className="px-4 py-3 font-mono text-xs">{account.nik ?? "—"}</td>
                <td className="px-4 py-3">{roleLabel(account.role)}</td>
                <td className="px-4 py-3"><Badge variant={account.isActive ? "default" : "secondary"}>{account.isActive ? "Aktif" : "Nonaktif"}</Badge></td>
                <td className="px-4 py-3 text-muted-foreground">{account.lastLoginAt ? new Date(account.lastLoginAt).toLocaleString("id-ID") : "Belum pernah login"}</td>
                <td className="px-4 py-3 text-right"><Button size="sm" variant="outline" disabled={!account.isActive || account.id === accountId} onClick={() => setSelected(account)}><KeyRound className="mr-2 h-4 w-4"/>Reset Password</Button></td>
              </tr>)}
            </tbody>
          </table>
        </div>}
    </div>

    <AlertDialog open={Boolean(selected)} onOpenChange={open => { if (!open && !resetting) setSelected(null); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Reset password pengguna?</AlertDialogTitle>
          <AlertDialogDescription>
            Password akun {selected?.username} (NIK {selected?.nik ?? "—"}) akan diganti dengan password sementara. Admin dapat mereset akun admin lain, tetapi tidak dapat mereset akunnya sendiri. Pengguna wajib membuat password baru saat login berikutnya dan sesi aktif sebelumnya akan dicabut.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={resetting}>Batal</AlertDialogCancel>
          <AlertDialogAction disabled={resetting} onClick={event => { event.preventDefault(); void handleReset(); }}>{resetting ? "Memproses..." : "Ya, Reset Password"}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>

    <Dialog open={passwordDialogOpen} onOpenChange={open => { setPasswordDialogOpen(open); if (!open) setTemporaryPassword(""); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Password sementara berhasil dibuat</DialogTitle>
          <DialogDescription>Berikan password ini kepada pengguna melalui jalur komunikasi yang aman. Password hanya ditampilkan sekarang dan wajib diganti saat login.</DialogDescription>
        </DialogHeader>
        <div className="flex items-center gap-2 rounded-lg border bg-muted/40 p-3">
          <code className="min-w-0 flex-1 break-all text-sm">{temporaryPassword}</code>
          <Button type="button" variant="outline" size="icon" aria-label="Salin password sementara" onClick={() => void copyPassword()}><Copy className="h-4 w-4"/></Button>
        </div>
        <DialogFooter><Button onClick={() => { setPasswordDialogOpen(false); setTemporaryPassword(""); }}>Selesai</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  </section>;
}
