import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { customFetch } from "@/api-client/custom-fetch";

export type UserRole = "admin" | "pjo" | "supervisor" | "te" | "viewer";
export type AuthAccount = {
  id: string; username: string; nik: string; role: UserRole; mustChangePassword: boolean;
};
type AuthState = {
  role: UserRole;
  account: AuthAccount | null;
  isAdmin: boolean;
  isAuthenticated: boolean;
  mustChangePassword: boolean;
  loading: boolean;
  refresh: () => Promise<void>;
  login: (nik: string, password: string) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<AuthAccount | null>(null);
  const [loading, setLoading] = useState(true);
  const role = account?.role ?? "viewer";

  const refresh = useCallback(async () => {
    try {
      const result = await customFetch<{ authenticated?: boolean; account?: AuthAccount }>(
        "/api/auth/me", { responseType: "json", credentials: "include" },
      );
      setAccount(result.authenticated && result.account ? result.account : null);
    } catch {
      setAccount(null);
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const login = useCallback(async (nik: string, password: string) => {
    await customFetch("/api/auth/login", {
      method: "POST", body: JSON.stringify({ nik, password }),
      responseType: "json", credentials: "include",
    });
    await refresh();
  }, [refresh]);

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    await customFetch("/api/auth/change-password", {
      method: "POST", body: JSON.stringify({ currentPassword, newPassword }),
      responseType: "json", credentials: "include",
    });
    await refresh();
  }, [refresh]);

  const logout = useCallback(async () => {
    try {
      await customFetch("/api/auth/logout", { method: "POST", responseType: "json", credentials: "include" });
    } finally { setAccount(null); }
  }, []);

  const value = useMemo(() => ({
    role, account, isAdmin: role === "admin", isAuthenticated: !!account,
    mustChangePassword: !!account?.mustChangePassword, loading,
    refresh, login, changePassword, logout,
  }), [role, account, loading, refresh, login, changePassword, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
