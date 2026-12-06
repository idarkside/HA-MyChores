"use client";

import { useEffect, useRef, useState } from "react";
import {
  Inter, Nunito, Space_Grotesk, Plus_Jakarta_Sans, Fredoka, Archivo, Archivo_Black,
  Patrick_Hand, Caveat, Outfit, DM_Sans, Manrope,
} from "next/font/google";
import "./globals.css";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Toaster } from "@/components/ui/toaster";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { api, post } from "@/lib/api";
import Logo from "@/components/Logo";
import NotificationsDialog, { PwaSync } from "@/components/NotificationsDialog";
import {
  ACCENTS, THEMES, THEME_BOOT_SCRIPT, applyTheme, cachePrefs, isValidTheme, loadCachedPrefs, normaliseAccent,
  type ColorMode, type ThemeId, type ThemePrefs,
} from "@/lib/theme";

// Inter is the default font and is preloaded; theme fonts load only when a theme uses them.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const nunito = Nunito({ subsets: ["latin"], variable: "--font-nunito", preload: false });
const space = Space_Grotesk({ subsets: ["latin"], variable: "--font-space", preload: false });
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta", preload: false });
const fredoka = Fredoka({ subsets: ["latin"], variable: "--font-fredoka", preload: false });
const archivo = Archivo({ subsets: ["latin"], variable: "--font-archivo", preload: false });
const archivoBlack = Archivo_Black({ subsets: ["latin"], weight: "400", variable: "--font-archivo-black", preload: false });
const patrick = Patrick_Hand({ subsets: ["latin"], weight: "400", variable: "--font-patrick", preload: false });
const caveat = Caveat({ subsets: ["latin"], variable: "--font-caveat", preload: false });
const outfit = Outfit({ subsets: ["latin"], variable: "--font-outfit", preload: false });
const dmsans = DM_Sans({ subsets: ["latin"], variable: "--font-dmsans", preload: false });
const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope", preload: false });
const FONT_VARS = [inter, nunito, space, jakarta, fredoka, archivo, archivoBlack, patrick, caveat, outfit, dmsans, manrope].map(f => f.variable).join(" ");

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="theme-color" content="#4f6bed" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="MyChores" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body className={FONT_VARS}>
        <AuthProvider>
          <ThemeSync />
          <PwaSync />
          <Navigation>{children}</Navigation>
          <Toaster />
        </AuthProvider>
      </body>
    </html>
  );
}

/* ---------------- theme ---------------- */

// Shared so the Appearance panel can read and update the current prefs.
let currentPrefs: ThemePrefs = { theme: "n", mode: "auto", accent: null };
const listeners = new Set<(p: ThemePrefs) => void>();
function setPrefs(p: ThemePrefs) {
  currentPrefs = p;
  applyTheme(p);
  cachePrefs(p);
  listeners.forEach(l => l(p));
}
function usePrefs(): ThemePrefs {
  const [p, setP] = useState(currentPrefs);
  useEffect(() => { listeners.add(setP); setP(currentPrefs); return () => { listeners.delete(setP); }; }, []);
  return p;
}

function ThemeSync() {
  const { user } = useAuth();

  // Device cache first, then follow the phone's light/dark switch while in "auto".
  useEffect(() => {
    setPrefs(loadCachedPrefs());
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyTheme(currentPrefs);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  // When someone logs in, load their saved theme so it follows them between devices.
  useEffect(() => {
    if (!user?.user_id) return;
    api("/api/user/theme")
      .then(r => (r.ok ? r.json() : null))
      .then(d => {
        if (!d) return;
        setPrefs({ theme: isValidTheme(d.theme) ? d.theme : "n", mode: d.mode === "light" || d.mode === "dark" ? d.mode : "auto", accent: normaliseAccent(d.accent) });
      })
      .catch(() => { /* keep cached theme */ });
  }, [user?.user_id]);

  return null;
}

async function saveTheme(userId: number | undefined, patch: Partial<ThemePrefs>) {
  setPrefs({ ...currentPrefs, ...patch });
  if (!userId) return;
  await post("/api/user/theme", patch).catch(() => {});
}

function AppearanceDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { user } = useAuth();
  const prefs = usePrefs();
  const info = THEMES.find(t => t.id === prefs.theme) ?? THEMES[0];
  const save = (patch: Partial<ThemePrefs>) => saveTheme(user?.user_id, patch);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader><DialogTitle>Appearance</DialogTitle></DialogHeader>

        <section className="grid gap-2">
          <h3 className="text-sm font-semibold text-muted-foreground">Light or dark</h3>
          <div className="grid grid-cols-3 gap-1 rounded-xl border bg-muted p-1" role="radiogroup" aria-label="Light or dark">
            {(["auto", "light", "dark"] as ColorMode[]).map(m => (
              <button key={m} role="radio" aria-checked={prefs.mode === m} disabled={info.dark !== "follows"}
                onClick={() => save({ mode: m })}
                className={`tap rounded-lg px-3 py-2 text-sm font-medium disabled:opacity-50 ${prefs.mode === m ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}>
                {m === "auto" ? "Auto" : m === "light" ? "Light" : "Dark"}
              </button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            {info.dark === "follows" ? "Auto matches your phone's setting." : `${info.name} is always ${info.dark}.`}
          </p>
        </section>

        <section className="grid gap-2">
          <h3 className="text-sm font-semibold text-muted-foreground">Theme</h3>
          <div className="grid grid-cols-2 gap-2">
            {THEMES.map(t => (
              <button key={t.id} onClick={() => save({ theme: t.id as ThemeId })} aria-pressed={prefs.theme === t.id}
                className={`tap flex items-center gap-3 rounded-xl border p-2 text-left text-sm ${prefs.theme === t.id ? "border-primary ring-2 ring-primary/30" : "hover:bg-accent"}`}>
                <span className="relative h-9 w-9 shrink-0 overflow-hidden rounded-lg border" style={{ background: t.swatch[0] }} aria-hidden="true">
                  <span className="absolute bottom-1 left-1 h-4 w-5 rounded" style={{ background: t.swatch[1] }} />
                  <span className="absolute right-1 top-1 h-3 w-3 rounded-full" style={{ background: t.swatch[2] }} />
                </span>
                <span className="font-medium leading-tight">{t.name}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="grid gap-2">
          <h3 className="text-sm font-semibold text-muted-foreground">Accent colour</h3>
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={() => save({ accent: null })} aria-pressed={!prefs.accent}
              className={`tap rounded-full border px-3 text-sm ${!prefs.accent ? "border-primary ring-2 ring-primary/30" : ""}`}>Theme colour</button>
            {ACCENTS.map(c => (
              <button key={c} onClick={() => save({ accent: c })} aria-label={`Accent ${c}`} aria-pressed={prefs.accent === c}
                className={`h-9 w-9 rounded-full border-2 ${prefs.accent === c ? "border-foreground" : "border-card"}`}
                style={{ background: c, boxShadow: "0 0 0 1px hsl(var(--border))" }} />
            ))}
            <label className="relative h-9 w-9 cursor-pointer overflow-hidden rounded-full border" title="Pick any colour"
              style={{ background: "conic-gradient(red, yellow, lime, cyan, blue, magenta, red)" }}>
              <span className="sr-only">Pick any colour</span>
              <input type="color" className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                value={prefs.accent || "#4f6bed"} onChange={e => save({ accent: e.target.value })} />
            </label>
          </div>
        </section>
      </DialogContent>
    </Dialog>
  );
}

/* ---------------- navigation ---------------- */

function UserMenu({ onAppearance, onPassword, onNotifications }: { onAppearance: () => void; onPassword: () => void; onNotifications: () => void }) {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent | TouchEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close);
    document.addEventListener("touchstart", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("touchstart", close); document.removeEventListener("keydown", esc); };
  }, []);

  const item = "tap flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm hover:bg-accent";
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen(o => !o)} aria-haspopup="menu" aria-expanded={open} aria-label="Account menu"
        className="grid h-10 w-10 place-items-center rounded-full bg-primary/15 text-sm font-semibold text-foreground">
        {user?.name?.[0]?.toUpperCase() ?? "?"}
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-[calc(100%+6px)] z-50 w-56 rounded-xl border bg-popover p-1 text-popover-foreground shadow-lg">
          <div className="px-3 py-2 text-xs text-muted-foreground">Signed in as <b className="text-foreground">{user?.name}</b></div>
          <button role="menuitem" className={item} onClick={() => { setOpen(false); onAppearance(); }}>🎨 Appearance</button>
          <button role="menuitem" className={item} onClick={() => { setOpen(false); onNotifications(); }}>🔔 Notifications</button>
          <button role="menuitem" className={item} onClick={() => { setOpen(false); onPassword(); }}>🔑 Change password</button>
          <button role="menuitem" className={item} onClick={() => { setOpen(false); logout(); }}>🚪 Log out</button>
        </div>
      )}
    </div>
  );
}

function Navigation({ children }: { children: React.ReactNode }) {
  const { user, isAdmin } = useAuth();
  const pathname = usePathname();
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const { toast } = useToast();

  const handleChangePassword = async () => {
    try {
      const res = await post("/api/accounts/change-password", { new_password: newPassword });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      toast({ title: "Password changed" });
      setNewPassword(""); setConfirmPassword(""); setPasswordOpen(false);
    } catch {
      toast({ title: "Couldn't change your password", description: "Try again in a moment.", variant: "destructive" });
    }
  };

  // The login page draws its own full-screen layout.
  const showNav = !!user && pathname !== "/" && pathname !== "/setup";
  const home = isAdmin ? "/admin" : "/dashboard";

  return (
    <>
      {showNav && (
        <nav className="mc-nav sticky top-0 z-40 flex items-center justify-between gap-3 border-b bg-card/90 px-4 py-2 backdrop-blur supports-[backdrop-filter]:bg-card/75"
          style={{ paddingTop: "max(0.5rem, env(safe-area-inset-top))" }}>
          <Link href={home} className="flex items-center gap-2 font-semibold">
            <Logo size={28} title="" />
            MyChores
          </Link>
          <div className="flex items-center gap-2">
            {isAdmin && (
              <Link href={pathname?.startsWith("/admin") ? "/dashboard" : "/admin"}
                className="tap hidden items-center rounded-lg px-3 text-sm font-medium text-muted-foreground hover:bg-accent sm:inline-flex">
                {pathname?.startsWith("/admin") ? "Dashboard" : "Admin"}
              </Link>
            )}
            <UserMenu onAppearance={() => setAppearanceOpen(true)} onPassword={() => setPasswordOpen(true)} onNotifications={() => setNotificationsOpen(true)} />
          </div>
        </nav>
      )}
      {children}

      <AppearanceDialog open={appearanceOpen} onOpenChange={setAppearanceOpen} />
      <NotificationsDialog open={notificationsOpen} onOpenChange={setNotificationsOpen} />

      <Dialog open={passwordOpen} onOpenChange={setPasswordOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Change password</DialogTitle></DialogHeader>
          <Input type="password" autoComplete="new-password" placeholder="New password" value={newPassword} onChange={e => setNewPassword(e.target.value)} className="h-12" />
          <Input type="password" autoComplete="new-password" placeholder="Confirm new password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} className="h-12" />
          {confirmPassword && newPassword !== confirmPassword && <p className="text-sm text-off">The passwords don't match.</p>}
          <Button onClick={handleChangePassword} className="h-12" disabled={!newPassword || newPassword !== confirmPassword}>Update password</Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
