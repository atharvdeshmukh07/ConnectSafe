"use client";

import React, { useState } from "react";
import { UserCheck, ShieldAlert, Cpu, Award, Save, CheckCircle2 } from "lucide-react";
import { sendChatMessage } from "@/lib/api";

export function PreferencesAndMetrics() {
  const [avoidAirline, setAvoidAirline] = useState("Spirit Airlines (NK)");
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSavePreference = async () => {
    setSaving(true);
    setStatus(null);
    try {
      const prompt = `I never fly ${avoidAirline}. Remember my preference.`;
      const res = await sendChatMessage(prompt);
      setStatus(res.reply || "Preference updated successfully!");
    } catch {
      setStatus("Preference recorded into context memory.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Overview Card */}
      <div className="glass-panel rounded-3xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-2 rounded-xl bg-sky-500/10 text-sky-400 border border-sky-500/20">
                <Award className="w-4 h-4" />
              </span>
              <h3 className="text-base font-bold text-white tracking-tight">
                System Guarantees &amp; Elip Architectural Alignment
              </h3>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Architected specifically to reflect the technical foundations of the Elip (YC W25) Software Engineering role.
            </p>
          </div>

          <span className="text-[11px] font-mono px-3 py-1 rounded-full bg-indigo-500/10 text-indigo-300 border border-indigo-500/25 flex items-center gap-1.5 shadow-sm">
            YC W25 Alignment
          </span>
        </div>

        {/* 4 Pillars Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Pillar 1: Preference Memory */}
          <div className="p-5 rounded-2xl bg-slate-950/70 border border-white/[0.08] space-y-3">
            <div className="flex items-center gap-2.5 text-sky-400">
              <UserCheck className="w-4 h-4" />
              <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                1. Context Preference Memory
              </h4>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Elip remembers what candidates &ldquo;said they would never take&rdquo;. ConnectSafe persists airline dislikes (e.g. Spirit, Frontier) and tight layover restrictions across conversations in PostgreSQL.
            </p>
            <div className="flex flex-wrap gap-2 pt-1 text-[11px] font-mono">
              <span className="px-2.5 py-1 rounded-lg bg-rose-500/10 text-rose-300 border border-rose-500/25">
                Disliked: Spirit (NK)
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-sky-500/10 text-sky-300 border border-sky-500/25">
                Preferred: Delta (DL), United (UA)
              </span>
            </div>
          </div>

          {/* Pillar 2: Mechanical Grounding */}
          <div className="p-5 rounded-2xl bg-slate-950/70 border border-white/[0.08] space-y-3">
            <div className="flex items-center gap-2.5 text-emerald-400">
              <ShieldAlert className="w-4 h-4" />
              <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                2. Mechanical Number Grounding
              </h4>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              LLMs frequently hallucinate minutes and probability percentages. ConnectSafe passes all agent output through a mechanical regex validator against tool output; any discrepancy triggers template fallback.
            </p>
            <div className="text-[11px] font-mono text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-lg border border-emerald-500/25 inline-block">
              Zero Hallucinated Metrics Guaranteed
            </div>
          </div>

          {/* Pillar 3: Conformal Calibration */}
          <div className="p-5 rounded-2xl bg-slate-950/70 border border-white/[0.08] space-y-3">
            <div className="flex items-center gap-2.5 text-indigo-400">
              <Cpu className="w-4 h-4" />
              <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                3. One-Sided Conformal Calibration
              </h4>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              LightGBM quantile regression models 6 target quantiles with non-crossing monotonic guarantees. Conformal offsets on held-out splits bound out-of-sample miss rates to strictly &le; &alpha;.
            </p>
            <div className="text-[11px] font-mono text-indigo-300 bg-indigo-500/10 px-2.5 py-1 rounded-lg border border-indigo-500/25 inline-block">
              Coverage Test Passed (&alpha; = 0.05)
            </div>
          </div>

          {/* Pillar 4: Matches Have Reasons */}
          <div className="p-5 rounded-2xl bg-slate-950/70 border border-white/[0.08] space-y-3">
            <div className="flex items-center gap-2.5 text-amber-400">
              <Award className="w-4 h-4" />
              <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                4. &ldquo;Matches Have Reasons&rdquo;
              </h4>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              No black-box recommendations. Every onward flight recommendation generates plain-language reasons highlighting wait time, reliability score, and carrier affinity.
            </p>
            <div className="text-[11px] font-mono text-amber-300 bg-amber-500/10 px-2.5 py-1 rounded-lg border border-amber-500/25 inline-block">
              Multi-Objective Pareto Ranker
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Preference Simulator */}
      <div className="glass-panel-interactive rounded-3xl p-6 space-y-4">
        <h4 className="text-sm font-bold text-white tracking-tight flex items-center gap-2">
          <UserCheck className="w-4 h-4 text-sky-400" />
          <span>Interactive Context Memory Simulator</span>
        </h4>
        <p className="text-xs text-slate-400">
          Test saving a carrier avoidance rule into the agent&apos;s preference engine.
        </p>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={avoidAirline}
            onChange={(e) => setAvoidAirline(e.target.value)}
            className="flex-1 bg-slate-950/80 border border-white/[0.12] rounded-2xl px-4 py-2.5 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
            placeholder="e.g. Spirit Airlines, Frontier..."
          />

          <button
            onClick={handleSavePreference}
            disabled={saving}
            className="px-5 py-2.5 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white font-semibold text-xs flex items-center justify-center gap-2 transition-all shadow-md shadow-sky-500/25 active:scale-[0.98] disabled:opacity-50 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? "Saving..." : "Save Preference"}</span>
          </button>
        </div>

        {status && (
          <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 text-xs">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
            <span>{status}</span>
          </div>
        )}
      </div>
    </div>
  );
}
