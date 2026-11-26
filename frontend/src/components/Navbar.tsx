"use client";

import React, { useEffect, useState } from "react";
import { Plane } from "lucide-react";
import { fetchHealth } from "@/lib/api";
import { HealthResponse } from "@/types";

export type ActiveView = "plan" | "rights" | "assistant";

interface NavbarProps {
  activeView: ActiveView;
  onViewChange: (view: ActiveView) => void;
}

export function Navbar({ activeView, onViewChange }: NavbarProps) {
  const [health, setHealth] = useState<HealthResponse | null>(null);

  useEffect(() => {
    fetchHealth()
      .then((res) => setHealth(res))
      .catch(() => {});
  }, []);

  const isOnline = health?.status === "ok";

  return (
    <header className="border-b border-white/[0.08] bg-[#0c1017]/90 backdrop-blur-md sticky top-0 z-30">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400">
            <Plane className="w-4 h-4 -rotate-45" />
          </div>
          <div>
            <span className="font-semibold text-white tracking-tight text-base">
              ConnectSafe
            </span>
            <span className="hidden sm:inline text-xs text-slate-400 ml-2">
              Flight Transfer Planner
            </span>
          </div>
        </div>

        {/* Clean Center Navigation */}
        <nav className="flex items-center gap-1 bg-white/[0.04] p-1 rounded-xl border border-white/[0.06]">
          <button
            onClick={() => onViewChange("plan")}
            className={`px-4 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
              activeView === "plan"
                ? "bg-white/10 text-white shadow-sm"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Plan Transfer
          </button>

          <button
            onClick={() => onViewChange("rights")}
            className={`px-4 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
              activeView === "rights"
                ? "bg-white/10 text-white shadow-sm"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Passenger Rights
          </button>

          <button
            onClick={() => onViewChange("assistant")}
            className={`px-4 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
              activeView === "assistant"
                ? "bg-white/10 text-white shadow-sm"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            AI Assistant
          </button>
        </nav>

        {/* Right Status */}
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <span
            className={`w-2 h-2 rounded-full ${
              isOnline ? "bg-emerald-400" : "bg-amber-400"
            }`}
          />
          <span className="hidden sm:inline font-mono">
            {isOnline ? "System Ready" : "Connecting..."}
          </span>
        </div>
      </div>
    </header>
  );
}
