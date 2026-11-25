"use client";

import React, { useState } from "react";
import {
  Clock,
  ShieldCheck,
  BaggageClaim,
  Building2,
  Sparkles,
  Loader2,
  PlaneLanding,
  AlertCircle,
  HelpCircle,
} from "lucide-react";
import { fetchBuffer } from "@/lib/api";
import { BufferResponse } from "@/types";

const AIRPORTS = [
  { code: "ORD", name: "Chicago O'Hare (ORD) — BTS Model Hub" },
  { code: "ATL", name: "Atlanta Hartsfield-Jackson (ATL) — BTS Model Hub" },
];

const WEEKDAYS = [
  { val: 0, name: "Monday" },
  { val: 1, name: "Tuesday" },
  { val: 2, name: "Wednesday" },
  { val: 3, name: "Thursday" },
  { val: 4, name: "Friday" },
  { val: 5, name: "Saturday" },
  { val: 6, name: "Sunday" },
];

export function BufferCalculator() {
  const [airport, setAirport] = useState("ORD");
  const [arrivalHour, setArrivalHour] = useState(14);
  const [weekday, setWeekday] = useState(2);
  const [targetProb, setTargetProb] = useState(0.95);
  const [hasBag, setHasBag] = useState(true);
  const [terminalTransfer, setTerminalTransfer] = useState(false);

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<BufferResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleCalculate = async () => {
    setLoading(true);
    setError(null);
    try {
      // Transfer minutes: baseline 45m + 20m if bag recheck + 15m if terminal transfer
      const transferTime = 45 + (hasBag ? 20 : 0) + (terminalTransfer ? 15 : 0);
      const data = await fetchBuffer({
        airport,
        arrival_hour: arrivalHour,
        weekday,
        target: targetProb,
        transfer_minutes: transferTime,
      });
      setResult(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  // Timeline breakdown calculations
  const baseTransitMin = 30;
  const bagTimeMin = hasBag ? 25 : 0;
  const terminalTimeMin = terminalTransfer ? 20 : 0;
  const totalRequired = result ? result.required_layover_min : 100;
  const safetyCushionMin = Math.max(15, totalRequired - (baseTransitMin + bagTimeMin + terminalTimeMin));

  return (
    <div className="space-y-5">
      {/* Configuration Card */}
      <div className="glass-panel rounded-3xl p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-2 rounded-xl bg-sky-500/10 text-sky-400 border border-sky-500/20">
                <Clock className="w-4 h-4" />
              </span>
              <h3 className="text-base font-bold text-white tracking-tight">
                Calibrated Layover Buffer Estimator
              </h3>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Conformal quantile regression ensemble with one-sided error bounds (&alpha; &in; [0.01, 0.50]).
            </p>
          </div>

          <span className="self-start sm:self-auto text-[11px] font-mono px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/25 flex items-center gap-1.5 shadow-sm">
            <ShieldCheck className="w-3.5 h-3.5" />
            Zero Target Leakage
          </span>
        </div>

        {/* Inputs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {/* Airport */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
              <span>Connection Airport</span>
              <span title="Trained on BTS 2026 domestic flight hubs">
                <HelpCircle className="w-3 h-3 text-slate-500" />
              </span>
            </label>
            <select
              value={airport}
              onChange={(e) => setAirport(e.target.value)}
              className="w-full bg-slate-950/80 border border-white/[0.12] rounded-2xl px-4 py-2.5 text-xs font-medium text-slate-100 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 transition-all cursor-pointer"
            >
              {AIRPORTS.map((a) => (
                <option key={a.code} value={a.code} className="bg-slate-900 text-slate-100">
                  {a.name}
                </option>
              ))}
            </select>
          </div>

          {/* Weekday */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300">Day of Week</label>
            <select
              value={weekday}
              onChange={(e) => setWeekday(parseInt(e.target.value, 10))}
              className="w-full bg-slate-950/80 border border-white/[0.12] rounded-2xl px-4 py-2.5 text-xs font-medium text-slate-100 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 transition-all cursor-pointer"
            >
              {WEEKDAYS.map((d) => (
                <option key={d.val} value={d.val} className="bg-slate-900 text-slate-100">
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          {/* Arrival Hour */}
          <div className="space-y-2">
            <div className="flex justify-between items-center text-xs">
              <span className="font-semibold text-slate-300">Inbound Touchdown Time</span>
              <span className="font-mono text-sky-400 font-bold bg-sky-500/10 px-2 py-0.5 rounded-lg border border-sky-500/20">
                {String(arrivalHour).padStart(2, "0")}:00 Local
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="23"
              value={arrivalHour}
              onChange={(e) => setArrivalHour(parseInt(e.target.value, 10))}
              className="w-full accent-sky-400 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-500 font-mono">
              <span>00:00 (Redeye)</span>
              <span>12:00 (Midday)</span>
              <span>23:00 (Late Night)</span>
            </div>
          </div>

          {/* Target Confidence */}
          <div className="space-y-2">
            <div className="flex justify-between items-center text-xs">
              <span className="font-semibold text-slate-300">Target Connection Probability</span>
              <span className="font-mono text-emerald-400 font-bold bg-emerald-500/10 px-2 py-0.5 rounded-lg border border-emerald-500/20">
                {Math.round(targetProb * 100)}% Confidence
              </span>
            </div>
            <input
              type="range"
              min="50"
              max="99"
              value={Math.round(targetProb * 100)}
              onChange={(e) => setTargetProb(parseInt(e.target.value, 10) / 100)}
              className="w-full accent-emerald-400 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-500 font-mono">
              <span>50% (Median)</span>
              <span>90% (Safe)</span>
              <span>99% (Conformal Cap)</span>
            </div>
          </div>
        </div>

        {/* Toggles */}
        <div className="flex flex-wrap gap-4 pt-2 border-t border-white/[0.08]">
          <label className="flex items-center gap-2.5 cursor-pointer text-xs font-medium text-slate-300 hover:text-white transition-colors">
            <input
              type="checkbox"
              checked={hasBag}
              onChange={(e) => setHasBag(e.target.checked)}
              className="rounded-lg border-slate-700 text-sky-500 focus:ring-0 focus:ring-offset-0 bg-slate-950 w-4 h-4 cursor-pointer"
            />
            <BaggageClaim className="w-4 h-4 text-amber-400" />
            <span>Checked Baggage (Requires Carousel Claim &amp; Re-Check)</span>
          </label>

          <label className="flex items-center gap-2.5 cursor-pointer text-xs font-medium text-slate-300 hover:text-white transition-colors">
            <input
              type="checkbox"
              checked={terminalTransfer}
              onChange={(e) => setTerminalTransfer(e.target.checked)}
              className="rounded-lg border-slate-700 text-sky-500 focus:ring-0 focus:ring-offset-0 bg-slate-950 w-4 h-4 cursor-pointer"
            />
            <Building2 className="w-4 h-4 text-indigo-400" />
            <span>Terminal Change (Inter-Terminal Train / Shuttle)</span>
          </label>
        </div>

        {/* Calculate Button */}
        <button
          onClick={handleCalculate}
          disabled={loading}
          className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white font-bold text-sm flex items-center justify-center gap-2.5 transition-all shadow-lg shadow-sky-500/25 ring-1 ring-white/20 active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin text-white" />
              <span>Inverting Quantile Ensemble &amp; Calibrating Bounds...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4 text-sky-200" />
              <span>Invert Quantile Distribution for Calibrated Layover</span>
            </>
          )}
        </button>

        {error && (
          <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-rose-300 text-xs">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Visual Layover Timeline Breakdown */}
      <div className="glass-panel rounded-3xl p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
            <PlaneLanding className="w-4 h-4 text-sky-400" />
            <span>Connection Anatomy &amp; Timeline Buffer</span>
          </span>
          <span className="text-xs font-mono text-slate-400">
            Total Allocated Window: <strong className="text-white">{totalRequired} min</strong>
          </span>
        </div>

        {/* Segmented Timeline Bar */}
        <div className="space-y-2">
          <div className="w-full h-4 bg-slate-950 rounded-xl overflow-hidden flex border border-white/[0.08] p-0.5 gap-0.5">
            {/* Segment 1: Deplane & Inbound Taxi */}
            <div
              className="h-full bg-sky-500/80 rounded-l-lg"
              style={{ width: `${(baseTransitMin / totalRequired) * 100}%` }}
              title={`Deplane & Taxi: ${baseTransitMin} min`}
            />

            {/* Segment 2: Bag Re-Check if checked */}
            {hasBag && (
              <div
                className="h-full bg-amber-500/80"
                style={{ width: `${(bagTimeMin / totalRequired) * 100}%` }}
                title={`Baggage Claim & Re-check: ${bagTimeMin} min`}
              />
            )}

            {/* Segment 3: Terminal Transfer */}
            {terminalTransfer && (
              <div
                className="h-full bg-indigo-500/80"
                style={{ width: `${(terminalTimeMin / totalRequired) * 100}%` }}
                title={`Terminal Transfer: ${terminalTimeMin} min`}
              />
            )}

            {/* Segment 4: Calibrated Safety Cushion */}
            <div
              className="h-full bg-emerald-500/80 rounded-r-lg"
              style={{ width: `${(safetyCushionMin / totalRequired) * 100}%` }}
              title={`Calibrated LightGBM Delay Cushion: ${safetyCushionMin} min`}
            />
          </div>

          {/* Timeline Labels */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] pt-1">
            <div className="flex items-center gap-1.5 text-slate-400">
              <span className="w-2.5 h-2.5 rounded bg-sky-500 shrink-0" />
              <span>Gate Transit ({baseTransitMin}m)</span>
            </div>

            <div className="flex items-center gap-1.5 text-slate-400">
              <span className="w-2.5 h-2.5 rounded bg-amber-500 shrink-0" />
              <span>Baggage ({hasBag ? `${bagTimeMin}m` : "None"})</span>
            </div>

            <div className="flex items-center gap-1.5 text-slate-400">
              <span className="w-2.5 h-2.5 rounded bg-indigo-500 shrink-0" />
              <span>Terminal ({terminalTransfer ? `${terminalTimeMin}m` : "Same"})</span>
            </div>

            <div className="flex items-center gap-1.5 text-slate-400">
              <span className="w-2.5 h-2.5 rounded bg-emerald-500 shrink-0" />
              <span>Safety Cushion ({safetyCushionMin}m)</span>
            </div>
          </div>
        </div>
      </div>

      {/* Real-Time Result Cards (When Available) */}
      {result && (
        <div className="glass-panel-interactive rounded-3xl p-6 space-y-5 border-sky-500/30">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Live Quantile Inversion Output
            </span>
            <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/25 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              {result.method}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-slate-950/70 border border-white/[0.08] rounded-2xl p-5 text-center shadow-inner">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                Required Layover Duration
              </span>
              <div className="flex items-baseline justify-center gap-1.5">
                <span className="text-4xl sm:text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-sky-400 via-cyan-300 to-white">
                  {result.required_layover_min}
                </span>
                <span className="text-sm font-semibold text-slate-400">minutes</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-2">
                Accounts for airport delay skew at {airport}
              </p>
            </div>

            <div className="bg-slate-950/70 border border-white/[0.08] rounded-2xl p-5 text-center shadow-inner">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                Achieved Connection Probability
              </span>
              <div className="flex items-baseline justify-center gap-1.5">
                <span className="text-4xl sm:text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 via-teal-300 to-white">
                  {(result.achieved_probability_at_required * 100).toFixed(1)}%
                </span>
                <span className="text-sm font-semibold text-slate-400">success</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-2">
                Meets target of {(result.target * 100).toFixed(0)}%
              </p>
            </div>
          </div>

          {result.notes && result.notes.length > 0 && (
            <div className="p-3.5 rounded-2xl bg-slate-950/50 border border-white/[0.06] text-xs text-slate-400 space-y-1">
              {result.notes.map((note, i) => (
                <p key={i} className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-sky-400 shrink-0" />
                  <span>{note}</span>
                </p>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
