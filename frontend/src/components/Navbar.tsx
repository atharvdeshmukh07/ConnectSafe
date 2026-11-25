"use client";

import React, { useEffect, useState } from "react";
import { Plane, ShieldCheck, Sparkles, Activity, Layers } from "lucide-react";
import { fetchHealth } from "@/lib/api";
import { HealthResponse } from "@/types";

export function Navbar() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchHealth()
      .then((res) => {
        setHealth(res);
        setLoading(false);
      })
      .catch(() => {
        setLoading(false);
      });
  }, []);

  const isOnline = health?.status === "ok";

  return (
    <header className="glass-panel sticky top-0 z-50 px-5 lg:px-8 py-3.5 border-b border-white/[0.08]">
      <div className="max-w-[1600px] mx-auto flex items-center justify-between">
        {/* Brand */}
        <div className="flex items-center gap-3.5">
          <div className="relative flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-tr from-sky-500 via-indigo-600 to-cyan-400 text-white shadow-lg shadow-sky-500/25 ring-1 ring-white/20">
            <Plane className="w-5 h-5 -rotate-45" />
            <span className="absolute -bottom-1 -right-1 w-3 h-3 rounded-full bg-emerald-500 border-2 border-slate-950 radar-live" />
          </div>

          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-extrabold tracking-tight text-white bg-clip-text text-transparent bg-gradient-to-r from-white via-slate-200 to-sky-300">
                ConnectSafe
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-sky-500/10 text-sky-400 border border-sky-500/25 shadow-sm">
                Studio
              </span>
              <span className="hidden sm:inline-block text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-300 border border-indigo-500/25">
                YC W25 &bull; Elip Portfolio
              </span>
            </div>
            <p className="text-[11px] text-slate-400 font-medium">
              Calibrated Flight Transfer Engine &amp; Reasoned Recommender
            </p>
          </div>
        </div>

        {/* Telemetry Chips */}
        <div className="flex items-center gap-2.5">
          {/* BTS Model Pill */}
          <div className="hidden md:flex items-center gap-2 text-xs text-slate-300 px-3 py-1.5 rounded-xl bg-slate-900/80 border border-white/[0.08] shadow-sm">
            <Layers className="w-3.5 h-3.5 text-sky-400" />
            <span className="text-[11px] font-mono">BTS BTS-2M (ORD&bull;ATL)</span>
          </div>

          {/* Conformal Guarantee Pill */}
          <div className="hidden lg:flex items-center gap-2 text-xs text-slate-300 px-3 py-1.5 rounded-xl bg-slate-900/80 border border-white/[0.08] shadow-sm">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span className="text-[11px] font-mono">Conformal &alpha;=0.05</span>
          </div>

          {/* Server Health Status */}
          <div className="flex items-center gap-2 text-xs px-3 py-1.5 rounded-xl bg-slate-900/90 border border-white/[0.08] shadow-sm">
            <Activity
              className={`w-3.5 h-3.5 ${
                loading
                  ? "text-amber-400 animate-spin"
                  : isOnline
                  ? "text-emerald-400"
                  : "text-rose-400"
              }`}
            />
            <span className="text-[11px] font-semibold text-slate-200">
              {loading ? "Checking..." : isOnline ? "Engine Ready" : "Backend Offline"}
            </span>
          </div>

          {/* Apply / Role Link */}
          <a
            href="https://dashboard.tryelip.ai/jobs/PsnWr"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white transition-all shadow-md shadow-sky-500/25 ring-1 ring-white/20 hover:scale-[1.02] active:scale-[0.98]"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Elip Application</span>
            <span className="sm:hidden">Elip</span>
          </a>
        </div>
      </div>
    </header>
  );
}
