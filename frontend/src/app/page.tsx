"use client";

import React, { useState } from "react";
import { Navbar } from "@/components/Navbar";
import { ChatPanel } from "@/components/ChatPanel";
import { BufferCalculator } from "@/components/BufferCalculator";
import { FlightRecommender } from "@/components/FlightRecommender";
import { PolicySearch } from "@/components/PolicySearch";
import { PreferencesAndMetrics } from "@/components/PreferencesAndMetrics";
import { Clock, PlaneTakeoff, BookOpen, Shield } from "lucide-react";

export default function Home() {
  const [activeTab, setActiveTab] = useState<"buffer" | "rank" | "policy" | "guarantees">("buffer");

  return (
    <div className="flex flex-col min-h-screen bg-[#090d16] text-slate-100">
      <Navbar />

      <main className="flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Conversational AI Agent (5 cols on lg) */}
          <div className="lg:col-span-5 h-[calc(100vh-110px)] sticky top-[76px]">
            <ChatPanel />
          </div>

          {/* Right Column: Multi-Tab Visual Dashboard (7 cols on lg) */}
          <div className="lg:col-span-7 space-y-4">
            {/* Tabs Header */}
            <div className="flex items-center gap-2 p-1.5 bg-slate-900/80 border border-slate-800 rounded-2xl overflow-x-auto no-scrollbar">
              <button
                onClick={() => setActiveTab("buffer")}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all shrink-0 ${
                  activeTab === "buffer"
                    ? "bg-sky-500/10 text-sky-400 border border-sky-500/20 shadow-sm"
                    : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>Buffer Calculator</span>
              </button>

              <button
                onClick={() => setActiveTab("rank")}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all shrink-0 ${
                  activeTab === "rank"
                    ? "bg-sky-500/10 text-sky-400 border border-sky-500/20 shadow-sm"
                    : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
                }`}
              >
                <PlaneTakeoff className="w-3.5 h-3.5" />
                <span>Flight Recommender</span>
              </button>

              <button
                onClick={() => setActiveTab("policy")}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all shrink-0 ${
                  activeTab === "policy"
                    ? "bg-sky-500/10 text-sky-400 border border-sky-500/20 shadow-sm"
                    : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>DOT Policy RAG</span>
              </button>

              <button
                onClick={() => setActiveTab("guarantees")}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all shrink-0 ${
                  activeTab === "guarantees"
                    ? "bg-sky-500/10 text-sky-400 border border-sky-500/20 shadow-sm"
                    : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
                }`}
              >
                <Shield className="w-3.5 h-3.5" />
                <span>Guarantees &amp; Memory</span>
              </button>
            </div>

            {/* Active Tab Panel */}
            <div className="min-h-[500px]">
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
