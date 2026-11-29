import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useLocation, Link } from "wouter";
import { ShieldCheck, Eye, EyeOff, Loader2, KeyRound } from "lucide-react";
import { useAuth } from "@/auth/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import CompanyLogo from "@/assets/LogoMVM2.png";
import { useToast } from "@/hooks/use-toast";

export default function Login() {
  const { toast } = useToast();
  const { login, changePassword, account, isAuthenticated, mustChangePassword, loading } = useAuth();
  const [, setLocation] = useLocation();
  const [nik, setNik] = useState("");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!loading && isAuthenticated && !mustChangePassword) setLocation("/");
  }, [loading, isAuthenticated, mustChangePassword, setLocation]);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setSubmitting(true);
    try {
      await login(nik.trim(), password);
      toast({ title: "Login berhasil", description: "Identitas dan role telah diverifikasi dari Master Data Karyawan." });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login gagal. Periksa NIK dan password.");
    } finally { setSubmitting(false); }
  }

  async function handleChangePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError("");
    if (newPassword !== confirmPassword) { setError("Konfirmasi password tidak sama."); return; }
    if (newPassword.length < 12) { setError("Password baru minimal 12 karakter."); return; }
    setSubmitting(true);
    try {
      await changePassword(password, newPassword);
      toast({ title: "Password berhasil diperbarui", description: "Silakan lanjut menggunakan Dashboard." });
      setLocation("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memperbarui password.");
    } finally { setSubmitting(false); }
  }

  const forceChange = isAuthenticated && mustChangePassword;

  return (
    <div className="min-h-[70vh] flex items-center justify-center">
      <div className="w-full max-w-md rounded-xl border bg-card p-6 md:p-8 shadow-sm">
        <div className="mb-7 flex flex-col items-center text-center">
          <img src={CompanyLogo} alt="PT Minergo Visi Maxima" className="mb-4 h-14 w-auto" />
          <div className="mb-2 flex items-center gap-2 text-primary">
            {forceChange ? <KeyRound className="h-5 w-5" /> : <ShieldCheck className="h-5 w-5" />}
            <span className="text-sm font-semibold">{forceChange ? "Keamanan Akun" : "Akses Personel"}</span>
          </div>
          <h1 className="text-2xl font-bold">{forceChange ? "Buat Password Baru" : "Login Zero Harm 2.0"}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {forceChange ? "Password awal harus diganti sebelum Anda dapat melanjutkan." : "Gunakan NIK sesuai Master Data Karyawan. Password awal adalah NIK."}
          </p>
        </div>

        {forceChange ? (
          <form onSubmit={handleChangePassword} className="space-y-4">
            <div><label className="text-sm font-medium">NIK</label><Input value={account?.nik ?? ""} readOnly className="mt-1.5" /></div>
            <div><label htmlFor="current-password" className="text-sm font-medium">Password saat ini</label><Input id="current-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required className="mt-1.5" /></div>
            <div><label htmlFor="new-password" className="text-sm font-medium">Password baru</label><Input id="new-password" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" minLength={12} required className="mt-1.5" /></div>
            <div><label htmlFor="confirm-password" className="text-sm font-medium">Konfirmasi password baru</label><Input id="confirm-password" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} autoComplete="new-password" minLength={12} required className="mt-1.5" /></div>
            <p className="text-xs text-muted-foreground">Gunakan minimal 12 karakter dan jangan gunakan NIK sebagai password baru.</p>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <Button type="submit" className="w-full" disabled={submitting || !password || !newPassword || !confirmPassword}>
              {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{submitting ? "Menyimpan..." : "Simpan Password Baru"}
            </Button>
          </form>
        ) : (
          <form onSubmit={handleLogin} className="space-y-4">
            <div><label htmlFor="nik" className="text-sm font-medium">NIK</label><Input id="nik" value={nik} onChange={(e) => setNik(e.target.value)} autoComplete="username" placeholder="Masukkan NIK" required className="mt-1.5" /></div>
            <div>
              <label htmlFor="password" className="text-sm font-medium">Password</label>
              <div className="relative mt-1.5">
                <Input id="password" type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" placeholder="Masukkan password" required className="pr-11" />
                <button type="button" aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"} onClick={() => setShowPassword((value) => !value)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <Button type="submit" className="w-full" disabled={submitting || !nik.trim() || !password}>
              {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{submitting ? "Memeriksa..." : "Login"}
            </Button>
          </form>
        )}

        <div className="mt-6 text-center text-sm text-muted-foreground">
          <Link href="/" className="underline underline-offset-4 hover:text-primary">Kembali ke Dashboard Viewer</Link>
        </div>
      </div>
    </div>
  );
}
