"use client";

import React, { useState, useEffect } from "react";
import {
  PlaneTakeoff,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Loader2,
  ArrowRight,
  Filter,
  ShieldCheck,
  Luggage,
  Calendar,
  Layers,
  Info,
} from "lucide-react";
import { fetchRecommendations } from "@/lib/api";
import { RankResponse, FlightOption } from "@/types";

export function FlightRecommender() {
  const [airport, setAirport] = useState("ORD");
  const [arrTime, setArrTime] = useState("14:00");
  const [weekday, setWeekday] = useState(2); // Wednesday
  const [hasBag, setHasBag] = useState(false);
  const [targetProb, setTargetProb] = useState(0.95);
  const [sortBy, setSortBy] = useState<"match" | "layover" | "reliability">("match");

  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<RankResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedCarrier, setSelectedCarrier] = useState<string>("ALL");

  // Fetch recommendations dynamically on parameter update or mount
  useEffect(() => {
    let active = true;
    const [hrs, mins] = arrTime.split(":").map((v) => parseInt(v, 10));
    const arrivalMin = (isNaN(hrs) ? 14 : hrs) * 60 + (isNaN(mins) ? 0 : mins);
    fetchRecommendations({
      airport,
      arrival_minutes: arrivalMin,
      weekday,
      has_checked_bag: hasBag,
      target: targetProb,
    })
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : String(err));
      });

    return () => {
      active = false;
    };
  }, [airport, arrTime, weekday, hasBag, targetProb]);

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

  const getAirlineName = (carrier: string) => {
    switch (carrier) {
      case "UA":
        return "United Airlines";
      case "AA":
        return "American Airlines";
      case "WN":
        return "Southwest Airlines";
      case "AS":
        return "Alaska Airlines";
      case "DL":
        return "Delta Air Lines";
      default:
        return `${carrier} Flight`;
    }
  };

  const allFlights: FlightOption[] = [];
  if (data?.recommended) allFlights.push(data.recommended);
  if (data?.alternatives) allFlights.push(...data.alternatives);

  // Filter & sort
  let processedFlights =
    selectedCarrier === "ALL"
      ? allFlights
      : allFlights.filter((f) => f.carrier === selectedCarrier);

  if (sortBy === "layover") {
    processedFlights = [...processedFlights].sort((a, b) => a.wait_minutes - b.wait_minutes);
  } else if (sortBy === "reliability") {
    processedFlights = [...processedFlights].sort(
      (a, b) => b.success_probability - a.success_probability
    );
  }

  const carriers = Array.from(new Set(allFlights.map((f) => f.carrier)));

  return (
    <div className="space-y-6">
      {/* Hero Flight Search & Configuration Console */}
      <div className="glass-panel rounded-3xl p-6 lg:p-8 space-y-6 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.08] pb-5">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="p-2.5 rounded-2xl bg-gradient-to-tr from-emerald-500/20 to-teal-500/20 text-emerald-400 border border-emerald-500/30">
                <PlaneTakeoff className="w-5 h-5" />
              </span>
              <div>
                <h2 className="text-lg font-extrabold text-white tracking-tight">
                  Self-Transfer Flight Recommender
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  &ldquo;Good matches have reasons&rdquo; &bull; Recommending onward flights with quantified reliability and plain-language rationale.
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <span className="text-[11px] font-mono px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/25 flex items-center gap-1.5 shadow-sm">
              <ShieldCheck className="w-3.5 h-3.5" />
              Conformal Guarantee (1 - &alpha; = {(targetProb * 100).toFixed(0)}%)
            </span>
            <span className="text-[11px] font-mono px-3 py-1 rounded-full bg-sky-500/10 text-sky-400 border border-sky-500/25 flex items-center gap-1.5 shadow-sm">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              Elip Multi-Objective
            </span>
          </div>
        </div>

        {/* Input Parameters Grid */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {/* Connection Hub */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-sky-400" />
              Transfer Hub Airport
            </label>
            <select
              value={airport}
              onChange={(e) => setAirport(e.target.value)}
              className="w-full bg-slate-950/80 border border-white/[0.12] rounded-2xl px-4 py-3 text-xs font-mono font-medium text-slate-100 focus:outline-none focus:border-sky-500"
            >
              <option value="ORD">ORD &bull; Chicago O&apos;Hare Hub</option>
              <option value="ATL">ATL &bull; Atlanta Hartsfield-Jackson Hub</option>
            </select>
          </div>

          {/* Touchdown Time */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-sky-400" />
              Inbound Touchdown Time
            </label>
            <input
              type="time"
              value={arrTime}
              onChange={(e) => setArrTime(e.target.value)}
              className="w-full bg-slate-950/80 border border-white/[0.12] rounded-2xl px-4 py-3 text-xs font-mono text-slate-100 focus:outline-none focus:border-sky-500"
            />
          </div>

          {/* Day of Week */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-sky-400" />
              Day of Departure
            </label>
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

          {/* Target Reliability */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label className="font-semibold text-slate-300">Target Reliability</label>
              <span className="font-mono font-bold text-emerald-400">{(targetProb * 100).toFixed(0)}%</span>
            </div>
            <input
              type="range"
              min="0.80"
              max="0.99"
              step="0.01"
              value={targetProb}
              onChange={(e) => setTargetProb(parseFloat(e.target.value))}
              className="w-full accent-emerald-500 cursor-pointer mt-2"
            />
          </div>
        </div>

        {/* Baggage Toggle & Quick Filter Chips */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-white/[0.08]">
          <label className="flex items-center gap-3 cursor-pointer text-xs font-medium text-slate-200 hover:text-white select-none">
            <input
              type="checkbox"
              checked={hasBag}
              onChange={(e) => setHasBag(e.target.checked)}
              className="rounded-lg border-slate-700 text-sky-500 bg-slate-950 w-4 h-4 cursor-pointer"
            />
            <Luggage className="w-4 h-4 text-amber-400" />
            <span>Checked Baggage (Requires carousel claim &amp; counter re-check at connection hub)</span>
          </label>

          <button
            onClick={() => {
              setLoading(true);
              const [hrs, mins] = arrTime.split(":").map((v) => parseInt(v, 10));
              const arrivalMin = (isNaN(hrs) ? 14 : hrs) * 60 + (isNaN(mins) ? 0 : mins);
              fetchRecommendations({
                airport,
                arrival_minutes: arrivalMin,
                weekday,
                has_checked_bag: hasBag,
                target: targetProb,
              })
                .then((res) => setData(res))
                .catch((err: unknown) => setError(err instanceof Error ? err.message : String(err)))
                .finally(() => setLoading(false));
            }}
            disabled={loading}
            className="px-6 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 via-teal-600 to-sky-600 hover:from-emerald-400 hover:to-sky-500 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2.5 transition-all shadow-lg shadow-emerald-500/25 active:scale-[0.99] disabled:opacity-50 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Evaluating Historical Schedules...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-emerald-200" />
                <span>Find Reasoned Onward Flights</span>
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

      {/* Featured Top Recommended Flight (#1 Match) */}
      {data?.recommended && selectedCarrier === "ALL" && (
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              #1 Ranked Recommended Itinerary (The Elip Pick)
            </h3>
            <span className="text-[11px] text-emerald-400 font-mono font-semibold">
              {(data.recommended.success_probability * 100).toFixed(1)}% Empirical Connection Reliability
            </span>
          </div>

          <div className="glass-panel-interactive rounded-3xl p-6 lg:p-7 border-emerald-500/40 space-y-5 relative overflow-hidden shadow-2xl">
            <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

            {/* Flight Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span
                  className={`text-sm font-black font-mono px-3.5 py-1.5 rounded-xl border shadow-sm ${getAirlineColor(
                    data.recommended.carrier
                  )}`}
                >
                  {data.recommended.carrier} {data.recommended.flight_number}
                </span>

                <div>
                  <div className="flex items-center gap-2.5 text-base font-extrabold text-white font-mono">
                    <span>{airport}</span>
                    <ArrowRight className="w-4 h-4 text-emerald-400" />
                    <span>{data.recommended.dest}</span>
                  </div>
                  <span className="text-[11px] text-slate-400">
                    {getAirlineName(data.recommended.carrier)} &bull; Commercial Scheduled Service
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-bold px-3.5 py-1.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 flex items-center gap-1.5 shadow-sm">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  Optimal Safety &amp; Buffer Balance
                </span>
              </div>
            </div>

            {/* Schedule & Cushion Row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-2xl bg-slate-950/80 border border-white/[0.08] text-center">
              <div className="p-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Scheduled Departure
                </span>
                <span className="text-xl font-black text-white font-mono">
                  {formatMinutesToTime(data.recommended.sched_dep_min)}
                </span>
                <span className="text-[10px] text-slate-500 block mt-0.5">Local airport time</span>
              </div>

              <div className="p-2 border-y sm:border-y-0 sm:border-x border-white/[0.08]">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Connection Layover Cushion
                </span>
                <span className="text-xl font-black text-sky-400 font-mono">
                  {data.recommended.wait_minutes} min
                </span>
                <span className="text-[10px] text-slate-500 block mt-0.5">
                  Includes {hasBag ? "25m bag recheck" : "terminal transfer"}
                </span>
              </div>

              <div className="p-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Calibrated On-Time Probability
                </span>
                <span className="text-xl font-black text-emerald-400 font-mono">
                  {(data.recommended.success_probability * 100).toFixed(1)}%
                </span>
                <span className="text-[10px] text-emerald-400/80 block mt-0.5">
                  Exceeds {(targetProb * 100).toFixed(0)}% nominal target
                </span>
              </div>
            </div>

            {/* Plain-Language Reason Cards ("Good matches have reasons") */}
            <div className="p-5 rounded-2xl bg-emerald-950/20 border border-emerald-500/30 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
                <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
                <span>Plain-Language Rationale for This Match:</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {data.recommended.reasons.map((r, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-950/60 border border-emerald-500/20 text-xs text-slate-200"
                  >
                    <span className="w-2 h-2 rounded-full bg-emerald-400 mt-1 shrink-0" />
                    <span>{r}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Alternative Recommendations Feed with Controls */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1">
          <div className="flex items-center gap-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Compatible Flights ({processedFlights.length})
            </h3>
            {carriers.length > 1 && (
              <div className="flex items-center gap-1.5">
                <Filter className="w-3 h-3 text-slate-500" />
                <div className="flex gap-1">
                  <button
                    onClick={() => setSelectedCarrier("ALL")}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                      selectedCarrier === "ALL"
                        ? "bg-sky-500/20 text-sky-300 border border-sky-500/40"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    All
                  </button>
                  {carriers.map((c) => (
                    <button
                      key={c}
                      onClick={() => setSelectedCarrier(c)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold font-mono transition-all ${
                        selectedCarrier === c
                          ? "bg-sky-500/20 text-sky-300 border border-sky-500/40"
                          : "text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Sort selector */}
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-500 font-semibold">Sort by:</span>
            <div className="flex gap-1 bg-slate-950/80 p-1 rounded-xl border border-white/[0.08]">
              <button
                onClick={() => setSortBy("match")}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all ${
                  sortBy === "match" ? "bg-slate-800 text-white" : "text-slate-400 hover:text-slate-200"
                }`}
              >
                Best Match
              </button>
              <button
                onClick={() => setSortBy("layover")}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all ${
                  sortBy === "layover" ? "bg-slate-800 text-white" : "text-slate-400 hover:text-slate-200"
                }`}
              >
                Shortest Wait
              </button>
              <button
                onClick={() => setSortBy("reliability")}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all ${
                  sortBy === "reliability"
                    ? "bg-slate-800 text-white"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                Reliability
              </button>
            </div>
          </div>
        </div>

        {/* Flight Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {processedFlights.map((flight, idx) => (
            <div
              key={flight.flight_number + idx}
              className="glass-panel-interactive rounded-2xl p-5 space-y-4 border-white/[0.08] hover:border-sky-500/40"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span
                    className={`text-xs font-bold font-mono px-3 py-1 rounded-xl border ${getAirlineColor(
                      flight.carrier
                    )}`}
                  >
                    {flight.carrier} {flight.flight_number}
                  </span>
                  <div>
                    <span className="text-xs font-bold text-white font-mono block">
                      {airport} &rarr; {flight.dest}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {getAirlineName(flight.carrier)}
                    </span>
                  </div>
                </div>

                <span className="text-xs font-mono font-bold text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-xl border border-emerald-500/25">
                  {(flight.success_probability * 100).toFixed(0)}% Reliable
                </span>
              </div>

              {/* Timing & Buffer */}
              <div className="grid grid-cols-2 gap-2 p-3 rounded-xl bg-slate-950/60 border border-white/[0.06] text-xs">
                <div>
                  <span className="text-[10px] text-slate-500 uppercase font-semibold block">Departure</span>
                  <span className="font-bold text-slate-200 font-mono text-sm">
                    {formatMinutesToTime(flight.sched_dep_min)}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 uppercase font-semibold block">Connection Layover</span>
                  <span className="font-bold text-sky-400 font-mono text-sm">
                    {flight.wait_minutes} min
                  </span>
                </div>
              </div>

              {/* Reason Snippet */}
              <div className="flex items-center gap-2 text-xs text-slate-300 italic">
                <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>{flight.reasons[0] || "Meets safety criteria"}</span>
              </div>
            </div>
          ))}
        </div>

        {processedFlights.length === 0 && !loading && (
          <div className="glass-panel rounded-3xl p-12 text-center text-slate-400 text-xs space-y-2">
            <Info className="w-8 h-8 text-sky-400 mx-auto" />
            <p className="font-semibold text-slate-300">No onward flights match this filter criteria.</p>
            <p className="text-[11px] text-slate-500">
              Try adjusting the touchdown time or toggling airline filters.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
