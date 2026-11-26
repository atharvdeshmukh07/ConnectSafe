"use client";

import React, { useState } from "react";
import { Navbar, ActiveView } from "@/components/Navbar";
import { TallyBoard } from "@/components/TallyBoard";
import { PlanTransferView } from "@/components/PlanTransferView";
import { FlightBoardView } from "@/components/FlightBoardView";
import { PassengerRightsView } from "@/components/PassengerRightsView";
import { AssistantView } from "@/components/AssistantView";

export default function Home() {
  const [activeView, setActiveView] = useState<ActiveView>("plan");

  return (
    <div className="flex flex-col min-h-screen bg-[#090d16] text-slate-100 selection:bg-sky-500 selection:text-slate-950">
      {/* Header & Navbar */}
      <Navbar activeView={activeView} onViewChange={setActiveView} />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
        {/* Top Summary Cards */}
        <TallyBoard activeView={activeView} onViewChange={setActiveView} />

        {/* Selected Product View */}
        {activeView === "plan" && <PlanTransferView />}
        {activeView === "flights" && <FlightBoardView />}
        {activeView === "rights" && <PassengerRightsView />}
        {activeView === "assistant" && <AssistantView />}
      </main>

      {/* Clean Footer */}
      <footer className="border-t border-white/[0.08] py-8 px-4 text-xs text-slate-500 bg-[#070a12]">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-300">ConnectSafe</span>
            <span>&bull;</span>
            <span>Connection Buffer &amp; Transfer Planner for Separate Flight Tickets</span>
          </div>
          <div className="flex items-center gap-4 text-slate-400 text-[11px]">
            <span>Sourced from US Bureau of Transportation Statistics Flight Data</span>
            <span>&bull;</span>
            <span>DOT 14 CFR Part 259 Protection</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
