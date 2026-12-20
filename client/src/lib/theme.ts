export type Theme = "light" | "dark" | "system";

export const THEME_OPTIONS: readonly Theme[] = ["light", "dark", "system"];

const THEME_KEY = "theme";
const DARK_QUERY = "(prefers-color-scheme: dark)";

export function readTheme(): Theme {
  const saved = window.localStorage.getItem(THEME_KEY);
  return THEME_OPTIONS.find((theme) => theme === saved) ?? "system";
}

export function applyTheme(theme: Theme): void {
  const dark = theme === "dark" || (theme === "system" && window.matchMedia(DARK_QUERY).matches);
  document.documentElement.classList.toggle("dark", dark);
}

export function saveTheme(theme: Theme): void {
  window.localStorage.setItem(THEME_KEY, theme);
  applyTheme(theme);
}

export function followSystemTheme(): () => void {
  const media = window.matchMedia(DARK_QUERY);
  const onChange = (): void => {
    if (readTheme() === "system") applyTheme("system");
  };
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}
