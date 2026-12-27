"use client";

import React, { useEffect, useState } from "react";
import { Plane, Calendar, ShieldCheck, MessageSquare, CheckCircle2, Clock, Minimize2 } from "lucide-react";
import { fetchHealth } from "@/lib/api";
import { HealthResponse } from "@/types";
import { ThemeToggle } from "@/components/ThemeToggle";

export type ActiveView = "plan" | "flights" | "rights" | "assistant" | "trips" | "compare";

interface NavbarProps {
  activeView: ActiveView;
  onViewChange: (view: ActiveView) => void;
}

export function Navbar({ activeView, onViewChange }: NavbarProps) {
  const [health, setHealth] = useState<HealthResponse | null>(null);

  useEffect(() => {
    let active = true;
    fetchHealth()
      .then((res) => {
        if (active) setHealth(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const isOnline = health?.status === "ok";

  const navItems: { id: ActiveView; label: string; icon: React.ElementType }[] = [
    { id: "plan", label: "Plan Transfer", icon: Plane },
    { id: "flights", label: "Flight Schedules", icon: Calendar },
    { id: "rights", label: "Passenger Rights", icon: ShieldCheck },
    { id: "assistant", label: "Travel Assistant", icon: MessageSquare },
    { id: "trips", label: "My Trips", icon: Clock },
    { id: "compare", label: "Compare Hubs", icon: Minimize2 },
  ];

  return (
    <header className="border-b border-white/[0.08] bg-[#0c1017]/95 backdrop-blur-md sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Brand */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400">
            <Plane className="w-5 h-5 -rotate-45" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-white tracking-tight text-base sm:text-lg">
                ConnectSafe
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-sky-500/10 text-sky-400 border border-sky-500/20">
                Live
              </span>
            </div>
            <p className="hidden sm:block text-[11px] text-slate-400">
              Smart Connection Buffers for Separate Flight Tickets
            </p>
          </div>
        </div>

        {/* Consumer Nav Tabs */}
        <nav className="hidden md:flex items-center gap-1 bg-white/[0.04] p-1 rounded-xl border border-white/[0.06]">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onViewChange(item.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all cursor-pointer ${
                  active
                    ? "bg-white/10 text-white shadow-sm ring-1 ring-white/10"
                    : "text-slate-400 hover:text-slate-200 hover:bg-white/[0.02]"
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? "text-sky-400" : "text-slate-400"}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Mobile Nav Switcher */}
        <div className="md:hidden flex items-center">
          <select
            value={activeView}
            onChange={(e) => onViewChange(e.target.value as ActiveView)}
            className="bg-[#161d2d] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
            aria-label="Switch view"
          >
            {navItems.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        {/* Clean Status Pill */}
        <div className="shrink-0 flex items-center gap-2 text-xs">
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.03] border border-white/[0.06]">
            <CheckCircle2 className={`w-3.5 h-3.5 ${isOnline ? "text-emerald-400" : "text-slate-400"}`} />
            <span className="text-[11px] font-medium text-slate-300">
              {isOnline ? "Live Flight Feed Connected" : "Connecting..."}
            </span>
          </div>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
