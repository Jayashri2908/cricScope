/** Shared theme model for the dark (default) and warm light appearances. */
export type Theme = "dark" | "light";

/** localStorage key read by the pre-paint script in app/layout.tsx. */
export const THEME_STORAGE_KEY = "cricscope-theme";

/** Window event fired after a theme change so every client consumer can sync. */
export const THEME_EVENT = "cricscope:theme-change";

export function isTheme(value: unknown): value is Theme {
  return value === "dark" || value === "light";
}
