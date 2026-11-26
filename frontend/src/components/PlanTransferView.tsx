"use client";

import React, { useEffect, useState } from "react";
import {
  Clock,
  Luggage,
  Search,
  Sparkles,
  Plane,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { fetchBuffer, fetchRecommendations } from "@/lib/api";
import { BufferResponse, FlightOption, RankResponse } from "@/types";

const POPULAR_HUBS = [
  { code: "ORD", name: "Chicago O'Hare (ORD)" },
  { code: "ATL", name: "Atlanta Hartsfield (ATL)" },
  { code: "DFW", name: "Dallas/Fort Worth (DFW)" },
  { code: "DEN", name: "Denver International (DEN)" },
  { code: "LAX", name: "Los Angeles (LAX)" },
  { code: "LGA", name: "New York LaGuardia (LGA)" },
  { code: "JFK", name: "New York JFK (JFK)" },
  { code: "MIA", name: "Miami International (MIA)" },
  { code: "BOS", name: "Boston Logan (BOS)" },
  { code: "SEA", name: "Seattle-Tacoma (SEA)" },
  { code: "SFO", name: "San Francisco (SFO)" },
  { code: "PHX", name: "Phoenix Sky Harbor (PHX)" },
];

const WEEKDAYS = [
  { val: 0, label: "Mon" },
  { val: 1, label: "Tue" },
  { val: 2, label: "Wed" },
  { val: 3, label: "Thu" },
  { val: 4, label: "Fri" },
  { val: 5, label: "Sat" },
  { val: 6, label: "Sun" },
];

const PRESETS = [
  {
    title: "Chicago (ORD) Afternoon",
    desc: "Peak arrival with checked luggage",
    airport: "ORD",
    time: "14:00",
    weekday: 2,
    hasBag: true,
    target: 0.95,
  },
  {
    title: "Atlanta (ATL) Express",
    desc: "Midday connection, carry-on only",
    airport: "ATL",
    time: "10:30",
    weekday: 3,
    hasBag: false,
    target: 0.95,
  },
  {
    title: "Dallas (DFW) Evening",
    desc: "Peak hour with high protection",
    airport: "DFW",
    time: "18:15",
    weekday: 4,
    hasBag: true,
    target: 0.98,
  },
  {
    title: "Denver (DEN) Mountain Hub",
    desc: "Transfer with extra weather buffer",
    airport: "DEN",
    time: "12:00",
    weekday: 1,
    hasBag: true,
    target: 0.95,
  },
];

export function PlanTransferView() {
  const [airport, setAirport] = useState("ORD");
  const [arrTime, setArrTime] = useState("14:00");
  const [weekday, setWeekday] = useState(2);
  const [hasBag, setHasBag] = useState(true);
  const [targetReliability, setTargetReliability] = useState(0.95);
  const [inboundCarrier, setInboundCarrier] = useState("");
  const [searchDest, setSearchDest] = useState("");

  const [bufferData, setBufferData] = useState<BufferResponse | null>(null);
  const [rankData, setRankData] = useState<RankResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedFlight, setExpandedFlight] = useState<string | null>(null);

  const runCalculation = (
    hub = airport,
    time = arrTime,
    bag = hasBag,
    target = targetReliability,
    carrier = inboundCarrier,
    day = weekday
  ) => {
    setLoading(true);
    setError(null);

    const [hours, mins] = time.split(":").map(Number);
    const arrivalMinutes = (hours || 0) * 60 + (mins || 0);
    const transferMinutes = (bag ? 50 : 25) + 20 + 20;

    Promise.all([
      fetchBuffer({
        airport: hub,
        arrival_hour: hours || 0,
        weekday: day,
        target,
        transfer_minutes: transferMinutes,
        inbound_carrier: carrier || undefined,
      }),
      fetchRecommendations({
        airport: hub,
        arrival_minutes: arrivalMinutes,
        weekday: day,
        has_checked_bag: bag,
        target,
        inbound_carrier: carrier || undefined,
      }),
    ])
      .then(([buf, rank]) => {
        setBufferData(buf);
        setRankData(rank);
        setLoading(false);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : String(err));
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
        transfer_minutes: 50 + 20 + 20,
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

  const allFlights: FlightOption[] = [];
  if (rankData?.recommended) allFlights.push(rankData.recommended);
  if (rankData?.alternatives) allFlights.push(...rankData.alternatives);

  const filteredFlights = searchDest
    ? allFlights.filter(
        (f) =>
          f.dest.toUpperCase().includes(searchDest.toUpperCase()) ||
          f.carrier.toUpperCase().includes(searchDest.toUpperCase()) ||
          f.flight_number.includes(searchDest)
      )
    : allFlights;

  const totalBuffer = bufferData ? bufferData.required_layover_min : 95;
  const transitTime = hasBag ? 50 : 25;
  const terminalTime = 20;
  const cushionTime = Math.max(15, totalBuffer - (transitTime + terminalTime));

  return (
    <div className="space-y-8">
      {/* Title & Presets */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-2 border-b border-white/[0.08]">
        <div>
          <h1 className="text-2xl font-semibold text-white tracking-tight flex items-center gap-2.5">
            <Plane className="w-6 h-6 text-sky-400" />
            <span>Connection Layover Planner</span>
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Calculate safe connection times for separate tickets and find reliable onward flights.
          </p>
        </div>

        {/* Quick Travel Scenarios */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
          <span className="text-slate-400 shrink-0 font-medium">Quick Scenarios:</span>
          {PRESETS.map((p) => (
            <button
              key={p.title}
              type="button"
              onClick={() => {
                setAirport(p.airport);
                setArrTime(p.time);
                setWeekday(p.weekday);
                setHasBag(p.hasBag);
                setTargetReliability(p.target);
                runCalculation(p.airport, p.time, p.hasBag, p.target, inboundCarrier, p.weekday);
              }}
              className="px-3 py-1.5 rounded-lg bg-[#141d33] border border-white/10 hover:border-sky-500/50 hover:bg-[#18233d] text-slate-300 hover:text-white transition-all shrink-0 cursor-pointer text-xs"
            >
              {p.title}
            </button>
          ))}
        </div>
      </div>

      {/* Main Trip Configurator */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#111726]/80 p-6 sm:p-7 space-y-6 shadow-sm">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {/* Transfer Airport */}
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Transfer Airport
            </label>
            <select
              value={airport}
              onChange={(e) => setAirport(e.target.value)}
              className="w-full bg-[#161d2d] border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-sky-500 cursor-pointer"
            >
              {POPULAR_HUBS.map((h) => (
                <option key={h.code} value={h.code}>
                  {h.name}
                </option>
              ))}
            </select>
          </div>

          {/* Inbound Touchdown Time */}
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Inbound Landing Time
            </label>
            <input
              type="time"
              value={arrTime}
              onChange={(e) => setArrTime(e.target.value)}
              className="w-full bg-[#161d2d] border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-sky-500 cursor-pointer"
            />
          </div>

          {/* Inbound Airline */}
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              First Flight Airline
            </label>
            <select
              value={inboundCarrier}
              onChange={(e) => setInboundCarrier(e.target.value)}
              className="w-full bg-[#161d2d] border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-sky-500 cursor-pointer"
            >
              <option value="">Any Airline</option>
              <option value="UA">United Airlines (UA)</option>
              <option value="AA">American Airlines (AA)</option>
              <option value="DL">Delta Air Lines (DL)</option>
              <option value="WN">Southwest Airlines (WN)</option>
              <option value="OO">SkyWest (OO)</option>
              <option value="NK">Spirit Airlines (NK)</option>
            </select>
          </div>

          {/* Day of Week */}
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Day of Travel
            </label>
            <div className="flex gap-1">
              {WEEKDAYS.map((d) => (
                <button
                  key={d.val}
                  type="button"
                  onClick={() => setWeekday(d.val)}
                  className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    weekday === d.val
                      ? "bg-sky-500 text-white shadow-sm"
                      : "bg-[#161d2d] border border-white/10 text-slate-400 hover:text-white"
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Baggage & Protection Level */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-4 border-t border-white/[0.08]">
          {/* Checked Bags Toggle */}
          <div className="flex items-center justify-between p-4 rounded-xl bg-[#141b2c] border border-white/10">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-sky-500/10 flex items-center justify-center text-sky-400">
                <Luggage className="w-4 h-4" />
              </div>
              <div>
                <span className="text-xs font-semibold text-white block">Luggage Collection</span>
                <span className="text-[11px] text-slate-400">
                  {hasBag ? "Checked bags (+30 min reclaim & re-check)" : "Carry-on only (no baggage claim needed)"}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setHasBag(!hasBag)}
              className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer ${
                hasBag ? "bg-sky-500" : "bg-slate-700"
              }`}
            >
              <span
                className={`w-5 h-5 rounded-full bg-white absolute top-0.5 transition-transform ${
                  hasBag ? "left-6.5" : "left-0.5"
                }`}
              />
            </button>
          </div>

          {/* Protection Guarantee Level */}
          <div className="p-4 rounded-xl bg-[#141b2c] border border-white/10 space-y-2">
            <div className="flex justify-between items-center text-xs">
              <span className="font-semibold text-slate-200">Connection Safety Guarantee</span>
              <span className="font-mono text-sky-400 font-semibold">
                {(targetReliability * 100).toFixed(0)}% On-Time Assurance
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {[
                { val: 0.90, label: "90% Fast" },
                { val: 0.95, label: "95% Safe" },
                { val: 0.98, label: "98% High" },
                { val: 0.99, label: "99% Max" },
              ].map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  onClick={() => setTargetReliability(opt.val)}
                  className={`py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                    targetReliability === opt.val
                      ? "bg-sky-500 text-white font-semibold"
                      : "bg-[#182135] text-slate-400 hover:text-white"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Primary Action Button */}
        <div className="flex justify-end pt-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => runCalculation()}
            className="w-full sm:w-auto px-7 py-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-white font-semibold text-xs sm:text-sm transition-all shadow-md shadow-sky-500/20 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {loading ? (
              <>
                <Clock className="w-4 h-4 animate-spin" />
                <span>Checking Connection Safety...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Check Layover &amp; Find Flights</span>
              </>
            )}
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs">
          {error}
        </div>
      )}

      {/* Connection Summary Card */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#111726]/80 p-6 sm:p-7 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-3">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Recommended Layover Time for {airport}
            </span>
            <div className="flex items-baseline gap-3 mt-1.5">
              <span className="text-3xl sm:text-4xl font-bold text-white tracking-tight tabular-nums">
                {Math.floor(totalBuffer / 60)}h {totalBuffer % 60}m
              </span>
              <span className="text-xs text-slate-400 font-mono">
                ({totalBuffer} minutes minimum layover)
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-medium flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{(targetReliability * 100).toFixed(0)}% Connection Success Rate</span>
            </span>
          </div>
        </div>

        {/* Visual Layover Breakdown */}
        <div className="space-y-2.5">
          <div className="h-3.5 w-full bg-slate-800 rounded-full overflow-hidden flex">
            <div
              style={{ width: `${(transitTime / totalBuffer) * 100}%` }}
              className="bg-sky-500 h-full transition-all"
              title={`Deplane & Baggage: ${transitTime}m`}
            />
            <div
              style={{ width: `${(terminalTime / totalBuffer) * 100}%` }}
              className="bg-indigo-500 h-full transition-all"
              title={`Terminal Transit & Security: ${terminalTime}m`}
            />
            <div
              style={{ width: `${(cushionTime / totalBuffer) * 100}%` }}
              className="bg-emerald-500 h-full transition-all"
              title={`Safety Delay Cushion: ${cushionTime}m`}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between text-xs text-slate-400 pt-1 gap-2">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-sm bg-sky-500" />
              <span>Taxi &amp; Baggage Claim: {transitTime}m</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-sm bg-indigo-500" />
              <span>Terminal Change &amp; Security: {terminalTime}m</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
              <span className="text-emerald-400 font-medium">
                Weather &amp; Delay Safety Cushion: +{cushionTime}m
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Onward Flight Options Table */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-white tracking-tight">
              Onward Connecting Flight Options
            </h2>
            <p className="text-xs text-slate-400">
              Flights scheduled after your required layover, ranked by connection reliability.
            </p>
          </div>

          {/* Filter Destination */}
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
            <input
              type="text"
              value={searchDest}
              onChange={(e) => setSearchDest(e.target.value)}
              placeholder="Filter by city or airline..."
              className="w-full bg-[#141b2c] border border-white/10 rounded-xl pl-8 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
            />
          </div>
        </div>

        {/* Results Table */}
        <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111726]/80 shadow-sm">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/[0.08] bg-[#141d33] text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <tr>
                <th className="py-3.5 pl-5 pr-3">Flight</th>
                <th className="px-3 py-3.5">Route</th>
                <th className="px-3 py-3.5">Departure</th>
                <th className="px-3 py-3.5">Layover Time</th>
                <th className="px-3 py-3.5">Safety Buffer</th>
                <th className="px-3 py-3.5">Connection Status</th>
                <th className="px-3 py-3.5 text-right pr-5">Why this flight?</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.04]">
              {filteredFlights.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    No connecting flights found for this time slot. Try adjusting your landing time or airport.
                  </td>
                </tr>
              ) : (
                filteredFlights.map((flight, idx) => {
                  const flightKey = `${flight.carrier}-${flight.flight_number}-${idx}`;
                  const isExpanded = expandedFlight === flightKey;
                  const prob = flight.success_probability;
                  const isSafe = prob >= targetReliability;
                  const isBorderline = prob >= 0.85 && prob < targetReliability;

                  const margin = flight.wait_minutes - totalBuffer;

                  return (
                    <React.Fragment key={flightKey}>
                      <tr
                        onClick={() => setExpandedFlight(isExpanded ? null : flightKey)}
                        className="hover:bg-white/[0.02] transition-colors cursor-pointer"
                      >
                        <td className="py-3.5 pl-5 pr-3">
                          <div className="font-mono text-sm font-semibold text-white">
                            {flight.carrier} {flight.flight_number}
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono">
                            {flight.carrier === "UA" ? "United" : flight.carrier === "AA" ? "American" : flight.carrier === "DL" ? "Delta" : "Commercial"}
                          </div>
                        </td>
                        <td className="px-3 py-3.5">
                          <span className="font-mono text-xs font-semibold text-slate-200">
                            {airport} → {flight.dest}
                          </span>
                        </td>
                        <td className="px-3 py-3.5 font-mono text-slate-200">
                          {formatMinutesToTime(flight.sched_dep_min)}
                        </td>
                        <td className="px-3 py-3.5">
                          <span className="font-mono font-medium text-white">
                            {Math.floor(flight.wait_minutes / 60)}h {flight.wait_minutes % 60}m
                          </span>
                        </td>
                        <td className="px-3 py-3.5 font-mono">
                          <span className={margin >= 0 ? "text-emerald-400" : "text-red-400"}>
                            {margin >= 0 ? `+${margin}m extra` : `${margin}m tight`}
                          </span>
                        </td>
                        <td className="px-3 py-3.5">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider ${
                              isSafe
                                ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                                : isBorderline
                                ? "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                                : "bg-red-500/10 text-red-400 border border-red-500/20"
                            }`}
                          >
                            {isSafe ? <CheckCircle2 className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
                            {isSafe ? "Safe Connection" : isBorderline ? "Borderline" : "Risky"} ({(prob * 100).toFixed(0)}%)
                          </span>
                        </td>
                        <td className="px-3 py-3.5 text-right pr-5 text-slate-400">
                          {isExpanded ? <ChevronUp className="w-4 h-4 ml-auto" /> : <ChevronDown className="w-4 h-4 ml-auto" />}
                        </td>
                      </tr>

                      {/* Expandable reasons */}
                      {isExpanded && (
                        <tr className="bg-[#141c2e]/60">
                          <td colSpan={7} className="p-4 pl-6 border-b border-white/[0.04]">
                            <div className="space-y-2">
                              <span className="text-[11px] font-semibold uppercase tracking-wider text-sky-400">
                                Match Highlights &amp; Transfer Reasons:
                              </span>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-slate-300">
                                {flight.reasons && flight.reasons.length > 0 ? (
                                  flight.reasons.map((r, i) => (
                                    <div key={i} className="flex items-start gap-2">
                                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                                      <span>{r}</span>
                                    </div>
                                  ))
                                ) : (
                                  <div className="text-slate-400">
                                    Meets the recommended layover buffer with a safe connection cushion.
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
