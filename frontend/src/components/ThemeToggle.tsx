"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Sun, Moon } from "lucide-react";
import { Button } from "@/components/ui";

export function ThemeToggle() {
  const [theme, setTheme] = useState<"light" | "dark">("dark");

  const applyTheme = useCallback((next: "light" | "dark") => {
    setTheme(next);
    if (typeof document !== "undefined") {
      document.documentElement.setAttribute("data-theme", next);
      try {
        localStorage.setItem("connectsafe-theme", next);
      } catch {
        // localStorage may be unavailable in private mode
      }
    }
  }, []);

  // Read persisted theme on mount (deferred to avoid sync setState in effect)
  useEffect(() => {
    let saved: "light" | "dark" | null = null;
    try {
      saved = (localStorage.getItem("connectsafe-theme") as "light" | "dark") || null;
    } catch {
      // ignore
    }
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const initial = saved ?? (prefersDark ? "dark" : "dark");

    const timer = setTimeout(() => {
      applyTheme(initial);
    }, 0);
    return () => clearTimeout(timer);
  }, [applyTheme]);

  const toggle = () => {
    applyTheme(theme === "dark" ? "light" : "dark");
  };

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={toggle}
      aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
      className="h-9 px-3"
    >
      {theme === "dark" ? (
        <>
          <Sun className="w-4 h-4" />
          <span className="ml-1.5 text-xs hidden sm:inline">Light</span>
        </>
      ) : (
        <>
          <Moon className="w-4 h-4" />
          <span className="ml-1.5 text-xs hidden sm:inline">Dark</span>
        </>
      )}
    </Button>
  );
}
