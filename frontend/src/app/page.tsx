"use client";

import React, { useState } from "react";
import { Navbar } from "@/components/Navbar";
import { ChatPanel } from "@/components/ChatPanel";
import { BufferCalculator } from "@/components/BufferCalculator";
import { FlightRecommender } from "@/components/FlightRecommender";
import { PolicySearch } from "@/components/PolicySearch";
import { PreferencesAndMetrics } from "@/components/PreferencesAndMetrics";
import { Clock, PlaneTakeoff, BookOpen, ShieldCheck } from "lucide-react";

export default function Home() {
  const [activeTab, setActiveTab] = useState<"buffer" | "rank" | "policy" | "guarantees">("buffer");

  return (
    <div className="flex flex-col min-h-screen bg-[#050811] text-slate-100">
      <Navbar />

      <main className="flex-1 p-4 lg:p-7 max-w-[1600px] w-full mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Conversational AI Agent (5 cols on lg) */}
          <div className="lg:col-span-5 h-[calc(100vh-105px)] sticky top-[76px]">
            <ChatPanel />
          </div>

          {/* Right Column: Multi-Tab Visual Dashboard (7 cols on lg) */}
          <div className="lg:col-span-7 space-y-5">
            {/* Navigation Tabs Header */}
            <div className="glass-panel p-2 rounded-2xl flex items-center gap-2 overflow-x-auto no-scrollbar border border-white/[0.08]">
              <button
                onClick={() => setActiveTab("buffer")}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
                  activeTab === "buffer"
                    ? "bg-gradient-to-r from-sky-500/20 to-blue-500/20 text-sky-300 border border-sky-500/35 shadow-md shadow-sky-500/10"
                    : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/40"
                }`}
              >
                <Clock className="w-3.5 h-3.5 text-sky-400" />
                <span>Layover Estimator</span>
              </button>

              <button
                onClick={() => setActiveTab("rank")}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
                  activeTab === "rank"
                    ? "bg-gradient-to-r from-emerald-500/20 to-teal-500/20 text-emerald-300 border border-emerald-500/35 shadow-md shadow-emerald-500/10"
                    : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/40"
                }`}
              >
                <PlaneTakeoff className="w-3.5 h-3.5 text-emerald-400" />
                <span>Flight Recommender</span>
              </button>

              <button
                onClick={() => setActiveTab("policy")}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
                  activeTab === "policy"
                    ? "bg-gradient-to-r from-indigo-500/20 to-purple-500/20 text-indigo-300 border border-indigo-500/35 shadow-md shadow-indigo-500/10"
                    : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/40"
                }`}
              >
                <BookOpen className="w-3.5 h-3.5 text-indigo-400" />
                <span>DOT Policy RAG</span>
              </button>

              <button
                onClick={() => setActiveTab("guarantees")}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
                  activeTab === "guarantees"
                    ? "bg-gradient-to-r from-amber-500/20 to-yellow-500/20 text-amber-300 border border-amber-500/35 shadow-md shadow-amber-500/10"
                    : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/40"
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                <span>Architecture &amp; Guarantees</span>
              </button>
            </div>

            {/* Active Tab View */}
            <div className="min-h-[600px] transition-all">
              {activeTab === "buffer" && <BufferCalculator />}
              {activeTab === "rank" && <FlightRecommender />}
              {activeTab === "policy" && <PolicySearch />}
              {activeTab === "guarantees" && <PreferencesAndMetrics />}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
