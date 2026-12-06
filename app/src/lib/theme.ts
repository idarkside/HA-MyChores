// Theme handling: which look (default "n" or an extra theme a-m), light/dark/auto,
// and an optional custom accent colour from the user's colour picker.
//
// Applied to <html>: data-theme="<id>" (omitted for the default), class "dark" when
// dark tokens should be used, and inline --primary/--ring for a custom accent.
// The choice is cached in localStorage so pages paint in the right theme before
// the user's saved preference has loaded from the server.

export type ThemeId = "n" | "a" | "b" | "c" | "d" | "e" | "f" | "g" | "h" | "i" | "j" | "k" | "l" | "m";
export type ColorMode = "auto" | "light" | "dark";

export interface ThemeInfo {
  id: ThemeId;
  name: string;
  /** "follows" = has a dark version (Dusk), "dark" = always dark, "light" = always light */
  dark: "follows" | "dark" | "light";
  /** preview swatches: background, card, accent */
  swatch: [string, string, string];
}

export const THEMES: ThemeInfo[] = [
  { id: "n", name: "Refined (default)", dark: "follows", swatch: ["#f7f4ef", "#ffffff", "#4f6bed"] },
  { id: "a", name: "Bright and playful", dark: "light", swatch: ["#f4effd", "#ffffff", "#6d5dfc"] },
  { id: "b", name: "Clean and minimal", dark: "light", swatch: ["#fafafa", "#ffffff", "#2563eb"] },
  { id: "c", name: "Dark and bold", dark: "dark", swatch: ["#0b0e14", "#141922", "#22d3ee"] },
  { id: "d", name: "Soft glass", dark: "light", swatch: ["#e9e1ff", "#ffffff", "#8b5cf6"] },
  { id: "e", name: "Quest", dark: "dark", swatch: ["#1f2a44", "#2a3858", "#f97316"] },
  { id: "f", name: "Bold blocks", dark: "light", swatch: ["#fff8e7", "#ffffff", "#ffd23f"] },
  { id: "g", name: "Sticky notes", dark: "light", swatch: ["#f3ead7", "#fff59d", "#2f6fdb"] },
  { id: "h", name: "Warm modern", dark: "follows", swatch: ["#f7f4ef", "#ffffff", "#4f6bed"] },
  { id: "i", name: "Frosted flat", dark: "light", swatch: ["#e6e1f7", "#ffffff", "#7c5cff"] },
  { id: "j", name: "Dusk", dark: "dark", swatch: ["#151922", "#1d2230", "#f5a524"] },
  { id: "k", name: "Day cycle", dark: "light", swatch: ["#f8f8f6", "#ffffff", "#0f766e"] },
  { id: "l", name: "Hero band", dark: "light", swatch: ["#f4f5f8", "#3b5bdb", "#3b5bdb"] },
  { id: "m", name: "Warm day cycle", dark: "follows", swatch: ["#fdf3e1", "#ffffff", "#4f6bed"] },
];

export const ACCENTS = ["#4f6bed", "#7c5cff", "#ff5d8f", "#e5484d", "#f59e0b", "#16a34a", "#0f766e", "#0ea5e9", "#4b0082", "#8b5e3c"];

// Colours the old picker used as "no preference"; treat them as no custom accent.
const LEGACY_DEFAULT_PRIMARY = ["#000000", "#000", ""];

const KEY = "mc-theme";

export interface ThemePrefs { theme: ThemeId; mode: ColorMode; accent: string | null }

export const DEFAULT_PREFS: ThemePrefs = { theme: "n", mode: "auto", accent: null };

export function isValidTheme(t: unknown): t is ThemeId {
  return typeof t === "string" && THEMES.some(x => x.id === t);
}

export function normaliseAccent(hex: unknown): string | null {
  if (typeof hex !== "string" || !/^#[0-9a-f]{6}$/i.test(hex)) return null;
  return LEGACY_DEFAULT_PRIMARY.includes(hex.toLowerCase()) ? null : hex.toLowerCase();
}

export function loadCachedPrefs(): ThemePrefs {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const p = JSON.parse(raw);
    return {
      theme: isValidTheme(p.theme) ? p.theme : "n",
      mode: p.mode === "light" || p.mode === "dark" ? p.mode : "auto",
      accent: normaliseAccent(p.accent),
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function cachePrefs(p: ThemePrefs) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* storage unavailable */ }
}

export function systemPrefersDark(): boolean {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches;
}

export function resolveDark(p: ThemePrefs): boolean {
  const info = THEMES.find(t => t.id === p.theme) ?? THEMES[0];
  if (info.dark === "dark") return true;
  if (info.dark === "light") return false;
  return p.mode === "dark" || (p.mode === "auto" && systemPrefersDark());
}

function hexToHsl(hex: string): string {
  const r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h /= 6;
  }
  return `${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

/** Readable text colour (as HSL tokens) to sit on top of an accent colour. */
function onColour(hex: string): string {
  const r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return lum > 0.6 ? "0 0% 7%" : "0 0% 100%";
}

export function applyTheme(p: ThemePrefs) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (p.theme === "n") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", p.theme);
  root.classList.toggle("dark", resolveDark(p));
  root.style.colorScheme = resolveDark(p) ? "dark" : "light";
  if (p.accent) {
    root.style.setProperty("--primary", hexToHsl(p.accent));
    root.style.setProperty("--ring", hexToHsl(p.accent));
    root.style.setProperty("--primary-foreground", onColour(p.accent));
  } else {
    ["--primary", "--ring", "--primary-foreground"].forEach(v => root.style.removeProperty(v));
  }
}

/** Inline script for <head>: applies the cached theme before first paint (no flash). */
export const THEME_BOOT_SCRIPT = `(function(){try{var p=JSON.parse(localStorage.getItem('${KEY}')||'{}');var d={c:1,e:1,j:1},l={a:1,b:1,d:1,f:1,g:1,i:1,k:1,l:1};var t=p.theme&&p.theme!=='n'?p.theme:null;var r=document.documentElement;if(t)r.setAttribute('data-theme',t);var dark=t&&d[t]?true:t&&l[t]?false:(p.mode==='dark'||(p.mode!=='light'&&window.matchMedia('(prefers-color-scheme: dark)').matches));if(dark)r.classList.add('dark');}catch(e){}})();`;
