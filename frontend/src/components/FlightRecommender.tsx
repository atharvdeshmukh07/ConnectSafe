"use client";

import React, { useState } from "react";
import {
  PlaneTakeoff,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Loader2,
  ArrowRight,
  Filter,
} from "lucide-react";
import { fetchRecommendations } from "@/lib/api";
import { RankResponse, FlightOption } from "@/types";

export function FlightRecommender() {
  const [airport, setAirport] = useState("ORD");
  const [arrTime, setArrTime] = useState("14:00");
  const [weekday, setWeekday] = useState(2);
  const [hasBag, setHasBag] = useState(false);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<RankResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedCarrier, setSelectedCarrier] = useState<string>("ALL");

  const handleSearch = async () => {
    setLoading(true);
    setError(null);
    try {
      const [hrs, mins] = arrTime.split(":").map((v) => parseInt(v, 10));
      const arrivalMin = hrs * 60 + mins;

      const response = await fetchRecommendations({
        airport,
        arrival_minutes: arrivalMin,
        weekday,
        has_checked_bag: hasBag,
        target: 0.95,
      });
      setData(response);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const formatMinutesToTime = (minOfDay: number) => {
    const h = Math.floor(minOfDay / 60) % 24;
    const m = minOfDay % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  };

  const getAirlineColor = (carrier: string) => {
    switch (carrier) {
      case "UA":
        return "bg-blue-500/20 text-blue-400 border-blue-500/30";
      case "AA":
        return "bg-sky-500/20 text-sky-400 border-sky-500/30";
      case "WN":
        return "bg-amber-500/20 text-amber-400 border-amber-500/30";
      case "AS":
        return "bg-teal-500/20 text-teal-400 border-teal-500/30";
      case "DL":
        return "bg-indigo-500/20 text-indigo-400 border-indigo-500/30";
      default:
        return "bg-slate-800 text-slate-300 border-slate-700";
    }
  };

  const allFlights: FlightOption[] = [];
  if (data?.recommended) allFlights.push(data.recommended);
  if (data?.alternatives) allFlights.push(...data.alternatives);

  const filteredFlights =
    selectedCarrier === "ALL"
      ? allFlights
      : allFlights.filter((f) => f.carrier === selectedCarrier);

  const carriers = Array.from(new Set(allFlights.map((f) => f.carrier)));

  return (
    <div className="space-y-6">
      {/* Search Header Card */}
      <div className="glass-panel rounded-3xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-2 rounded-xl bg-sky-500/10 text-sky-400 border border-sky-500/20">
                <PlaneTakeoff className="w-4 h-4" />
              </span>
              <h3 className="text-base font-bold text-white tracking-tight">
                Multi-Objective Flight Recommender
              </h3>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              &ldquo;Good matches have reasons&rdquo; &bull; Balancing delay risk, buffer tightness, and airline affinity.
            </p>
          </div>

          <span className="self-start sm:self-auto text-[11px] font-mono px-3 py-1 rounded-full bg-sky-500/10 text-sky-400 border border-sky-500/25 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            Elip Ranking Engine
          </span>
        </div>

        {/* Input Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300">Connection Airport</label>
            <select
              value={airport}
              onChange={(e) => setAirport(e.target.value)}
              className="w-full bg-slate-950/80 border border-white/[0.12] rounded-2xl px-4 py-2.5 text-xs font-mono font-medium text-slate-100 focus:outline-none focus:border-sky-500"
            >
              <option value="ORD">ORD (Chicago O&apos;Hare)</option>
              <option value="ATL">ATL (Atlanta Hartsfield)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300">Inbound Touchdown Time</label>
            <input
              type="time"
              value={arrTime}
              onChange={(e) => setArrTime(e.target.value)}
              className="w-full bg-slate-950/80 border border-white/[0.12] rounded-2xl px-4 py-2.5 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300">Day of Week</label>
            <select
              value={weekday}
              onChange={(e) => setWeekday(parseInt(e.target.value, 10))}
              className="w-full bg-slate-950/80 border border-white/[0.12] rounded-2xl px-4 py-2.5 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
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
        </div>

        {/* Checked Bags */}
        <div className="flex items-center gap-4 pt-1 border-t border-white/[0.08]">
          <label className="flex items-center gap-2.5 cursor-pointer text-xs font-medium text-slate-300 hover:text-white">
            <input
              type="checkbox"
              checked={hasBag}
              onChange={(e) => setHasBag(e.target.checked)}
              className="rounded-lg border-slate-700 text-sky-500 bg-slate-950 w-4 h-4 cursor-pointer"
            />
            <span>Checked Bags (Re-check required before onward flight)</span>
          </label>
        </div>

        {/* Action Button */}
        <button
          onClick={handleSearch}
          disabled={loading}
          className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 via-teal-600 to-sky-600 hover:from-emerald-400 hover:to-sky-500 text-white font-bold text-sm flex items-center justify-center gap-2.5 transition-all shadow-lg shadow-emerald-500/20 ring-1 ring-white/20 active:scale-[0.99] disabled:opacity-50"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Scanning Schedules &amp; Ranking Flights with Reasons...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4 text-emerald-200" />
              <span>Find Recommended Onward Flights</span>
            </>
          )}
        </button>

        {error && (
          <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-rose-300 text-xs">
            {error}
          </div>
        )}
      </div>

      {/* Carrier Filters (when data loaded) */}
      {carriers.length > 1 && (
        <div className="flex items-center gap-2 px-1">
          <Filter className="w-3.5 h-3.5 text-slate-400" />
          <span className="text-xs font-semibold text-slate-400">Filter Carrier:</span>
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
            <button
              onClick={() => setSelectedCarrier("ALL")}
              className={`px-3 py-1 rounded-xl text-xs font-semibold transition-all ${
                selectedCarrier === "ALL"
                  ? "bg-sky-500/20 text-sky-300 border border-sky-500/40"
                  : "bg-slate-900/60 text-slate-400 border border-white/[0.08]"
              }`}
            >
              All ({allFlights.length})
            </button>
            {carriers.map((c) => (
              <button
                key={c}
                onClick={() => setSelectedCarrier(c)}
                className={`px-3 py-1 rounded-xl text-xs font-semibold font-mono transition-all ${
                  selectedCarrier === c
                    ? "bg-sky-500/20 text-sky-300 border border-sky-500/40"
                    : "bg-slate-900/60 text-slate-400 border border-white/[0.08]"
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Featured Top Recommended Flight */}
      {data?.recommended && selectedCarrier === "ALL" && (
        <div className="glass-panel-interactive rounded-3xl p-6 border-sky-500/40 space-y-4 shadow-xl shadow-sky-950/40 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-sky-500/10 rounded-full blur-3xl pointer-events-none" />

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span
                className={`text-xs font-black font-mono px-3 py-1.5 rounded-xl border shadow-sm ${getAirlineColor(
                  data.recommended.carrier
                )}`}
              >
                {data.recommended.carrier} {data.recommended.flight_number}
              </span>

              <div className="flex items-center gap-2 text-sm font-bold text-white font-mono">
                <span>{airport}</span>
                <ArrowRight className="w-4 h-4 text-sky-400" />
                <span>{data.recommended.dest}</span>
              </div>
            </div>

            <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 flex items-center gap-1.5 shadow-sm">
              <CheckCircle2 className="w-3.5 h-3.5" />
              #1 Ranked Recommendation
            </span>
          </div>

          {/* Schedule & Reliability Row */}
          <div className="grid grid-cols-3 gap-3 p-4 rounded-2xl bg-slate-950/70 border border-white/[0.08] text-center">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">
                Departs
              </span>
              <span className="text-base font-extrabold text-slate-100 font-mono">
                {formatMinutesToTime(data.recommended.sched_dep_min)}
              </span>
            </div>

            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">
                Layover Cushion
              </span>
              <span className="text-base font-extrabold text-sky-400 font-mono">
                {data.recommended.wait_minutes} min
              </span>
            </div>

            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">
                Success Probability
              </span>
              <span className="text-base font-extrabold text-emerald-400 font-mono">
                {(data.recommended.success_probability * 100).toFixed(1)}%
              </span>
            </div>
          </div>

          {/* Elip Plain-Language Reason Box */}
          <div className="p-4 rounded-2xl bg-sky-950/30 border border-sky-500/25 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-sky-300">
              <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
              <span>Why Elip Recommends This Connection:</span>
            </div>
            <div className="space-y-1.5 pl-6 text-xs text-slate-200">
              {data.recommended.reasons.map((r, i) => (
                <div key={i} className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-sky-400 shrink-0" />
                  <span>{r}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Alternative Recommendations Feed */}
      {filteredFlights.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-400 px-1 font-semibold">
            <span>Alternative Compatible Departures ({filteredFlights.length})</span>
            <span>Sorted by Multi-Objective Score</span>
          </div>

          <div className="grid grid-cols-1 gap-3">
            {filteredFlights.map((flight, idx) => (
              <div
                key={flight.flight_number + idx}
                className="glass-panel-interactive rounded-2xl p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`text-xs font-bold font-mono px-2.5 py-1 rounded-xl border ${getAirlineColor(
                        flight.carrier
                      )}`}
                    >
                      {flight.carrier} {flight.flight_number}
                    </span>
                    <span className="text-xs font-bold text-white font-mono">
                      {airport} &rarr; {flight.dest}
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-xs text-slate-400 font-mono">
                      Dep: <strong className="text-slate-200">{formatMinutesToTime(flight.sched_dep_min)}</strong>
                    </span>
                    <span className="text-xs font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-lg border border-emerald-500/20">
                      {(flight.success_probability * 100).toFixed(0)}% safe
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-slate-300 bg-slate-950/50 p-2.5 rounded-xl border border-white/[0.06]">
                  <div className="flex items-center gap-2">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    <span>Layover: <strong>{flight.wait_minutes} min</strong></span>
                  </div>
                  <span className="text-[11px] text-slate-400 italic">
                    {flight.reasons[0] || "Meets safety threshold"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {data && filteredFlights.length === 0 && (
        <div className="glass-panel rounded-3xl p-8 text-center text-slate-400 text-xs">
          <AlertTriangle className="w-8 h-8 text-amber-400 mx-auto mb-2" />
          No onward flights met the minimum safety buffer for this carrier filter.
        </div>
      )}
    </div>
  );
}
