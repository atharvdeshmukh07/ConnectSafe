"use client";

import React, { useState, useEffect } from "react";
import {
  ShieldCheck,
  Sparkles,
  Loader2,
  ArrowRight,
  AlertCircle,
} from "lucide-react";
import { fetchBuffer, fetchRecommendations } from "@/lib/api";
import { BufferResponse, RankResponse, FlightOption } from "@/types";

export function PlanTransferView() {
  const [airport, setAirport] = useState("ORD");
  const [arrTime, setArrTime] = useState("14:00");
  const [hasBag, setHasBag] = useState(true);

  const [loading, setLoading] = useState(false);
  const [bufferData, setBufferData] = useState<BufferResponse | null>(null);
  const [rankData, setRankData] = useState<RankResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runCalculation = (hub = airport, time = arrTime, bags = hasBag) => {
    setLoading(true);
    setError(null);

    const [hrs, mins] = time.split(":").map((v) => parseInt(v, 10));
    const arrivalMin = (isNaN(hrs) ? 14 : hrs) * 60 + (isNaN(mins) ? 0 : mins);
    const arrivalHour = isNaN(hrs) ? 14 : hrs;
    const transferMinutes = 45 + (bags ? 25 : 0) + 20;

    Promise.all([
      fetchBuffer({
        airport: hub,
        arrival_hour: arrivalHour,
        weekday: 2,
        target: 0.95,
        transfer_minutes: transferMinutes,
      }),
      fetchRecommendations({
        airport: hub,
        arrival_minutes: arrivalMin,
        weekday: 2,
        has_checked_bag: bags,
        target: 0.95,
      }),
    ])
      .then(([buf, rank]) => {
        setBufferData(buf);
        setRankData(rank);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : String(err));
      })
      .finally(() => {
        setLoading(false);
      });
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchBuffer({
        airport: "ORD",
        arrival_hour: 14,
        weekday: 2,
        target: 0.95,
        transfer_minutes: 45 + 25 + 20,
      }),
      fetchRecommendations({
        airport: "ORD",
        arrival_minutes: 14 * 60,
        weekday: 2,
        has_checked_bag: true,
        target: 0.95,
      }),
    ])
      .then(([buf, rank]) => {
        if (active) {
          setBufferData(buf);
          setRankData(rank);
        }
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : String(err));
      });
    return () => {
      active = false;
    };
  }, []);

  const formatMinutesToTime = (minOfDay: number) => {
    const h = Math.floor(minOfDay / 60) % 24;
    const m = minOfDay % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  };

  const getAirlineColor = (carrier: string) => {
    switch (carrier) {
      case "UA":
        return "bg-blue-500/10 text-blue-400 border-blue-500/20";
      case "AA":
        return "bg-sky-500/10 text-sky-400 border-sky-500/20";
      case "WN":
        return "bg-amber-500/10 text-amber-400 border-amber-500/20";
      case "DL":
        return "bg-indigo-500/10 text-indigo-400 border-indigo-500/20";
      default:
        return "bg-slate-800 text-slate-300 border-slate-700";
    }
  };

  const flights: FlightOption[] = [];
  if (rankData?.recommended) flights.push(rankData.recommended);
  if (rankData?.alternatives) flights.push(...rankData.alternatives.slice(0, 3));

  const totalBuffer = bufferData ? bufferData.required_layover_min : 95;
  const transitTime = hasBag ? 50 : 25;
  const terminalTime = 20;
  const cushionTime = Math.max(15, totalBuffer - (transitTime + terminalTime));

  return (
    <div className="max-w-4xl mx-auto space-y-8 py-4">
      {/* Page Title */}
      <div className="text-center space-y-2">
        <h1 className="text-2xl sm:text-3xl font-semibold text-white tracking-tight">
          Plan Your Flight Transfer
        </h1>
        <p className="text-sm text-slate-400 max-w-lg mx-auto">
          Calculate calibrated connection buffers and discover reliable onward flights with plain-language reasons.
        </p>
      </div>

      {/* Clean Minimal Search Box */}
      <div className="card-clean p-6 sm:p-8 space-y-6 shadow-lg">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          {/* Hub Airport */}
          <div className="space-y-2">
            <label className="text-xs font-medium text-slate-300">
              Connection Hub
            </label>
            <select
              value={airport}
              onChange={(e) => setAirport(e.target.value)}
              className="w-full bg-[#161d2d] border border-white/[0.1] rounded-xl px-4 py-3 text-sm text-slate-100 focus:outline-none focus:border-sky-500 cursor-pointer"
            >
              <option value="ORD">Chicago O&apos;Hare (ORD)</option>
              <option value="ATL">Atlanta Hartsfield (ATL)</option>
            </select>
          </div>

          {/* Touchdown Time */}
          <div className="space-y-2">
            <label className="text-xs font-medium text-slate-300">
              Inbound Arrival Time
            </label>
            <input
              type="time"
              value={arrTime}
              onChange={(e) => setArrTime(e.target.value)}
              className="w-full bg-[#161d2d] border border-white/[0.1] rounded-xl px-4 py-3 text-sm text-slate-100 focus:outline-none focus:border-sky-500 cursor-pointer"
            />
          </div>

          {/* Checked Bags Toggle */}
          <div className="space-y-2 flex flex-col justify-end">
            <label className="flex items-center gap-3 p-3 bg-[#161d2d] border border-white/[0.1] rounded-xl cursor-pointer hover:border-white/20 transition-colors">
              <input
                type="checkbox"
                checked={hasBag}
                onChange={(e) => setHasBag(e.target.checked)}
                className="w-4 h-4 rounded text-sky-500 bg-slate-900 border-slate-700 cursor-pointer"
              />
              <span className="text-xs font-medium text-slate-200">
                Checked Bags
              </span>
            </label>
          </div>
        </div>

        {/* Action Button */}
        <div className="pt-2 flex justify-center">
          <button
            onClick={() => runCalculation()}
            disabled={loading}
            className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm transition-all shadow-md active:scale-[0.99] disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Calculating Safe Buffer...</span>
              </>
            ) : (
              <span>Find Safe Connections</span>
            )}
          </button>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Primary Results Section */}
      {bufferData && (
        <div className="space-y-6">
          {/* Layover Recommendation Hero Card */}
          <div className="card-clean p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/[0.08] pb-6">
              <div>
                <span className="text-xs font-semibold text-sky-400 uppercase tracking-wider block mb-1">
                  Recommended Layover
                </span>
                <div className="flex items-baseline gap-3">
                  <span className="text-4xl font-bold text-white tracking-tight">
                    {totalBuffer} min
                  </span>
                  <span className="text-sm text-slate-400">
                    ({(totalBuffer / 60).toFixed(1)} hours)
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs font-medium text-emerald-400 bg-emerald-500/10 px-3.5 py-2 rounded-xl border border-emerald-500/20 self-start sm:self-auto">
                <ShieldCheck className="w-4 h-4" />
                <span>95% On-Time Connection Guarantee</span>
              </div>
            </div>

            {/* Simple Visual Breakdown Bar */}
            <div className="space-y-3">
              <span className="text-xs font-medium text-slate-400 block">
                Layover Time Breakdown
              </span>

              <div className="h-4 w-full bg-[#161d2d] rounded-full overflow-hidden flex gap-1 p-0.5 border border-white/[0.06]">
                <div
                  style={{ width: `${(transitTime / totalBuffer) * 100}%` }}
                  className="h-full bg-blue-500 rounded-full"
                  title={`Deplaning & Bags: ${transitTime}m`}
                />
                <div
                  style={{ width: `${(terminalTime / totalBuffer) * 100}%` }}
                  className="h-full bg-slate-500 rounded-full"
                  title={`Terminal Transit: ${terminalTime}m`}
                />
                <div
                  style={{ width: `${(cushionTime / totalBuffer) * 100}%` }}
                  className="h-full bg-emerald-500 rounded-full"
                  title={`Safety Cushion: ${cushionTime}m`}
                />
              </div>

              <div className="flex items-center justify-between text-xs text-slate-400 pt-1">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-blue-500" />
                  Deplaning &amp; Bags ({transitTime}m)
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-slate-500" />
                  Terminal Transit ({terminalTime}m)
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  Safety Cushion ({cushionTime}m)
                </span>
              </div>
            </div>
          </div>

          {/* Recommended Flights List */}
          {flights.length > 0 && (
            <div className="space-y-4">
              <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">
                Recommended Onward Flights ({flights.length})
              </h2>

              <div className="space-y-3">
                {flights.map((flight, idx) => (
                  <div
                    key={flight.flight_number + idx}
                    className="card-clean p-5 sm:p-6 space-y-4 hover:border-white/20 transition-all"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span
                          className={`text-xs font-mono font-bold px-3 py-1 rounded-lg border ${getAirlineColor(
                            flight.carrier
                          )}`}
                        >
                          {flight.carrier} {flight.flight_number}
                        </span>

                        <div className="flex items-center gap-2 text-sm font-semibold text-white">
                          <span>{airport}</span>
                          <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
                          <span>{flight.dest}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 text-xs">
                        <span className="text-slate-400">
                          Departs: <strong className="text-white">{formatMinutesToTime(flight.sched_dep_min)}</strong>
                        </span>
                        <span className="text-slate-400">
                          Layover: <strong className="text-sky-400">{flight.wait_minutes} min</strong>
                        </span>
                        <span className="text-emerald-400 font-medium bg-emerald-500/10 px-2.5 py-1 rounded-lg border border-emerald-500/20">
                          {(flight.success_probability * 100).toFixed(0)}% Reliable
                        </span>
                      </div>
                    </div>

                    {/* Plain Language Reason */}
                    {flight.reasons && flight.reasons.length > 0 && (
                      <div className="p-3 bg-white/[0.02] border border-white/[0.04] rounded-xl text-xs text-slate-300 flex items-start gap-2.5">
                        <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                        <span>{flight.reasons[0]}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
