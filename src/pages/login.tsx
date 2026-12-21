import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useLocation, Link } from "wouter";
import { ShieldCheck, Eye, EyeOff, Loader2, KeyRound } from "lucide-react";
import { useAuth } from "@/auth/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import CompanyLogo from "@/assets/LogoMVM2.png";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export default function Login() {
  const { toast } = useToast();
  const { login, changePassword, isAuthenticated, mustChangePassword, role, loading } = useAuth();
  const [, setLocation] = useLocation();
  const requestedReturnTo = new URLSearchParams(window.location.search).get("returnTo");
  const returnTo = requestedReturnTo && requestedReturnTo.startsWith("/") && !requestedReturnTo.startsWith("//") ? requestedReturnTo : "/";
  const [nik, setNik] = useState("");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [forgotPasswordOpen, setForgotPasswordOpen] = useState(false);

  useEffect(() => {
    if (!loading && isAuthenticated && !mustChangePassword) setLocation(returnTo);
  }, [loading, isAuthenticated, mustChangePassword, returnTo, setLocation]);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setSubmitting(true);
    try {
      await login(nik.trim(), password);
      toast({ title: "Login berhasil", description: "Akun berhasil diverifikasi." });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login gagal. Periksa NIK dan password.");
    } finally { setSubmitting(false); }
  }

  async function handleChangePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError("");
    if (newPassword.length < 12) { setError("Password baru belum memenuhi ketentuan: minimal 12 karakter."); return; }
    if (newPassword === nik.trim()) { setError("Password baru tidak boleh sama dengan NIK. Silakan buat password yang berbeda."); return; }
    if (newPassword !== confirmPassword) { setError("Konfirmasi password belum sesuai dengan password baru."); return; }
    setSubmitting(true);
    try {
      await changePassword(password, newPassword);
      toast({ title: "Password berhasil diperbarui", description: "Silakan lanjut menggunakan dashboard." });
      setLocation(returnTo);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memperbarui password.");
    } finally { setSubmitting(false); }
  }

  const changingPassword = isAuthenticated && mustChangePassword;
  return (
    <div className="min-h-[70vh] flex items-center justify-center">
      <div className="w-full max-w-md rounded-xl border bg-card p-6 md:p-8 shadow-sm">
        <div className="flex flex-col items-center text-center mb-7">
          <img src={CompanyLogo} alt="PT Minergo Visi Maxima" className="h-14 w-auto mb-4" />
          <div className="flex items-center gap-2 text-primary mb-2">
            {changingPassword ? <KeyRound className="h-5 w-5" /> : <ShieldCheck className="h-5 w-5" />}
            <span className="text-sm font-semibold">Zero Harm 2.0</span>
          </div>
          <h1 className="text-2xl font-bold">{changingPassword ? "Ganti Password Awal" : "Login"}</h1>
          <p className="text-sm text-muted-foreground mt-2">
            {changingPassword ? "Password sementara wajib diganti sebelum mengakses dashboard." : "Masuk menggunakan NIK dan password akun Anda."}
          </p>
        </div>

        {!changingPassword ? (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor="nik" className="text-sm font-medium">NIK</label>
              <Input id="nik" value={nik} onChange={e => { setNik(e.target.value); setError(""); }} autoComplete="username" placeholder="Masukkan NIK" required className="mt-1.5" />
            </div>
            <div>
              <label htmlFor="password" className="text-sm font-medium">Password</label>
              <div className="relative mt-1.5">
                <Input id="password" type={showPassword ? "text" : "password"} value={password}
                  onChange={e => { setPassword(e.target.value); setError(""); }} autoComplete="current-password"
                  placeholder="Masukkan password" required className="pr-11" />
                <button type="button" aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
                  onClick={() => setShowPassword(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <Button type="submit" className="w-full" disabled={submitting || !nik.trim() || !password}>
              {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {submitting ? "Memeriksa..." : "Login"}
            </Button>
            <div className="text-center">
              <button type="button" onClick={() => setForgotPasswordOpen(true)}
                className="text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded-sm">
                Lupa kata sandi?
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleChangePassword} className="space-y-4">
            <div className="text-sm text-muted-foreground">NIK: <strong>{nik || "Akun terverifikasi"}</strong> · Role: <strong>{role === "admin" ? "HSE / ADMIN" : role === "pjo" ? "PJO" : role === "supervisor" ? "SUPERVISOR" : role === "worker" ? "CREW" : "VIEWER"}</strong></div>
            <div><label htmlFor="password" className="text-sm font-medium">Password Saat Ini</label>
              <Input id="password" type="password" value={password} onChange={e => { setPassword(e.target.value); setError(""); }} autoComplete="current-password" required className="mt-1.5" /></div>
            <div><label htmlFor="new-password" className="text-sm font-medium">Password Baru</label>
              <div className="relative mt-1.5">
                <Input id="new-password" type={showNewPassword ? "text" : "password"} value={newPassword}
                  onChange={e => { setNewPassword(e.target.value); setError(""); }} autoComplete="new-password"
                  minLength={12} aria-describedby="new-password-help" required className="pr-11" />
                <button type="button" aria-label={showNewPassword ? "Sembunyikan password baru" : "Tampilkan password baru"}
                  onClick={() => setShowNewPassword(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                  {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <p id="new-password-help" className={`mt-1.5 text-xs ${newPassword.length > 0 && newPassword.length < 12 ? "text-destructive" : "text-muted-foreground"}`}>
                {newPassword.length === 0
                  ? "Gunakan minimal 12 karakter dan jangan gunakan NIK sebagai password."
                  : newPassword.length < 12
                    ? `Password masih kurang ${12 - newPassword.length} karakter (saat ini ${newPassword.length}/12).`
                    : newPassword === nik.trim()
                      ? "Password tidak boleh sama dengan NIK."
                      : "Panjang password sudah memenuhi ketentuan minimal 12 karakter."}
              </p>
            </div>
            <div><label htmlFor="confirm-password" className="text-sm font-medium">Konfirmasi Password Baru</label>
              <Input id="confirm-password" type={showNewPassword ? "text" : "password"} value={confirmPassword}
                onChange={e => { setConfirmPassword(e.target.value); setError(""); }} autoComplete="new-password"
                aria-describedby="confirm-password-help" required className="mt-1.5" />
              {confirmPassword.length > 0 && (
                <p id="confirm-password-help" className={`mt-1.5 text-xs ${confirmPassword === newPassword ? "text-emerald-600" : "text-destructive"}`}>
                  {confirmPassword === newPassword ? "Konfirmasi password sudah sesuai." : "Konfirmasi password belum sama dengan password baru."}
                </p>
              )}
            </div>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <Button type="submit" className="w-full" disabled={submitting || !newPassword || !confirmPassword}>
              {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {submitting ? "Menyimpan..." : "Simpan Password"}
            </Button>
          </form>
        )}
        <div className="mt-6 text-center text-sm text-muted-foreground">
          <Link href="/" className="hover:text-primary underline underline-offset-4">Kembali ke Dashboard Viewer</Link>
        </div>
      </div>
      <Dialog open={forgotPasswordOpen} onOpenChange={setForgotPasswordOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Lupa Kata Sandi?</DialogTitle>
            <DialogDescription className="pt-2 leading-relaxed">
              Password akun Anda hanya dapat direset oleh Administrator. Silakan hubungi Admin/HSE untuk mendapatkan bantuan reset password.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" onClick={() => setForgotPasswordOpen(false)}>Mengerti</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
