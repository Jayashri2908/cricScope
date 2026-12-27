"use client";

import { useCallback, useEffect, useState } from "react";
import { Moon, Sun } from "@phosphor-icons/react/dist/ssr";
import { THEME_EVENT, THEME_STORAGE_KEY, type Theme } from "@/lib/theme";

function readDocumentTheme(): Theme {
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

function writeDocumentTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
}

/**
 * Reads the active theme from <html data-theme> and keeps every consumer in
 * sync. The first client render always assumes dark so SSR markup matches;
 * the effect then adopts the pre-paint theme chosen by the layout script.
 */
export function useTheme() {
  const [theme, setTheme] = useState<Theme>("dark");

  useEffect(() => {
    const sync = () => setTheme(readDocumentTheme());
    sync();

    const onStorage = (event: StorageEvent) => {
      if (event.key !== null && event.key !== THEME_STORAGE_KEY) return;
      const next: Theme = event.newValue === "light" ? "light" : "dark";
      writeDocumentTheme(next);
      window.dispatchEvent(new Event(THEME_EVENT));
    };

    window.addEventListener(THEME_EVENT, sync);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(THEME_EVENT, sync);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const setThemePersisted = useCallback((next: Theme) => {
    writeDocumentTheme(next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Private mode or blocked storage: the choice still applies for this page.
    }
    window.dispatchEvent(new Event(THEME_EVENT));
    setTheme(next);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemePersisted(readDocumentTheme() === "light" ? "dark" : "light");
  }, [setThemePersisted]);

  return { theme, setTheme: setThemePersisted, toggleTheme };
}

/** Nav pill button that flips between India Blue (dark) and Warm Paper (light). */
export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const label = theme === "light" ? "Switch to dark theme" : "Switch to warm light theme";

  return (
    <button
      type="button"
      className="nav-search-btn theme-toggle"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
    >
      {theme === "light" ? (
        <Moon size={17} weight="bold" aria-hidden />
      ) : (
        <Sun size={17} weight="bold" aria-hidden />
      )}
    </button>
  );
}
