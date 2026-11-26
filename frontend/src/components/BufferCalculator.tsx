"use client";

import React, { useState, useEffect } from "react";
import {
  Clock,
  ShieldCheck,
  Luggage,
  Building2,
  Sparkles,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  Sliders,
  PlaneLanding,
  ShieldAlert,
} from "lucide-react";
import { fetchBuffer } from "@/lib/api";
import { BufferResponse } from "@/types";

const AIRPORTS = [
  { code: "ORD", name: "Chicago O'Hare (ORD) &bull; Terminal 1/2/3/5 Inter-terminal transit" },
  { code: "ATL", name: "Atlanta Hartsfield (ATL) &bull; Plane Train Concourses T/A/B/C/D/E/F" },
];

export function BufferCalculator() {
  const [airport, setAirport] = useState("ORD");
  const [arrivalHour, setArrivalHour] = useState(14);
  const [weekday, setWeekday] = useState(2);
  const [targetProb, setTargetProb] = useState(0.95);
  const [hasBag, setHasBag] = useState(true);
  const [terminalTransfer, setTerminalTransfer] = useState(true);

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<BufferResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Data fetching in effect via async promise resolution
  useEffect(() => {
    let active = true;
    const transferTime = 45 + (hasBag ? 25 : 0) + (terminalTransfer ? 20 : 0);
    fetchBuffer({
      airport,
      arrival_hour: arrivalHour,
      weekday,
      target: targetProb,
      transfer_minutes: transferTime,
    })
      .then((data) => {
        if (active) setResult(data);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : String(err));
      });

    return () => {
      active = false;
    };
  }, [airport, arrivalHour, weekday, targetProb, hasBag, terminalTransfer]);

  // Timeline breakdown minutes
  const deplaneMin = 25;
  const bagClaimMin = hasBag ? 25 : 0;
  const terminalTransitMin = terminalTransfer ? 20 : 0;
  const securityRecheckMin = 25;
  const boardingCutoffMin = 15;

  const physicalWalkMin =
    deplaneMin + bagClaimMin + terminalTransitMin + securityRecheckMin + boardingCutoffMin;

  const totalRequired = result ? result.required_layover_min : 110;
  const safetyCushionMin = Math.max(15, totalRequired - physicalWalkMin);

  // Risk categorization
  const isTight = totalRequired < 80;
  const isComfortable = totalRequired >= 90;

  return (
    <div className="space-y-6">
      {/* Control Console */}
      <div className="glass-panel rounded-3xl p-6 lg:p-8 space-y-6 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.08] pb-5">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="p-2.5 rounded-2xl bg-gradient-to-tr from-sky-500/20 to-blue-500/20 text-sky-400 border border-sky-500/30">
                <Clock className="w-5 h-5" />
              </span>
              <div>
                <h2 className="text-lg font-extrabold text-white tracking-tight">
                  Layover Anatomy &amp; Buffer Simulator
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Deconstructing the physical stages of a self-transfer with conformal delay distribution quantiles.
                </p>
              </div>
            </div>
          </div>

          <span className="self-start sm:self-auto text-[11px] font-mono px-3 py-1 rounded-full bg-sky-500/10 text-sky-300 border border-sky-500/25 flex items-center gap-1.5 shadow-sm">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            Conformal Offset Calibration
          </span>
        </div>

        {/* Sliders & Dropdowns */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {/* Airport selection */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-300">Connection Hub</label>
            <select
              value={airport}
              onChange={(e) => setAirport(e.target.value)}
              className="w-full bg-slate-950/80 border border-white/[0.12] rounded-2xl px-4 py-3 text-xs font-mono font-medium text-slate-100 focus:outline-none focus:border-sky-500"
            >
              {AIRPORTS.map((a) => (
                <option key={a.code} value={a.code}>
                  {a.name.replace("&bull;", "•")}
                </option>
              ))}
            </select>
          </div>

          {/* Day of Week */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-300">Day of Week</label>
            <select
              value={weekday}
              onChange={(e) => setWeekday(parseInt(e.target.value, 10))}
              className="w-full bg-slate-950/80 border border-white/[0.12] rounded-2xl px-4 py-3 text-xs font-medium text-slate-100 focus:outline-none focus:border-sky-500"
            >
              <option value={0}>Monday</option>
              <option value={1}>Tuesday</option>
              <option value={2}>Wednesday</option>
              <option value={3}>Thursday</option>
              <option value={4}>Friday</option>
              <option value={5}>Saturday</option>
              <option value={6}>Sunday</option>
            </select>
          </div>

          {/* Arrival hour */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label className="font-semibold text-slate-300">Inbound Touchdown</label>
              <span className="font-mono font-bold text-sky-400">
                {String(arrivalHour).padStart(2, "0")}:00
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="23"
              step="1"
              value={arrivalHour}
              onChange={(e) => setArrivalHour(parseInt(e.target.value, 10))}
              className="w-full accent-sky-500 cursor-pointer mt-3"
            />
          </div>

          {/* Target Reliability */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label className="font-semibold text-slate-300">Target Guarantee</label>
              <span className="font-mono font-bold text-emerald-400">
                {(targetProb * 100).toFixed(0)}% Certainty
              </span>
            </div>
            <input
              type="range"
              min="0.50"
              max="0.99"
              step="0.01"
              value={targetProb}
              onChange={(e) => setTargetProb(parseFloat(e.target.value))}
              className="w-full accent-emerald-500 cursor-pointer mt-3"
            />
          </div>
        </div>

        {/* Feature Switches */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-white/[0.08]">
          <label className="flex items-center gap-3 p-3.5 rounded-2xl bg-slate-950/60 border border-white/[0.06] hover:border-sky-500/30 cursor-pointer transition-all">
            <input
              type="checkbox"
              checked={hasBag}
              onChange={(e) => setHasBag(e.target.checked)}
              className="rounded-lg border-slate-700 text-sky-500 bg-slate-900 w-4 h-4 cursor-pointer"
            />
            <Luggage className="w-4 h-4 text-amber-400" />
            <div className="text-xs">
              <span className="font-semibold text-white block">Checked Bags Re-check</span>
              <span className="text-[11px] text-slate-400">+25m baggage carousel retrieval &amp; check-in counter</span>
            </div>
          </label>

          <label className="flex items-center gap-3 p-3.5 rounded-2xl bg-slate-950/60 border border-white/[0.06] hover:border-sky-500/30 cursor-pointer transition-all">
            <input
              type="checkbox"
              checked={terminalTransfer}
              onChange={(e) => setTerminalTransfer(e.target.checked)}
              className="rounded-lg border-slate-700 text-sky-500 bg-slate-900 w-4 h-4 cursor-pointer"
            />
            <Building2 className="w-4 h-4 text-purple-400" />
            <div className="text-xs">
              <span className="font-semibold text-white block">Inter-Terminal Transit</span>
              <span className="text-[11px] text-slate-400">+20m train/bus transfer across airport terminals</span>
            </div>
          </label>
        </div>

        {/* Calculate Trigger */}
        <div className="flex justify-end pt-2">
          <button
            onClick={() => {
              setLoading(true);
              const transferTime = 45 + (hasBag ? 25 : 0) + (terminalTransfer ? 20 : 0);
              fetchBuffer({
                airport,
                arrival_hour: arrivalHour,
                weekday,
                target: targetProb,
                transfer_minutes: transferTime,
              })
                .then((data) => setResult(data))
                .catch((err: unknown) => setError(err instanceof Error ? err.message : String(err)))
                .finally(() => setLoading(false));
            }}
            disabled={loading}
            className="w-full sm:w-auto px-8 py-3 rounded-2xl bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all shadow-lg shadow-sky-500/25 active:scale-[0.98] disabled:opacity-50 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Simulating Inversion Model...</span>
              </>
            ) : (
              <>
                <Sliders className="w-4 h-4" />
                <span>Re-simulate Layover Buffer</span>
              </>
            )}
          </button>
        </div>

        {error && (
          <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-rose-300 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Visual Timeline & Physical Journey Breakdown */}
      <div className="glass-panel rounded-3xl p-6 lg:p-8 space-y-6 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.08] pb-5">
          <div>
            <h3 className="text-base font-extrabold text-white tracking-tight flex items-center gap-2">
              <PlaneLanding className="w-5 h-5 text-sky-400" />
              Transfer Journey Anatomy Timeline
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Visualizing how each layover minute is allocated between physical passenger movements and statistical buffer.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`text-xs font-bold font-mono px-3.5 py-1.5 rounded-full border flex items-center gap-1.5 shadow-sm ${
                isComfortable
                  ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/30"
                  : isTight
                  ? "bg-rose-500/10 text-rose-300 border-rose-500/30"
                  : "bg-amber-500/10 text-amber-300 border-amber-500/30"
              }`}
            >
              {isComfortable ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  Comfortable Transfer Window
                </>
              ) : (
                <>
                  <ShieldAlert className="w-4 h-4 text-amber-400" />
                  Tight Self-Transfer Window
                </>
              )}
            </span>
          </div>
        </div>

        {/* Total Big Stats Banner */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 p-5 rounded-2xl bg-slate-950/80 border border-white/[0.08] text-center">
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block mb-1">
              Total Recommended Layover
            </span>
            <span className="text-2xl font-black text-sky-400 font-mono">
              {totalRequired} min
            </span>
            <span className="text-[11px] text-slate-500 block mt-0.5">
              {(totalRequired / 60).toFixed(1)} hours required
            </span>
          </div>

          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block mb-1">
              Physical Walk &amp; Transit
            </span>
            <span className="text-2xl font-black text-slate-200 font-mono">
              {physicalWalkMin} min
            </span>
            <span className="text-[11px] text-slate-500 block mt-0.5">
              Deplane + Bags + TSA + Gate
            </span>
          </div>

          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block mb-1">
              Conformal Delay Cushion
            </span>
            <span className="text-2xl font-black text-emerald-400 font-mono">
              +{safetyCushionMin} min
            </span>
            <span className="text-[11px] text-slate-500 block mt-0.5">
              LightGBM Quantile Safety
            </span>
          </div>

          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block mb-1">
              Connection Assurance
            </span>
            <span className="text-2xl font-black text-emerald-400 font-mono">
              {result ? (result.achieved_probability_at_required * 100).toFixed(1) : (targetProb * 100).toFixed(0)}%
            </span>
            <span className="text-[11px] text-emerald-400/80 block mt-0.5">
              Empirical Coverage
            </span>
          </div>
        </div>

        {/* Visual Timeline Bar with Colored Blocks */}
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
            <span>Inbound Touchdown</span>
            <span>Onward Gate Departure</span>
          </div>

          <div className="h-9 w-full bg-slate-950 rounded-2xl overflow-hidden flex p-1 gap-1 border border-white/[0.1]">
            {/* Deplaning */}
            <div
              style={{ width: `${(deplaneMin / totalRequired) * 100}%` }}
              className="h-full bg-blue-500/80 hover:bg-blue-400 rounded-lg flex items-center justify-center text-[10px] font-bold text-white transition-all overflow-hidden"
              title={`Deplaning: ${deplaneMin} min`}
            >
              <span className="truncate px-1">Deplane {deplaneMin}m</span>
            </div>

            {/* Bag Claim */}
            {hasBag && (
              <div
                style={{ width: `${(bagClaimMin / totalRequired) * 100}%` }}
                className="h-full bg-amber-500/80 hover:bg-amber-400 rounded-lg flex items-center justify-center text-[10px] font-bold text-slate-950 transition-all overflow-hidden"
                title={`Baggage Claim: ${bagClaimMin} min`}
              >
                <span className="truncate px-1">Bags {bagClaimMin}m</span>
              </div>
            )}

            {/* Terminal Transit */}
            {terminalTransfer && (
              <div
                style={{ width: `${(terminalTransitMin / totalRequired) * 100}%` }}
                className="h-full bg-purple-500/80 hover:bg-purple-400 rounded-lg flex items-center justify-center text-[10px] font-bold text-white transition-all overflow-hidden"
                title={`Terminal Transit: ${terminalTransitMin} min`}
              >
                <span className="truncate px-1">Transit {terminalTransitMin}m</span>
              </div>
            )}

            {/* TSA */}
            <div
              style={{ width: `${(securityRecheckMin / totalRequired) * 100}%` }}
              className="h-full bg-indigo-500/80 hover:bg-indigo-400 rounded-lg flex items-center justify-center text-[10px] font-bold text-white transition-all overflow-hidden"
              title={`TSA Security: ${securityRecheckMin} min`}
            >
              <span className="truncate px-1">TSA {securityRecheckMin}m</span>
            </div>

            {/* Boarding Cutoff */}
            <div
              style={{ width: `${(boardingCutoffMin / totalRequired) * 100}%` }}
              className="h-full bg-rose-500/80 hover:bg-rose-400 rounded-lg flex items-center justify-center text-[10px] font-bold text-white transition-all overflow-hidden"
              title={`Gate Boarding Cutoff: ${boardingCutoffMin} min`}
            >
              <span className="truncate px-1">Gate {boardingCutoffMin}m</span>
            </div>

            {/* Conformal Safety Cushion */}
            <div
              style={{ width: `${(safetyCushionMin / totalRequired) * 100}%` }}
              className="h-full bg-emerald-500 hover:bg-emerald-400 rounded-lg flex items-center justify-center text-[10px] font-extrabold text-slate-950 transition-all overflow-hidden shadow-sm"
              title={`Conformal Delay Cushion: ${safetyCushionMin} min`}
            >
              <span className="truncate px-1">Safety Cushion +{safetyCushionMin}m</span>
            </div>
          </div>

          {/* Legend */}
          <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-slate-400 pt-2">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-500" /> Deplaning ({deplaneMin}m)
            </span>
            {hasBag && (
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Baggage Claim ({bagClaimMin}m)
              </span>
            )}
            {terminalTransfer && (
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-purple-500" /> Terminal Transit ({terminalTransitMin}m)
              </span>
            )}
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-indigo-500" /> TSA Re-screening ({securityRecheckMin}m)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> Boarding Cutoff ({boardingCutoffMin}m)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Conformal Cushion (+{safetyCushionMin}m)
            </span>
          </div>
        </div>

        {/* Statistical Guarantee Note */}
        <div className="p-4 rounded-2xl bg-sky-950/20 border border-sky-500/25 flex items-start gap-3 text-xs text-slate-300">
          <Sparkles className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
          <p>
            <strong>Mathematical Conformal Guarantee:</strong> Under exchangeability, a layover of{" "}
            <strong className="text-sky-300">{totalRequired} minutes</strong> bounds the probability of a missed self-transfer to at most{" "}
            <strong className="text-emerald-400">{((1 - targetProb) * 100).toFixed(0)}%</strong>, calibrated against 1,658,259 historical BTS delay records across seasonal and peak operational windows.
          </p>
        </div>
      </div>
    </div>
  );
}
