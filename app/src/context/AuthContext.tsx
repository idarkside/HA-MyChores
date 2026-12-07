"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, post } from "@/lib/api";

// Everyone's account as the API returns it (no password).
export interface PcSummary { host: string; port: number; has_password: boolean; has_pin: boolean; press_enter: boolean; lock_keys: "win_l" | "ctrl_alt_del"; lock_when_time_ends: boolean; locked_sensor: string | null }

export interface User {
  user_id: number;
  username: string;
  name: string;
  dob: string | null;
  is_admin: boolean;
  grounded: boolean;
  internet_Enabled: boolean;
  Current_Internet_Status: boolean;
  extra_time_end: string | null;
  holiday_mode: boolean;
  override: boolean;
  unifi_wlan_id: string | null;
  unifi_wlan_name: string | null;
  /** Home Assistant entities this child's Wi-Fi switches (parents' list only). */
  ha_entities: string[];
  vacuum_entity: string | null;
  vacuum_robot: string | null;
  pc?: PcSummary | null;
}

interface AuthContextType {
  /** The signed-in user, or null. */
  user: User | null;
  /** False until the session has been checked with the server. */
  authReady: boolean;
  isAdmin: boolean;
  /** The household's timezone (from Home Assistant), for showing times. */
  timeZone: string | undefined;
  /** Resolves true when signed in, false when the details were wrong or the server failed. */
  // true, or the message to show
  login: (username: string, password: string) => Promise<true | string>;
  /** Resolves to null on success, otherwise a message to show. */
  register: (username: string, password: string) => Promise<string | null>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  /** Parents: every account in the household. */
  users: User[];
  setUsers: (users: User[]) => void;
  GetUsers: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider");
  return context;
};

// Log out after this long without a tap or key press (shared family devices).
const SESSION_TIMEOUT = 10 * 60 * 1000;
const SESSION_EXPIRES_KEY = "mychores_session_expires_at";

const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [timeZone, setTimeZone] = useState<string | undefined>(undefined);
  const [users, setUsers] = useState<User[]>([]);
  const [authReady, setAuthReady] = useState(false);
  const isAdmin = !!user?.is_admin;

  const logout = useCallback(() => {
    post("/api/auth/logout", {}).catch(() => {});
    localStorage.removeItem(SESSION_EXPIRES_KEY);
    setUser(null);
    setUsers([]);
  }, []);

  const GetUsers = useCallback(async () => {
    try {
      const r = await api("/api/accounts/allusers");
      if (r.ok) setUsers(await r.json());
    } catch (e) {
      console.error("Couldn't load accounts:", e);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const r = await api("/api/auth/me");
      if (r.ok) {
        const d = await r.json();
        setUser(d.user);
        setTimeZone(d.timeZone);
      } else if (r.status === 401) {
        setUser(null);
      }
    } catch {
      /* offline: keep what we have */
    }
  }, []);

  // Restore the session from the cookie.
  useEffect(() => {
    const expired = Number(localStorage.getItem(SESSION_EXPIRES_KEY) || 0);
    if (expired && Date.now() > expired) {
      logout();
      setAuthReady(true);
      return;
    }
    refreshUser().finally(() => setAuthReady(true));
  }, [refreshUser, logout]);

  // Parents need everyone's accounts.
  useEffect(() => {
    if (authReady && user?.is_admin && users.length === 0) GetUsers();
  }, [authReady, user?.is_admin, users.length, GetUsers]);

  // Inactivity logout.
  useEffect(() => {
    if (!authReady || !user) return;
    const bump = () => localStorage.setItem(SESSION_EXPIRES_KEY, String(Date.now() + SESSION_TIMEOUT));
    const check = () => {
      const at = Number(localStorage.getItem(SESSION_EXPIRES_KEY) || 0);
      if (at && Date.now() > at) logout();
    };
    bump();
    const events = ["mousemove", "keydown", "click", "scroll", "touchstart"];
    events.forEach(e => window.addEventListener(e, bump, { passive: true }));
    const interval = setInterval(check, 30_000);
    return () => {
      events.forEach(e => window.removeEventListener(e, bump));
      clearInterval(interval);
    };
  }, [user, authReady, logout]);

  const login = async (username: string, password: string) => {
    try {
      const r = await post("/api/auth/login", { username, password });
      if (!r.ok) return (await r.json().catch(() => ({}))).error || "Couldn't log in right now.";
      const d = await r.json();
      localStorage.setItem(SESSION_EXPIRES_KEY, String(Date.now() + SESSION_TIMEOUT));
      setUser(d.user);
      setTimeZone(d.timeZone);
      if (d.user?.is_admin) GetUsers();
      return true;
    } catch (error) {
      console.error("Login error:", error);
      return "Couldn't reach MyChores. Check your connection.";
    }
  };

  const register = async (username: string, password: string) => {
    try {
      const r = await post("/api/accounts/register", { username, password });
      if (r.ok) return null;
      const d = await r.json().catch(() => ({}));
      return d.error || "Couldn't create that account.";
    } catch {
      return "Couldn't create that account.";
    }
  };

  return (
    <AuthContext.Provider value={{ user, authReady, isAdmin, timeZone, login, register, logout, refreshUser, users, setUsers, GetUsers }}>
      {children}
    </AuthContext.Provider>
  );
};

export { AuthProvider, AuthContext };
