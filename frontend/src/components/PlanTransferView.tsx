"use client";

import React, { useEffect, useState } from "react";
import {
  Clock,
  Luggage,
  Search,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CloudRain,
  Sun,
  Snowflake,
  ShieldAlert,
  Briefcase,
  Zap,
} from "lucide-react";
import { fetchBuffer, fetchRecommendations } from "@/lib/api";
import { BufferResponse, FlightOption, RankResponse } from "@/types";

const POPULAR_HUBS = [
  { code: "ORD", name: "Chicago O'Hare (ORD)", city: "Chicago, IL" },
  { code: "ATL", name: "Atlanta Hartsfield (ATL)", city: "Atlanta, GA" },
  { code: "DFW", name: "Dallas/Fort Worth (DFW)", city: "Dallas, TX" },
  { code: "DEN", name: "Denver International (DEN)", city: "Denver, CO" },
  { code: "LAX", name: "Los Angeles (LAX)", city: "Los Angeles, CA" },
  { code: "LGA", name: "New York LaGuardia (LGA)", city: "New York, NY" },
  { code: "JFK", name: "New York JFK (JFK)", city: "New York, NY" },
  { code: "MIA", name: "Miami International (MIA)", city: "Miami, FL" },
  { code: "BOS", name: "Boston Logan (BOS)", city: "Boston, MA" },
  { code: "SEA", name: "Seattle-Tacoma (SEA)", city: "Seattle, WA" },
  { code: "SFO", name: "San Francisco (SFO)", city: "San Francisco, CA" },
  { code: "PHX", name: "Phoenix Sky Harbor (PHX)", city: "Phoenix, AZ" },
];

const WEEKDAYS = [
  { val: 0, label: "Mon", full: "Monday" },
  { val: 1, label: "Tue", full: "Tuesday" },
  { val: 2, label: "Wed", full: "Wednesday" },
  { val: 3, label: "Thu", full: "Thursday" },
  { val: 4, label: "Fri", full: "Friday" },
  { val: 5, label: "Sat", full: "Saturday" },
  { val: 6, label: "Sun", full: "Sunday" },
];

const PRESETS = [
  {
    title: "Chicago (ORD) Afternoon",
    subtitle: "Peak afternoon arrival with checked luggage",
    airport: "ORD",
    time: "14:00",
    weekday: 2,
    hasBag: true,
    target: 0.95,
  },
  {
    title: "Atlanta (ATL) Express",
    subtitle: "Midday connection, carry-on bags only",
    airport: "ATL",
    time: "10:30",
    weekday: 3,
    hasBag: false,
    target: 0.95,
  },
  {
    title: "Dallas (DFW) Evening",
    subtitle: "Transcon flight with 98% high security",
    airport: "DFW",
    time: "18:15",
    weekday: 4,
    hasBag: true,
    target: 0.98,
  },
  {
    title: "Denver (DEN) Mountain Hub",
    subtitle: "Winter weather buffer & mountain connection",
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

  // AI Weather Simulator State
  const [weatherCondition, setWeatherCondition] = useState<"clear" | "rain" | "storm">("clear");
  const [weatherDelayOffset, setWeatherDelayOffset] = useState(0);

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
    day = weekday,
    extraDelay = weatherDelayOffset
  ) => {
    setLoading(true);
    setError(null);

    const [hours, mins] = time.split(":").map(Number);
    const arrivalMinutes = (hours || 0) * 60 + (mins || 0);
    const transferMinutes = (bag ? 50 : 25) + 20 + 20 + extraDelay;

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

  const handleWeatherChange = (condition: "clear" | "rain" | "storm") => {
    setWeatherCondition(condition);
    const offset = condition === "clear" ? 0 : condition === "rain" ? 15 : 30;
    setWeatherDelayOffset(offset);
    runCalculation(airport, arrTime, hasBag, targetReliability, inboundCarrier, weekday, offset);
  };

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

  const totalBuffer = (bufferData ? bufferData.required_layover_min : 95) + weatherDelayOffset;
  const transitTime = hasBag ? 50 : 25;
  const terminalTime = 20;
  const cushionTime = Math.max(20, totalBuffer - (transitTime + terminalTime));

  const selectedAirportObj = POPULAR_HUBS.find((h) => h.code === airport) || POPULAR_HUBS[0];

  return (
    <div className="space-y-10 w-full">
      {/* Hero Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-white/[0.08]">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-500/10 border border-sky-500/20 text-sky-400 text-xs font-semibold uppercase tracking-wider">
            <Zap className="w-3.5 h-3.5 text-sky-400" />
            <span>Virtual Interline Protection</span>
          </div>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight">
            Smart Flight Layover Planner
          </h1>
          <p className="text-sm sm:text-base text-slate-300 max-w-2xl">
            Protect your self-transfer connections with calibrated layover buffers and plain-language match reasons.
          </p>
        </div>

        {/* Quick Scenario Pills */}
        <div className="flex flex-col gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-sky-400" />
            <span>Quick Test Scenarios</span>
          </span>
          <div className="flex flex-wrap gap-2.5">
            {PRESETS.map((p) => {
              const active = airport === p.airport && arrTime === p.time && hasBag === p.hasBag;
              return (
                <button
                  key={p.title}
                  type="button"
                  onClick={() => {
                    setAirport(p.airport);
                    setArrTime(p.time);
                    setWeekday(p.weekday);
                    setHasBag(p.hasBag);
                    setTargetReliability(p.target);
                    runCalculation(p.airport, p.time, p.hasBag, p.target, inboundCarrier, p.weekday, weatherDelayOffset);
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                    active
                      ? "bg-sky-500 text-white font-semibold shadow-md shadow-sky-500/20 ring-1 ring-sky-300"
                      : "bg-[#131b2e] border border-white/10 text-slate-300 hover:text-white hover:border-white/20"
                  }`}
                >
                  {p.title}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Full-Scale 2-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 w-full items-start">
        {/* LEFT COLUMN: The Interactive Configurator (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-3xl border border-white/10 bg-[#0d1424]/90 backdrop-blur-xl p-6 sm:p-8 space-y-7 shadow-xl">
            {/* Step 1 Header */}
            <div className="flex items-center justify-between pb-4 border-b border-white/[0.08]">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-sky-400 block">
                  Configuration
                </span>
                <h2 className="text-xl font-bold text-white tracking-tight">
                  Step 1: Your Flight Itinerary
                </h2>
              </div>
              <span className="w-8 h-8 rounded-full bg-sky-500/10 text-sky-400 border border-sky-500/20 flex items-center justify-center font-mono font-bold text-sm">
                1
              </span>
            </div>

            {/* Airport Dropdown */}
            <div className="space-y-2.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
                Connection Transit Airport
              </label>
              <div className="relative">
                <select
                  value={airport}
                  onChange={(e) => setAirport(e.target.value)}
                  className="w-full bg-[#162035] border border-white/15 rounded-2xl px-4 py-3.5 text-sm text-white font-medium focus:outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20 cursor-pointer appearance-none"
                >
                  {POPULAR_HUBS.map((h) => (
                    <option key={h.code} value={h.code}>
                      {h.name} ({h.city})
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              </div>
            </div>

            {/* Landing Time & Airline Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Landing Time */}
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
                  Landing Time
                </label>
                <div className="relative">
                  <input
                    type="time"
                    value={arrTime}
                    onChange={(e) => setArrTime(e.target.value)}
                    className="w-full bg-[#162035] border border-white/15 rounded-2xl px-4 py-3.5 text-sm text-white font-mono font-semibold focus:outline-none focus:border-sky-400 cursor-pointer"
                  />
                </div>
              </div>

              {/* Operating Airline */}
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
                  Inbound Airline
                </label>
                <div className="relative">
                  <select
                    value={inboundCarrier}
                    onChange={(e) => setInboundCarrier(e.target.value)}
                    className="w-full bg-[#162035] border border-white/15 rounded-2xl px-4 py-3.5 text-sm text-white font-medium focus:outline-none focus:border-sky-400 cursor-pointer appearance-none"
                  >
                    <option value="">Any Carrier</option>
                    <option value="UA">United Airlines (UA)</option>
                    <option value="AA">American Airlines (AA)</option>
                    <option value="DL">Delta Air Lines (DL)</option>
                    <option value="WN">Southwest Airlines (WN)</option>
                    <option value="OO">SkyWest Airlines (OO)</option>
                    <option value="NK">Spirit Airlines (NK)</option>
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                </div>
              </div>
            </div>

            {/* Day of Week */}
            <div className="space-y-2.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
                Day of Travel
              </label>
              <div className="grid grid-cols-7 gap-1.5">
                {WEEKDAYS.map((d) => (
                  <button
                    key={d.val}
                    type="button"
                    onClick={() => setWeekday(d.val)}
                    className={`py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      weekday === d.val
                        ? "bg-sky-500 text-white shadow-md shadow-sky-500/20"
                        : "bg-[#162035] border border-white/10 text-slate-400 hover:text-white"
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Luggage Mode Selection (2 Big Clickable Cards) */}
            <div className="space-y-2.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
                Luggage Transfer Mode
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Carry-on */}
                <button
                  type="button"
                  onClick={() => setHasBag(false)}
                  className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-start gap-3.5 ${
                    !hasBag
                      ? "bg-sky-500/15 border-sky-400 ring-2 ring-sky-400/30"
                      : "bg-[#162035] border-white/10 hover:border-white/20"
                  }`}
                >
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${!hasBag ? "bg-sky-500 text-white" : "bg-white/10 text-slate-300"}`}>
                    <Briefcase className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-sm font-bold text-white block">Carry-On Only</span>
                    <span className="text-[11px] text-slate-400">Direct gate transit, no bag reclaim</span>
                  </div>
                </button>

                {/* Checked Bags */}
                <button
                  type="button"
                  onClick={() => setHasBag(true)}
                  className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-start gap-3.5 ${
                    hasBag
                      ? "bg-sky-500/15 border-sky-400 ring-2 ring-sky-400/30"
                      : "bg-[#162035] border-white/10 hover:border-white/20"
                  }`}
                >
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${hasBag ? "bg-sky-500 text-white" : "bg-white/10 text-slate-300"}`}>
                    <Luggage className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-sm font-bold text-white block">Checked Bags</span>
                    <span className="text-[11px] text-slate-400">+30 min reclaim &amp; re-check</span>
                  </div>
                </button>
              </div>
            </div>

            {/* Protection Level Cards */}
            <div className="space-y-2.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
                Connection Safety Assurance
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { val: 0.90, label: "90%", desc: "Fast" },
                  { val: 0.95, label: "95%", desc: "Safe (Rec)" },
                  { val: 0.98, label: "98%", desc: "High" },
                  { val: 0.99, label: "99%", desc: "Max" },
                ].map((tier) => (
                  <button
                    key={tier.val}
                    type="button"
                    onClick={() => setTargetReliability(tier.val)}
                    className={`py-3 px-2 rounded-2xl border text-center transition-all cursor-pointer ${
                      targetReliability === tier.val
                        ? "bg-emerald-500/15 border-emerald-400 text-emerald-300 ring-2 ring-emerald-400/30"
                        : "bg-[#162035] border-white/10 text-slate-400 hover:text-white"
                    }`}
                  >
                    <span className="text-sm font-extrabold block text-white">{tier.label}</span>
                    <span className="text-[10px] uppercase tracking-wider text-slate-400">{tier.desc}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* AI Interactive Weather Simulator */}
            <div className="p-4 rounded-2xl bg-[#141d33] border border-sky-500/20 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-sky-400" />
                  <span>AI Weather &amp; Delay Simulator</span>
                </span>
                <span className="text-[11px] font-mono text-sky-400">
                  {weatherDelayOffset > 0 ? `+${weatherDelayOffset}m buffer added` : "Normal conditions"}
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Simulate airport weather to see how your connection safety cushion adjusts in real time:
              </p>
              <div className="grid grid-cols-3 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleWeatherChange("clear")}
                  className={`py-2 px-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    weatherCondition === "clear"
                      ? "bg-amber-500/20 border border-amber-400 text-amber-300"
                      : "bg-[#1b2640] text-slate-400 hover:text-white"
                  }`}
                >
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                  <span>Clear (0m)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleWeatherChange("rain")}
                  className={`py-2 px-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    weatherCondition === "rain"
                      ? "bg-sky-500/20 border border-sky-400 text-sky-300"
                      : "bg-[#1b2640] text-slate-400 hover:text-white"
                  }`}
                >
                  <CloudRain className="w-3.5 h-3.5 text-sky-400" />
                  <span>Rain (+15m)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleWeatherChange("storm")}
                  className={`py-2 px-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    weatherCondition === "storm"
                      ? "bg-purple-500/20 border border-purple-400 text-purple-300"
                      : "bg-[#1b2640] text-slate-400 hover:text-white"
                  }`}
                >
                  <Snowflake className="w-3.5 h-3.5 text-purple-400" />
                  <span>Storm (+30m)</span>
                </button>
              </div>
            </div>

            {/* Big Primary Action Button */}
            <button
              type="button"
              disabled={loading}
              onClick={() => runCalculation()}
              className="w-full h-14 rounded-2xl bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white font-bold text-sm tracking-wide shadow-xl shadow-sky-500/25 flex items-center justify-center gap-3 transition-all cursor-pointer disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Clock className="w-5 h-5 animate-spin" />
                  <span>Calculating Connection Buffer...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-5 h-5" />
                  <span>CALCULATE SAFE LAYOVER &amp; FIND FLIGHTS</span>
                </>
              )}
            </button>

            {error && (
              <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Layover Hero Clock + Flight Options (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          {/* Layover Recommendation Hero Card */}
          <div className="rounded-3xl border border-white/10 bg-[#0d1424]/90 backdrop-blur-xl p-6 sm:p-8 space-y-6 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/[0.08]">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400 block">
                  Step 2: Recommended Safe Layover
                </span>
                <h2 className="text-xl font-bold text-white tracking-tight">
                  Transfer Window for {selectedAirportObj.name}
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-3 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 font-bold text-xs flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{(targetReliability * 100).toFixed(0)}% On-Time Guarantee</span>
                </span>
              </div>
            </div>

            {/* Giant Clock Display */}
            <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-4 py-2">
              <div className="space-y-1">
                <span className="text-5xl sm:text-6xl font-black text-white tracking-tight tabular-nums">
                  {Math.floor(totalBuffer / 60)}h {totalBuffer % 60}m
                </span>
                <p className="text-xs text-slate-400 font-medium">
                  Minimum recommended time between landing and next departure
                </p>
              </div>

              <div className="text-right">
                <span className="text-2xl font-bold text-sky-400 font-mono">
                  {totalBuffer} Mins
                </span>
                <span className="block text-[11px] text-slate-400">Total buffer</span>
              </div>
            </div>

            {/* Vibrant 3-Part Progress Meter */}
            <div className="space-y-3">
              <div className="h-4 w-full bg-slate-800 rounded-full overflow-hidden flex shadow-inner">
                <div
                  style={{ width: `${(transitTime / totalBuffer) * 100}%` }}
                  className="bg-sky-500 h-full transition-all duration-300"
                  title={`Taxi & Bags: ${transitTime}m`}
                />
                <div
                  style={{ width: `${(terminalTime / totalBuffer) * 100}%` }}
                  className="bg-indigo-500 h-full transition-all duration-300"
                  title={`Terminal Transfer: ${terminalTime}m`}
                />
                <div
                  style={{ width: `${(cushionTime / totalBuffer) * 100}%` }}
                  className="bg-emerald-500 h-full transition-all duration-300"
                  title={`Safety Cushion: ${cushionTime}m`}
                />
              </div>

              {/* Legend with distinct colors */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs text-slate-300 pt-1">
                <div className="p-2.5 rounded-xl bg-[#141e33] border border-sky-500/20 flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-sky-500 shrink-0" />
                  <div>
                    <span className="font-bold text-white block">{transitTime} Mins</span>
                    <span className="text-[10px] text-slate-400">Taxi &amp; Bags</span>
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-[#141e33] border border-indigo-500/20 flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-indigo-500 shrink-0" />
                  <div>
                    <span className="font-bold text-white block">{terminalTime} Mins</span>
                    <span className="text-[10px] text-slate-400">Terminal Transit</span>
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-[#141e33] border border-emerald-500/20 flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-emerald-500 shrink-0" />
                  <div>
                    <span className="font-bold text-emerald-400 block">+{cushionTime} Mins</span>
                    <span className="text-[10px] text-slate-400">Delay Cushion</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Plain Language Match Rationale Card */}
            <div className="p-4 rounded-2xl bg-sky-500/10 border border-sky-500/20 text-xs text-sky-200 flex items-start gap-3">
              <Sparkles className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold block text-white">Why this layover is recommended:</span>
                <p className="mt-1 leading-relaxed text-slate-300">
                  Landing at {airport} at {arrTime} typically incurs a 15–25 minute taxi-in delay during afternoon congestion. Adding a +{cushionTime}m safety cushion guarantees you will not miss your separate onward flight even if your first leg is delayed.
                </p>
              </div>
            </div>
          </div>

          {/* Onward Flight Options Board */}
          <div className="rounded-3xl border border-white/10 bg-[#0d1424]/90 backdrop-blur-xl p-6 sm:p-8 space-y-6 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/[0.08]">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-sky-400 block">
                  Step 3: Recommended Flights
                </span>
                <h2 className="text-xl font-bold text-white tracking-tight">
                  Available Connecting Flights
                </h2>
              </div>

              {/* Search Destination */}
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  value={searchDest}
                  onChange={(e) => setSearchDest(e.target.value)}
                  placeholder="Filter city (e.g. SFO, LAX)..."
                  className="w-full bg-[#162035] border border-white/15 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-sky-400"
                />
              </div>
            </div>

            {/* Flight Cards List */}
            <div className="space-y-3.5">
              {filteredFlights.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-sm">
                  No connecting flights match this departure window. Adjust landing time or try another airport.
                </div>
              ) : (
                filteredFlights.map((flight, idx) => {
                  const flightKey = `${flight.carrier}-${flight.flight_number}-${idx}`;
                  const isExpanded = expandedFlight === flightKey;
                  const prob = flight.success_probability;
                  const isSafe = prob >= targetReliability;
                  const isBorderline = prob >= 0.85 && prob < targetReliability;
                  const margin = flight.wait_minutes - totalBuffer;

                  return (
                    <div
                      key={flightKey}
                      className="rounded-2xl border border-white/10 bg-[#141d33] hover:border-sky-500/40 transition-all overflow-hidden"
                    >
                      {/* Main Flight Bar */}
                      <div
                        onClick={() => setExpandedFlight(isExpanded ? null : flightKey)}
                        className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 cursor-pointer"
                      >
                        {/* Carrier & Flight # */}
                        <div className="flex items-center gap-3.5">
                          <div className="w-11 h-11 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400 font-mono font-bold text-sm">
                            {flight.carrier}
                          </div>
                          <div>
                            <span className="font-mono text-base font-bold text-white block">
                              {flight.carrier} {flight.flight_number}
                            </span>
                            <span className="text-xs text-slate-400">
                              {airport} → {flight.dest}
                            </span>
                          </div>
                        </div>

                        {/* Times */}
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-left sm:text-center text-xs">
                          <div>
                            <span className="text-[10px] uppercase tracking-wider text-slate-400 block">
                              Departure
                            </span>
                            <span className="font-mono text-sm font-bold text-white">
                              {formatMinutesToTime(flight.sched_dep_min)}
                            </span>
                          </div>

                          <div>
                            <span className="text-[10px] uppercase tracking-wider text-slate-400 block">
                              Layover Window
                            </span>
                            <span className="font-mono text-sm font-bold text-white">
                              {Math.floor(flight.wait_minutes / 60)}h {flight.wait_minutes % 60}m
                            </span>
                          </div>

                          <div className="col-span-2 sm:col-span-1">
                            <span className="text-[10px] uppercase tracking-wider text-slate-400 block">
                              Buffer Margin
                            </span>
                            <span className={`font-mono text-xs font-bold ${margin >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                              {margin >= 0 ? `+${margin}m extra` : `${margin}m tight`}
                            </span>
                          </div>
                        </div>

                        {/* Status Badge & Accordion Toggle */}
                        <div className="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-white/5">
                          <span
                            className={`px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 ${
                              isSafe
                                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                                : isBorderline
                                ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                                : "bg-red-500/20 text-red-300 border border-red-500/30"
                            }`}
                          >
                            {isSafe ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
                            <span>{isSafe ? "Safe Connection" : isBorderline ? "Borderline" : "Tight"} ({(prob * 100).toFixed(0)}%)</span>
                          </span>

                          {isExpanded ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                        </div>
                      </div>

                      {/* Expandable Reasons Detail */}
                      {isExpanded && (
                        <div className="px-5 pb-5 pt-3 border-t border-white/10 bg-[#11182c] space-y-3">
                          <span className="text-xs font-bold uppercase tracking-wider text-sky-400 block">
                            Plain-Language Reasons for this Recommendation:
                          </span>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-slate-300">
                            {flight.reasons && flight.reasons.length > 0 ? (
                              flight.reasons.map((r, i) => (
                                <div key={i} className="flex items-start gap-2.5 p-2 rounded-xl bg-white/[0.03]">
                                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                                  <span>{r}</span>
                                </div>
                              ))
                            ) : (
                              <div className="flex items-center gap-2 text-slate-400">
                                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                                <span>Meets required layover buffer with safety cushion against delays.</span>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
