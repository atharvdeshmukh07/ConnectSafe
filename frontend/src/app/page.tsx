"use client";

import React, { useState } from "react";
import { Navbar, NavTab } from "@/components/Navbar";
import { FlightRecommender } from "@/components/FlightRecommender";
import { BufferCalculator } from "@/components/BufferCalculator";
import { PolicySearch } from "@/components/PolicySearch";
import { PreferencesAndMetrics } from "@/components/PreferencesAndMetrics";
import { ChatPanel } from "@/components/ChatPanel";
import {
  ShieldCheck,
  Database,
  Clock,
  Sparkles,
  Bot,
  Layers,
  ChevronRight,
} from "lucide-react";

export default function Home() {
  const [activeTab, setActiveTab] = useState<NavTab>("recommender");
  const [isCopilotOpen, setIsCopilotOpen] = useState(false);

  return (
    <div className="flex flex-col min-h-screen bg-[#060913] text-slate-100 selection:bg-sky-500 selection:text-white">
      {/* Top Navigation */}
      <Navbar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        isCopilotOpen={isCopilotOpen}
        onToggleCopilot={() => setIsCopilotOpen((prev) => !prev)}
      />

      {/* Main Workspace Area (Full-Width, Symmetrical) */}
      <main className="flex-1 w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Telemetry & Assurance Banner */}
        <section aria-label="Assurance Telemetry" className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
          {/* Stat 1 */}
          <div className="glass-panel p-4 rounded-2xl flex items-center gap-3.5 border-white/[0.08] hover:border-emerald-500/30 transition-all">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center text-emerald-400 shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
                Empirical Coverage
              </span>
              <span className="text-base sm:text-lg font-black text-white font-mono">
                95.0% <span className="text-xs font-normal text-emerald-400">(&alpha;=0.05)</span>
              </span>
            </div>
          </div>

          {/* Stat 2 */}
          <div className="glass-panel p-4 rounded-2xl flex items-center gap-3.5 border-white/[0.08] hover:border-sky-500/30 transition-all">
            <div className="w-10 h-10 rounded-xl bg-sky-500/10 border border-sky-500/25 flex items-center justify-center text-sky-400 shrink-0">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
                Authentic BTS Records
              </span>
              <span className="text-base sm:text-lg font-black text-white font-mono">
                1.65M <span className="text-xs font-normal text-sky-400">Flights</span>
              </span>
            </div>
          </div>

          {/* Stat 3 */}
          <div className="glass-panel p-4 rounded-2xl flex items-center gap-3.5 border-white/[0.08] hover:border-amber-500/30 transition-all">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-400 shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
                Safe Layover Window
              </span>
              <span className="text-base sm:text-lg font-black text-white font-mono">
                85 &ndash; 120 <span className="text-xs font-normal text-amber-400">min</span>
              </span>
            </div>
          </div>

          {/* Stat 4 */}
          <div className="glass-panel p-4 rounded-2xl flex items-center gap-3.5 border-white/[0.08] hover:border-indigo-500/30 transition-all">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/25 flex items-center justify-center text-indigo-400 shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
                Quote Hallucination
              </span>
              <span className="text-base sm:text-lg font-black text-white font-mono">
                0.0% <span className="text-xs font-normal text-indigo-400">Verbatim</span>
              </span>
            </div>
          </div>
        </section>

        {/* View Header Breadcrumb & Quick Switch Info */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
            <span className="text-slate-500">ConnectSafe Studio</span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-600" />
            <span className="text-white font-bold capitalize">
              {activeTab === "recommender"
                ? "Self-Transfer Flight Recommender"
                : activeTab === "simulator"
                ? "Layover Anatomy & Risk Simulator"
                : activeTab === "policy"
                ? "DOT Passenger Rights & Policy Radar"
                : "System Architecture & Empirical Guarantees"}
            </span>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span>Trained on US BTS Domestic Hub Delay Distributions (ORD &bull; ATL)</span>
          </div>
        </div>

        {/* Primary Selected Workspace View */}
        <section aria-label="Active Workspace" className="w-full min-h-[700px] transition-all">
          {activeTab === "recommender" && <FlightRecommender />}
          {activeTab === "simulator" && <BufferCalculator />}
          {activeTab === "policy" && <PolicySearch />}
          {activeTab === "lab" && <PreferencesAndMetrics />}
        </section>
      </main>

      {/* Slide-Over AI Copilot Drawer */}
      <ChatPanel
        mode="drawer"
        isOpen={isCopilotOpen}
        onClose={() => setIsCopilotOpen(false)}
      />

      {/* Floating Copilot Summon Button (Bottom-Right) */}
      <div className="fixed bottom-6 right-6 z-30">
        <button
          onClick={() => setIsCopilotOpen((prev) => !prev)}
          className="flex items-center gap-2.5 px-5 py-3 rounded-2xl bg-gradient-to-r from-sky-500 via-indigo-600 to-purple-600 hover:from-sky-400 hover:to-purple-500 text-white font-bold text-xs sm:text-sm shadow-2xl shadow-sky-500/40 border border-white/20 ring-4 ring-sky-500/10 hover:scale-105 active:scale-95 transition-all cursor-pointer"
        >
          <Bot className="w-4 h-4" />
          <span>Ask AI Copilot</span>
          <span className="w-2 h-2 rounded-full bg-emerald-400 radar-live" />
        </button>
      </div>

      {/* Modern Footer */}
      <footer className="mt-auto border-t border-white/[0.08] py-8 px-6 text-xs text-slate-500 bg-slate-950/60">
        <div className="max-w-[1600px] mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-sky-400" />
            <span className="font-semibold text-slate-400">ConnectSafe Studio</span>
            <span>&bull;</span>
            <span>Reasoned Flight Transfer Planner &bull; Portfolio Project for Elip (YC W25)</span>
          </div>

          <div className="flex items-center gap-4 font-mono text-[11px] text-slate-400">
            <span>Model: LightGBM-Quantile-v1</span>
            <span>&bull;</span>
            <span>Conformal Calibration: One-Sided Offset</span>
            <span>&bull;</span>
            <a
              href="https://dashboard.tryelip.ai/jobs/PsnWr"
              target="_blank"
              rel="noreferrer"
              className="text-sky-400 hover:underline"
            >
              Role Specification
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
