"use client";

import React, { useState } from "react";
import { PlaneTakeoff, CheckCircle2, AlertTriangle, Sparkles, Loader2 } from "lucide-react";
import { fetchRecommendations } from "@/lib/api";
import { FlightRecommendation } from "@/types";

export function FlightRecommender() {
  const [airport, setAirport] = useState("ORD");
  const [arrTime, setArrTime] = useState("14:00");
  const [hasBag, setHasBag] = useState(false);
  const [loading, setLoading] = useState(false);
  const [flights, setFlights] = useState<FlightRecommendation[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSearch = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchRecommendations({
        inbound_arrival: `2026-06-17T${arrTime}:00`,
        connection_airport: airport,
        has_checked_bag: hasBag,
        target_success_prob: 0.95,
        max_candidates: 5,
        preferred_carriers: ["AA", "DL"],
        disliked_carriers: ["NK"],
      });
      setFlights(data.recommendations);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <PlaneTakeoff className="w-4 h-4 text-sky-400" />
            <span>Multi-Objective Flight Ranking</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Ranks onward flights balancing delay risk, layover cushion, and user carrier preferences with plain-language reasons.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-300">Connection Airport</label>
            <input
              type="text"
              value={airport}
              onChange={(e) => setAirport(e.target.value.toUpperCase())}
              className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3 py-2 text-xs font-mono text-slate-200 uppercase focus:outline-none focus:border-sky-500"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-300">Inbound Arrival</label>
            <input
              type="time"
              value={arrTime}
              onChange={(e) => setArrTime(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
            />
          </div>

          <div className="flex items-end pb-1.5">
            <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-300 hover:text-white">
              <input
                type="checkbox"
                checked={hasBag}
                onChange={(e) => setHasBag(e.target.checked)}
                className="rounded border-slate-700 text-sky-500 bg-slate-950 w-4 h-4"
              />
              <span>Checked Baggage</span>
            </label>
          </div>
        </div>

        <button
          onClick={handleSearch}
          disabled={loading}
          className="w-full py-2.5 rounded-xl bg-gradient-to-r from-sky-600 to-blue-600 hover:from-sky-500 hover:to-blue-500 text-white font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all shadow-lg shadow-sky-600/20 disabled:opacity-50"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Ranking Onward Flights...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              <span>Find &amp; Rank Onward Connections</span>
            </>
          )}
        </button>

        {error && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs">
            {error}
          </div>
        )}
      </div>

      {/* Flight Cards Feed */}
      {flights && flights.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-400 px-1">
            <span>Recommended Onward Flights ({flights.length})</span>
            <span className="text-[11px] font-medium text-sky-400">Elip Reason Ranking</span>
          </div>

          {flights.map((flight, idx) => {
            const isTop = idx === 0;
            return (
              <div
                key={flight.flight_number + idx}
                className={`p-4 rounded-2xl border transition-all ${
                  isTop
                    ? "bg-gradient-to-br from-slate-900 via-slate-900 to-sky-950/40 border-sky-500/50 shadow-lg shadow-sky-950/30 ring-1 ring-sky-500/20"
                    : "bg-slate-900/60 border-slate-800 hover:border-slate-700"
                }`}
              >
                {/* Header row */}
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono font-bold text-xs px-2.5 py-1 rounded-lg bg-slate-800 text-sky-400 border border-slate-700">
                      {flight.carrier}
                    </span>
                    <span className="font-semibold text-sm text-white">
                      Flight {flight.flight_number}
                    </span>
                    <span className="text-xs text-slate-400 font-mono">
                      {flight.origin} &rarr; {flight.destination}
                    </span>
                  </div>

                  {isTop ? (
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" />
                      Top Recommended
                    </span>
                  ) : (
                    <span className="text-xs text-slate-500 font-mono">Rank #{idx + 1}</span>
                  )}
                </div>

                {/* Metrics row */}
                <div className="grid grid-cols-3 gap-2 py-2 border-y border-slate-800/80 text-center mb-3">
                  <div>
                    <span className="text-[10px] uppercase text-slate-500 block">Departs</span>
                    <span className="text-xs sm:text-sm font-semibold text-slate-200">
                      {flight.departure_time}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase text-slate-500 block">Layover Time</span>
                    <span className="text-xs sm:text-sm font-semibold text-sky-400">
                      {flight.layover_minutes} min
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase text-slate-500 block">Safety Margin</span>
                    <span className="text-xs sm:text-sm font-semibold text-emerald-400">
                      {(flight.success_probability * 100).toFixed(1)}%
                    </span>
                  </div>
                </div>

                {/* Elip Plain Language Reason Box */}
                <div className="flex items-start gap-2 bg-slate-950/70 p-2.5 rounded-xl border border-slate-800 text-xs">
                  <Sparkles className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-slate-300">Why this flight: </span>
                    <span className="text-slate-300">{flight.reason}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {flights && flights.length === 0 && (
        <div className="p-8 text-center text-slate-400 text-xs bg-slate-900/40 rounded-2xl border border-slate-800">
          <AlertTriangle className="w-6 h-6 text-amber-400 mx-auto mb-2" />
          No onward flights met the minimum safety buffer criteria for this schedule.
        </div>
      )}
    </div>
  );
}
