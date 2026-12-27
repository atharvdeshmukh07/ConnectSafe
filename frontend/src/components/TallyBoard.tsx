"use client";

import React from "react";
import { ShieldCheck, Compass, Clock, MapPin } from "lucide-react";
import { ActiveView } from "./Navbar";

interface TallyProps {
  label: string;
  count: string | number;
  subtext: string;
  badge: string;
  icon: React.ElementType;
  colorScheme: "sky" | "emerald" | "amber" | "purple";
  active?: boolean;
  onClick?: () => void;
}

export function TallyCard({
  label,
  count,
  subtext,
  badge,
  icon: Icon,
  colorScheme,
  active,
  onClick,
}: TallyProps) {
  const styles = {
    sky: {
      border: "border-sky-500/30",
      activeBg: "bg-sky-500/10",
      iconBg: "bg-sky-500/15 text-sky-400",
      badge: "bg-sky-500/15 text-sky-300 border-sky-500/30",
      glow: "hover:border-sky-500/50 hover:shadow-sky-500/10",
    },
    emerald: {
      border: "border-emerald-500/30",
      activeBg: "bg-emerald-500/10",
      iconBg: "bg-emerald-500/15 text-emerald-400",
      badge: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
      glow: "hover:border-emerald-500/50 hover:shadow-emerald-500/10",
    },
    amber: {
      border: "border-amber-500/30",
      activeBg: "bg-amber-500/10",
      iconBg: "bg-amber-500/15 text-amber-400",
      badge: "bg-amber-500/15 text-amber-300 border-amber-500/30",
      glow: "hover:border-amber-500/50 hover:shadow-amber-500/10",
    },
    purple: {
      border: "border-purple-500/30",
      activeBg: "bg-purple-500/10",
      iconBg: "bg-purple-500/15 text-purple-400",
      badge: "bg-purple-500/15 text-purple-300 border-purple-500/30",
      glow: "hover:border-purple-500/50 hover:shadow-purple-500/10",
    },
  }[colorScheme];

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`flex-1 rounded-2xl border p-5 sm:p-6 text-left shadow-lg backdrop-blur-xl transition-all duration-200 cursor-pointer ${
        active
          ? `${styles.border} ${styles.activeBg} ring-2 ring-sky-500/40`
          : `border-white/[0.08] bg-[#0d1424]/80 ${styles.glow}`
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${styles.iconBg}`}>
          <Icon className="w-5 h-5" />
        </div>
        <span className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full border ${styles.badge}`}>
          {badge}
        </span>
      </div>

      <div className="mt-4 space-y-1">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 block">
          {label}
        </span>
        <div className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white tabular-nums">
          {count}
        </div>
        <p className="text-xs text-slate-400 pt-1">
          {subtext}
        </p>
      </div>
    </button>
  );
}

interface TallyBoardProps {
  activeView: ActiveView;
  onViewChange: (view: ActiveView) => void;
}

export function TallyBoard({ activeView, onViewChange }: TallyBoardProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
      <TallyCard
        label="Protected Transfer Routes"
        count="865+ Routes"
        subtext="Calibrated self-transfer connection pairs"
        badge="Live Network"
        icon={Compass}
        colorScheme="sky"
        active={activeView === "plan"}
        onClick={() => onViewChange("plan")}
      />
      <TallyCard
        label="Connection Reliability"
        count="95.0% Guaranteed"
        subtext="Zero missed flights at calibrated buffer"
        badge="Empirical"
        icon={ShieldCheck}
        colorScheme="emerald"
        active={activeView === "plan"}
        onClick={() => onViewChange("plan")}
      />
      <TallyCard
        label="Average Delay Cushion"
        count="+45 Minutes"
        subtext="Added buffer against tarmac & weather holds"
        badge="Safety Buffer"
        icon={Clock}
        colorScheme="amber"
        active={activeView === "plan"}
        onClick={() => onViewChange("plan")}
      />
      <TallyCard
        label="Supported Transit Hubs"
        count="13 Major Hubs"
        subtext="ORD, ATL, DFW, DEN, LAX, JFK, MIA..."
        badge="Active Hubs"
        icon={MapPin}
        colorScheme="purple"
        active={activeView === "flights"}
        onClick={() => onViewChange("flights")}
      />
    </div>
  );
}
