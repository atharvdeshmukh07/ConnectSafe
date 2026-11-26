"use client";

import React, { useEffect, useState } from "react";
import {
  Plane,
  ShieldCheck,
  Sparkles,
  Activity,
  Layers,
  Clock,
  PlaneTakeoff,
  BookOpen,
  Bot,
} from "lucide-react";
import { fetchHealth } from "@/lib/api";
import { HealthResponse } from "@/types";

export type NavTab = "recommender" | "simulator" | "policy" | "lab";

interface NavbarProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  isCopilotOpen: boolean;
  onToggleCopilot: () => void;
}

export function Navbar({
  activeTab,
  onTabChange,
  isCopilotOpen,
  onToggleCopilot,
}: NavbarProps) {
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

  const navItems: Array<{
    id: NavTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    accentColor: string;
    badge?: string;
  }> = [
    {
      id: "recommender",
      label: "Flight Recommender",
      icon: PlaneTakeoff,
      accentColor: "emerald",
      badge: "Core",
    },
    {
      id: "simulator",
      label: "Layover Anatomy",
      icon: Clock,
      accentColor: "sky",
    },
    {
      id: "policy",
      label: "DOT Policy Radar",
      icon: BookOpen,
      accentColor: "indigo",
    },
    {
      id: "lab",
      label: "Guarantees & Lab",
      icon: ShieldCheck,
      accentColor: "amber",
    },
  ];

  return (
    <header className="glass-panel sticky top-0 z-40 px-4 sm:px-6 lg:px-8 py-3 border-b border-white/[0.08]">
      <div className="max-w-[1600px] mx-auto flex flex-col md:flex-row items-center justify-between gap-3 md:gap-4">
        {/* Brand & Mission Tag */}
        <div className="flex items-center justify-between w-full md:w-auto">
          <div className="flex items-center gap-3">
            <div className="relative flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-tr from-sky-500 via-indigo-600 to-cyan-400 text-white shadow-lg shadow-sky-500/25 ring-1 ring-white/20">
              <Plane className="w-5 h-5 -rotate-45" />
              <span className="absolute -bottom-1 -right-1 w-3 h-3 rounded-full bg-emerald-500 border-2 border-slate-950 radar-live" />
            </div>

            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-extrabold tracking-tight text-white bg-clip-text text-transparent bg-gradient-to-r from-white via-slate-200 to-sky-300">
                  ConnectSafe
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-sky-500/10 text-sky-400 border border-sky-500/25">
                  Studio
                </span>
                <span className="hidden sm:inline-block text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-300 border border-indigo-500/25">
                  YC W25 &bull; Elip Portfolio
                </span>
              </div>
              <p className="text-[11px] text-slate-400 font-medium hidden sm:block">
                Calibrated Self-Transfer Engine &bull; &ldquo;Good Matches Have Reasons&rdquo;
              </p>
            </div>
          </div>

          {/* Mobile Copilot Trigger */}
          <button
            onClick={onToggleCopilot}
            className="md:hidden flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-sky-500/20 text-sky-300 border border-sky-500/40"
          >
            <Bot className="w-3.5 h-3.5 text-sky-400" />
            <span>AI Copilot</span>
          </button>
        </div>

        {/* Center Primary Workspaces Switcher */}
        <nav className="flex items-center gap-1.5 p-1 rounded-2xl bg-slate-950/80 border border-white/[0.08] shadow-inner overflow-x-auto max-w-full no-scrollbar">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
                  isActive
                    ? "bg-gradient-to-r from-sky-500/25 to-blue-600/25 text-white border border-sky-500/40 shadow-md shadow-sky-500/15"
                    : "text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]"
                }`}
              >
                <Icon
                  className={`w-3.5 h-3.5 ${
                    isActive ? "text-sky-400" : "text-slate-400"
                  }`}
                />
                <span>{item.label}</span>
                {item.badge && (
                  <span className="text-[9px] uppercase px-1.5 py-0.2 rounded-md bg-emerald-500/20 text-emerald-300 font-mono">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Right Controls: Telemetry + Copilot Toggle + Elip Link */}
        <div className="hidden md:flex items-center gap-2.5">
          {/* BTS Telemetry */}
          <div className="hidden xl:flex items-center gap-2 text-xs text-slate-300 px-3 py-1.5 rounded-xl bg-slate-900/80 border border-white/[0.08] shadow-sm">
            <Layers className="w-3.5 h-3.5 text-sky-400" />
            <span className="text-[11px] font-mono">BTS 2024 (ORD&bull;ATL)</span>
          </div>

          {/* Engine Status */}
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
              {loading ? "Checking..." : isOnline ? "Engine Ready" : "Offline"}
            </span>
          </div>

          {/* AI Copilot Slide-Over Button */}
          <button
            onClick={onToggleCopilot}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
              isCopilotOpen
                ? "bg-sky-500 text-slate-950 border-sky-400 shadow-lg shadow-sky-500/25 ring-2 ring-sky-400/40"
                : "bg-gradient-to-r from-sky-500/20 via-indigo-500/20 to-purple-500/20 hover:from-sky-500/30 hover:to-indigo-500/30 text-sky-300 border-sky-500/35 shadow-sm"
            }`}
          >
            <Bot className="w-3.5 h-3.5" />
            <span>AI Copilot</span>
            <span className="w-2 h-2 rounded-full bg-emerald-400 radar-live" />
          </button>

          {/* Apply Link */}
          <a
            href="https://dashboard.tryelip.ai/jobs/PsnWr"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white transition-all shadow-md shadow-sky-500/25 ring-1 ring-white/20 hover:scale-[1.02] active:scale-[0.98]"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Elip Role</span>
          </a>
        </div>
      </div>
    </header>
  );
}
