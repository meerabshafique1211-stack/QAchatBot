export { detectIntegration } from "@qa-bot/shared";

export function guessPageType(url: string, title: string): string {
  const path = new URL(url).pathname.toLowerCase();
  const t = title.toLowerCase();
  if (/login|signin|sign-in/.test(path) || /login|sign in/.test(t)) return "auth";
  if (/signup|register/.test(path)) return "auth";
  if (/dashboard|overview|home/.test(path)) return "dashboard";
  if (/settings|preferences|account/.test(path)) return "settings";
  if (/profile/.test(path)) return "profile";
  if (/checkout|cart|payment|billing/.test(path)) return "commerce";
  if (path === "/" || path === "") return "landing";
  return "content";
}

export function guessBusinessModule(url: string): string | null {
  const segments = new URL(url).pathname.split("/").filter(Boolean);
  if (segments.length === 0) return null;
  const first = segments[0].toLowerCase();
  if (["api", "static", "assets", "_next", "fonts"].includes(first)) return null;
  return first.charAt(0).toUpperCase() + first.slice(1).replace(/[-_]/g, " ");
}
