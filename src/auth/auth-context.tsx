import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { customFetch } from "@/api-client/custom-fetch";

export type AppRole = "admin" | "pjo" | "supervisor" | "worker" | "viewer";
type AccountProfile = {
  id?: string;
  role?: string;
  nik?: string;
  mustChangePassword?: boolean;
  displayName?: string;
  jabatan?: string;
};
type AuthState = {
  accountId: string | null;
  role: AppRole;
  nik: string | null;
  displayName: string;
  jabatan: string;
  mustChangePassword: boolean;
  isAdmin: boolean;
  isAuthenticated: boolean;
  loading: boolean;
  refresh: () => Promise<void>;
  login: (nik: string, password: string) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  logout: () => Promise<void>;
};
const AuthContext = createContext<AuthState | null>(null);
const roles: AppRole[] = ["admin", "pjo", "supervisor", "worker", "viewer"];

export function AuthProvider({ children }: { children: ReactNode }) {
  const [accountId, setAccountId] = useState<string | null>(null);
  const [role, setRole] = useState<AppRole>("viewer");
  const [nik, setNik] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState("Viewer");
  const [jabatan, setJabatan] = useState("Akses baca saja");
  const [mustChangePassword, setMustChangePassword] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);

  const applyAccount = useCallback((account?: AccountProfile) => {
    const nextRole = roles.includes(account?.role as AppRole) ? account!.role as AppRole : "viewer";
    setAccountId(account?.id ?? null);
    setRole(nextRole);
    setNik(account?.nik ?? null);
    setDisplayName(account?.displayName ?? (nextRole === "admin" ? "Administrator" : account?.nik ?? "Viewer"));
    setJabatan(account?.jabatan ?? (nextRole === "admin" ? "Administrator" : nextRole.toUpperCase()));
    setMustChangePassword(Boolean(account?.mustChangePassword));
    setIsAuthenticated(Boolean(account));
  }, []);

  const refresh = useCallback(async () => {
    try {
      const result = await customFetch<{ authenticated?: boolean; account?: AccountProfile }>(
        "/api/auth/me", { responseType: "json", credentials: "include" },
      );
      applyAccount(result.authenticated ? result.account : undefined);
    } catch {
      applyAccount(undefined);
    } finally { setLoading(false); }
  }, [applyAccount]);

  useEffect(() => { void refresh(); }, [refresh]);

  const login = useCallback(async (nikValue: string, password: string) => {
    const result = await customFetch<{ authenticated: boolean; account: AccountProfile }>(
      "/api/auth/login", {
        method: "POST", body: JSON.stringify({ nik: nikValue, password }),
        responseType: "json", credentials: "include",
      },
    );
    applyAccount(result.account);
    await refresh();
  }, [applyAccount, refresh]);

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    await customFetch("/api/auth/change-password", {
      method: "POST", body: JSON.stringify({ currentPassword, newPassword }),
      responseType: "json", credentials: "include",
    });
    setMustChangePassword(false);
  }, []);

  const logout = useCallback(async () => {
    try {
      await customFetch("/api/auth/logout", { method: "POST", responseType: "json", credentials: "include" });
    } finally { applyAccount(undefined); }
  }, [applyAccount]);

  const value = useMemo(() => ({
    accountId, role, nik, displayName, jabatan, mustChangePassword, isAdmin: role === "admin", isAuthenticated,
    loading, refresh, login, changePassword, logout,
  }), [accountId, role, nik, displayName, jabatan, mustChangePassword, isAuthenticated, loading, refresh, login, changePassword, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
