"use client";

import { useSyncExternalStore } from "react";

type Theme = "dark" | "light";
const KEY = "pf-theme";
const EVENT = "pf-theme-change";

function read(): Theme {
  if (typeof document === "undefined") return "light";
  return document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
}
function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}
function apply(t: Theme) {
  document.documentElement.setAttribute("data-theme", t);
  try {
    localStorage.setItem(KEY, t);
  } catch {}
  window.dispatchEvent(new Event(EVENT));
}

export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, read, () => "light" as Theme);
  return (
    <div className="theme-toggle" role="group" aria-label="Tema de la interfaz" data-testid="theme-toggle">
      <button type="button" aria-pressed={theme === "dark"} onClick={() => apply("dark")} title="Modo oscuro" data-testid="theme-dark">
        <svg viewBox="0 0 24 24" aria-hidden>
          <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
        </svg>
        <span>Oscuro</span>
      </button>
      <button type="button" aria-pressed={theme === "light"} onClick={() => apply("light")} title="Modo claro" data-testid="theme-light">
        <svg viewBox="0 0 24 24" aria-hidden>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </svg>
        <span>Claro</span>
      </button>
    </div>
  );
}
