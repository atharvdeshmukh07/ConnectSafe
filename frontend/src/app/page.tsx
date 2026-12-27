"use client";

import React, { Suspense, useState } from "react";
import { Navbar, ActiveView } from "@/components/Navbar";
import { TallyBoard } from "@/components/TallyBoard";
import { PlanTransferView } from "@/components/PlanTransferView";
import { FlightBoardView } from "@/components/FlightBoardView";
import { PassengerRightsView } from "@/components/PassengerRightsView";
import { AssistantView } from "@/components/AssistantView";
import { MyTripsView } from "@/components/MyTripsView";
import { MultiAirportCompareView } from "@/components/MultiAirportCompareView";

export const dynamic = "force-dynamic";

export default function Home() {
  const [activeView, setActiveView] = useState<ActiveView>("plan");
  const handleLoadTrip = () => setActiveView("plan");

  return (
    <Suspense fallback={<div className="min-h-[400px] flex items-center justify-center text-slate-400">Loading...</div>}>
      <div className="flex flex-col min-h-screen text-slate-100 selection:bg-sky-500 selection:text-slate-950">
        {/* Header & Navbar */}
        <Navbar activeView={activeView} onViewChange={setActiveView} />

        {/* Main Full-Scale Content Area */}
        <main className="flex-1 w-full max-w-[1550px] mx-auto px-4 sm:px-8 lg:px-10 py-8 space-y-10">
          {/* Top Summary Tally Cards */}
          <TallyBoard activeView={activeView} onViewChange={setActiveView} />

          {/* Selected Product View */}
          <Suspense fallback={<div className="min-h-[400px] flex items-center justify-center text-slate-400">Loading...</div>}>
            {activeView === "plan" && <PlanTransferView />}
            {activeView === "flights" && <FlightBoardView />}
            {activeView === "rights" && <PassengerRightsView />}
            {activeView === "assistant" && <AssistantView />}
            {activeView === "trips" && (
              <MyTripsView onLoadTrip={handleLoadTrip} />
            )}
            {activeView === "compare" && <MultiAirportCompareView />}
          </Suspense>
        </main>

        {/* Clean Footer */}
        <footer className="border-t border-white/[0.08] py-8 px-6 text-xs text-slate-400 bg-[#070a12]/90 backdrop-blur-md">
          <div className="max-w-[1550px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <span className="font-bold text-white text-sm">ConnectSafe</span>
              <span className="text-slate-500">&bull;</span>
              <span>Intelligent Layover Buffer Engine for Separate Flight Tickets</span>
            </div>
            <div className="flex items-center gap-4 text-slate-400 text-xs">
              <span>US DOT Bureau of Transportation Statistics Flight Data</span>
              <span className="text-slate-600">&bull;</span>
              <span>14 CFR Part 259 Consumer Protection</span>
            </div>
          </div>
        </footer>
      </div>
    </Suspense>
  );
}