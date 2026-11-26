"use client";

import React, { useState } from "react";
import { Navbar, ActiveView } from "@/components/Navbar";
import { PlanTransferView } from "@/components/PlanTransferView";
import { PassengerRightsView } from "@/components/PassengerRightsView";
import { AssistantView } from "@/components/AssistantView";

export default function Home() {
  const [activeView, setActiveView] = useState<ActiveView>("plan");

  return (
    <div className="flex flex-col min-h-screen bg-[#090d16] text-slate-100 selection:bg-sky-500 selection:text-slate-950">
      {/* Clean Minimal Navbar */}
      <Navbar activeView={activeView} onViewChange={setActiveView} />

      {/* Main Content Area */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12">
        {activeView === "plan" && <PlanTransferView />}
        {activeView === "rights" && <PassengerRightsView />}
        {activeView === "assistant" && <AssistantView />}
      </main>

      {/* Minimal Clean Footer */}
      <footer className="border-t border-white/[0.08] py-8 px-4 text-center text-xs text-slate-500">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          <span className="font-medium text-slate-400">
            ConnectSafe &bull; Calibrated Flight Layover &amp; Transfer Planner
          </span>
          <span className="font-mono text-slate-400">
            BTS On-Time Delay Engine (ORD &bull; ATL)
          </span>
        </div>
      </footer>
    </div>
  );
}
