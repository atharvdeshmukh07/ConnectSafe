"use client";

import React from "react";
import { ActiveView } from "./Navbar";

interface TallyProps {
  label: string;
  count: string | number;
  subtext?: string;
  dot?: string;
  active?: boolean;
  onClick?: () => void;
}

export function TallyCard({ label, count, subtext, dot, active, onClick }: TallyProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex-1 min-w-[200px] rounded-xl border bg-[#111726]/80 p-4 text-left shadow-sm transition-all cursor-pointer ${
        active
          ? "border-sky-500/50 bg-[#141d33] ring-1 ring-sky-500/30"
          : "border-white/[0.08] hover:border-white/20 hover:bg-[#131b2e]"
      }`}
    >
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-2">
          {dot && <span className={`h-2 w-2 rounded-full ${dot}`} />}
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            {label}
          </span>
        </span>
      </div>
      <div className="mt-2 flex items-baseline gap-2">
        <span className="text-2xl sm:text-3xl font-semibold tracking-tight text-white tabular-nums">
          {count}
        </span>
        {subtext && <span className="text-xs text-slate-400">{subtext}</span>}
      </div>
    </button>
  );
}

interface TallyBoardProps {
  activeView: ActiveView;
  onViewChange: (view: ActiveView) => void;
  flightCount?: number;
  onTimePct?: number;
}

export function TallyBoard({ activeView, onViewChange, flightCount = 276287, onTimePct = 79.4 }: TallyBoardProps) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      <TallyCard
        label="Flights in Postgres"
        count={flightCount.toLocaleString()}
        subtext="Real BTS Q1"
        dot="bg-emerald-400"
        active={activeView === "database"}
        onClick={() => onViewChange("database")}
      />
      <TallyCard
        label="Empirical ML Coverage"
        count="95.04%"
        subtext="Target α=0.05"
        dot="bg-sky-400"
        active={activeView === "lab"}
        onClick={() => onViewChange("lab")}
      />
      <TallyCard
        label="Monitored Hubs"
        count="13 Hubs"
        subtext="ORD, ATL, DFW..."
        dot="bg-amber-400"
        active={activeView === "plan"}
        onClick={() => onViewChange("plan")}
      />
      <TallyCard
        label="Connection Pairs"
        count="865+"
        subtext={`${onTimePct}% on-time base`}
        dot="bg-purple-400"
        active={activeView === "plan"}
        onClick={() => onViewChange("plan")}
      />
    </div>
  );
}
