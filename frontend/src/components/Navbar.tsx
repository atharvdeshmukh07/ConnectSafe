"use client";

import React, { useEffect, useState } from "react";
import { Plane, ShieldCheck, Sparkles, Activity } from "lucide-react";
import { fetchHealth } from "@/lib/api";

export function Navbar() {
  const [online, setOnline] = useState<boolean | null>(null);

  useEffect(() => {
    fetchHealth()
      .then((res) => setOnline(res.status === "ok"))
      .catch(() => setOnline(false));
  }, []);

  return (
    <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur-md sticky top-0 z-50 px-6 py-3.5 flex items-center justify-between">
      <div className="flex items-center gap-3">
        <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-tr from-sky-600 to-indigo-600 text-white shadow-lg shadow-sky-500/20">
          <Plane className="w-5 h-5 -rotate-45" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-bold tracking-tight text-white">ConnectSafe</h1>
            <span className="text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-sky-500/10 text-sky-400 border border-sky-500/20">
              YC W25 &bull; Elip Portfolio
            </span>
          </div>
          <p className="text-xs text-slate-400">
            Calibrated Connection Buffers &amp; Reasoned Flight Recommender
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="hidden sm:flex items-center gap-2 text-xs text-slate-400 px-3 py-1.5 rounded-lg bg-slate-800/60 border border-slate-700/50">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <span>BTS Conformal LightGBM (v1.0)</span>
        </div>

        <div className="flex items-center gap-2 text-xs px-3 py-1.5 rounded-lg bg-slate-800/80 border border-slate-700/60">
          <Activity
            className={`w-3.5 h-3.5 ${
              online === null
                ? "text-amber-400 animate-pulse"
                : online
                ? "text-emerald-400"
                : "text-rose-400"
            }`}
          />
          <span className="text-slate-300 font-medium">
            {online === null ? "Connecting..." : online ? "Backend Active" : "Backend Offline"}
          </span>
        </div>

        <a
          href="https://dashboard.tryelip.ai/jobs/PsnWr"
          target="_blank"
          rel="noreferrer"
          className="hidden md:flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white transition-all shadow-md shadow-sky-500/20"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Elip Role</span>
        </a>
      </div>
    </header>
  );
}
