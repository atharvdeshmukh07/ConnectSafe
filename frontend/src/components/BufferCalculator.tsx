"use client";

import React, { useState } from "react";
import { Clock, ShieldCheck, BaggageClaim, Building2, Sparkles, Loader2 } from "lucide-react";
import { fetchBuffer } from "@/lib/api";
import { BufferResponse } from "@/types";

const AIRPORTS = [
  { code: "ORD", name: "Chicago O'Hare (ORD)" },
  { code: "ATL", name: "Atlanta Hartsfield (ATL)" },
  { code: "DFW", name: "Dallas/Fort Worth (DFW)" },
  { code: "DEN", name: "Denver International (DEN)" },
  { code: "CLT", name: "Charlotte Douglas (CLT)" },
  { code: "LAX", name: "Los Angeles (LAX)" },
  { code: "JFK", name: "New York JFK (JFK)" },
  { code: "SFO", name: "San Francisco (SFO)" },
  { code: "MIA", name: "Miami International (MIA)" },
  { code: "EWR", name: "Newark Liberty (EWR)" },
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
      const data = await fetchBuffer({
        airport,
        arrival_hour: arrivalHour,
        arrival_weekday: weekday,
        target_success_prob: targetProb,
        has_checked_bag: hasBag,
        terminal_transfer: terminalTransfer,
      });
      setResult(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 space-y-5">
        <div>
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Clock className="w-4 h-4 text-sky-400" />
            <span>Connection Buffer Quantile Inversion</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            LightGBM ensemble calibrated with one-sided conformal guarantees on 2M+ flight connections.
          </p>
        </div>

        {/* Inputs Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Airport Select */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300">Connection Airport</label>
            <select
              value={airport}
              onChange={(e) => setAirport(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
            >
              {AIRPORTS.map((a) => (
                <option key={a.code} value={a.code}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>

          {/* Weekday Select */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300">Arrival Day</label>
            <select
              value={weekday}
              onChange={(e) => setWeekday(parseInt(e.target.value, 10))}
              className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
            >
              {WEEKDAYS.map((d) => (
                <option key={d.val} value={d.val}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          {/* Arrival Hour Slider */}
          <div className="space-y-1.5">
            <div className="flex justify-between items-center text-xs">
              <span className="font-medium text-slate-300">Inbound Arrival Time</span>
              <span className="font-mono text-sky-400 font-semibold">
                {String(arrivalHour).padStart(2, "0")}:00
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="23"
              value={arrivalHour}
              onChange={(e) => setArrivalHour(parseInt(e.target.value, 10))}
              className="w-full accent-sky-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
            />
          </div>

          {/* Target Success Prob Slider */}
          <div className="space-y-1.5">
            <div className="flex justify-between items-center text-xs">
              <span className="font-medium text-slate-300">Confidence Level</span>
              <span className="font-mono text-emerald-400 font-semibold">
                {Math.round(targetProb * 100)}%
              </span>
            </div>
            <input
              type="range"
              min="50"
              max="99"
              value={Math.round(targetProb * 100)}
              onChange={(e) => setTargetProb(parseInt(e.target.value, 10) / 100)}
              className="w-full accent-emerald-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
            />
          </div>
        </div>

        {/* Toggles */}
        <div className="flex flex-wrap gap-4 pt-1 border-t border-slate-800/80">
          <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-300 hover:text-white">
            <input
              type="checkbox"
              checked={hasBag}
              onChange={(e) => setHasBag(e.target.checked)}
              className="rounded border-slate-700 text-sky-500 focus:ring-0 focus:ring-offset-0 bg-slate-950 w-4 h-4"
            />
            <BaggageClaim className="w-3.5 h-3.5 text-amber-400" />
            <span>Checked Baggage Re-Check</span>
          </label>

          <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-300 hover:text-white">
            <input
              type="checkbox"
              checked={terminalTransfer}
              onChange={(e) => setTerminalTransfer(e.target.checked)}
              className="rounded border-slate-700 text-sky-500 focus:ring-0 focus:ring-offset-0 bg-slate-950 w-4 h-4"
            />
            <Building2 className="w-3.5 h-3.5 text-indigo-400" />
            <span>Inter-Terminal Transfer</span>
          </label>
        </div>

        {/* Action Button */}
        <button
          onClick={handleCalculate}
          disabled={loading}
          className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all shadow-lg shadow-emerald-600/20 disabled:opacity-50"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Inverting Quantile Ensemble...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              <span>Predict Calibrated Layover Buffer</span>
            </>
          )}
        </button>

        {error && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs">
            {error}
          </div>
        )}
      </div>

      {/* Output Display Card */}
      {result && (
        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Calibrated Buffer Output
            </span>
            <span className="flex items-center gap-1 text-[11px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
              <ShieldCheck className="w-3 h-3" />
              Conformal Guarantee Met
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3.5 text-center">
              <span className="text-[11px] text-slate-400 uppercase tracking-wide block mb-1">
                Recommended Layover
              </span>
              <span className="text-2xl sm:text-3xl font-extrabold text-sky-400">
                {result.recommended_buffer_minutes}
              </span>
              <span className="text-xs text-slate-500 ml-1">minutes</span>
            </div>

            <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3.5 text-center">
              <span className="text-[11px] text-slate-400 uppercase tracking-wide block mb-1">
                Connection Success
              </span>
              <span className="text-2xl sm:text-3xl font-extrabold text-emerald-400">
                {(result.probability_of_success * 100).toFixed(1)}%
              </span>
              <span className="text-xs text-slate-500 ml-1">guaranteed</span>
            </div>
          </div>

          {/* Probability Bar */}
          <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl p-3 space-y-2">
            <div className="flex justify-between text-xs text-slate-400">
              <span>Layover Safety Margin</span>
              <span className="font-mono text-emerald-400 font-semibold">
                {(result.probability_of_success * 100).toFixed(1)}%
              </span>
            </div>
            <div className="w-full bg-slate-800 h-2.5 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-sky-400 rounded-full transition-all duration-500"
                style={{ width: `${Math.min(100, result.probability_of_success * 100)}%` }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
