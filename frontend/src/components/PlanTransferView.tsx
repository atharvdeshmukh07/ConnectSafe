"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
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
  Briefcase,
  Zap,
  Plane,
  RefreshCw,
} from "lucide-react";
import {
  Button,
  Input,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Badge,
  Select,
  Skeleton,
} from "@/components/ui";
import { fetchBuffer, fetchRecommendations } from "@/lib/api";
import { saveTrip } from "@/lib/trips";
import { generateICS, downloadICS } from "@/lib/calendar";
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

function formatMinutesToTime(minOfDay: number) {
  const h = Math.floor(minOfDay / 60) % 24;
  const m = minOfDay % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function PlanTransferView() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [airport, setAirport] = useState("ORD");
  const [arrTime, setArrTime] = useState("14:00");
  const [weekday, setWeekday] = useState(2);
  const [hasBag, setHasBag] = useState(true);
  const [targetReliability, setTargetReliability] = useState(0.95);
  const [inboundCarrier, setInboundCarrier] = useState("");
  const [searchDest, setSearchDest] = useState("");

  const [weatherCondition, setWeatherCondition] = useState<"clear" | "rain" | "storm">("clear");
  const [weatherDelayOffset, setWeatherDelayOffset] = useState(0);

  const [bufferData, setBufferData] = useState<BufferResponse | null>(null);
  const [rankData, setRankData] = useState<RankResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedFlight, setExpandedFlight] = useState<string | null>(null);
  const [tripName, setTripName] = useState("");
  const [tripSaved, setTripSaved] = useState<string | null>(null);
  const [exportDate, setExportDate] = useState("");

  const hasInitializedRef = useRef(false);

  const syncToUrl = useCallback(
    (params: Record<string, string>) => {
      const urlParams = new URLSearchParams(searchParams.toString());
      Object.entries(params).forEach(([key, value]) => {
        if (value === undefined || value === "") {
          urlParams.delete(key);
        } else {
          urlParams.set(key, value);
        }
      });
      router.replace(`${pathname}?${urlParams.toString()}`, { scroll: false });
    },
    [router, pathname, searchParams]
  );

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

  // Read initial state from URL on mount
  useEffect(() => {
    if (hasInitializedRef.current) return;
    hasInitializedRef.current = true;

    const urlAirport = searchParams.get("airport") || "ORD";
    const urlTime = searchParams.get("arrTime") || "14:00";
    const urlWeekday = parseInt(searchParams.get("weekday") || "2", 10);
    const urlHasBag = searchParams.get("hasBag") === "true";
    const urlTarget = parseFloat(searchParams.get("targetReliability") || "0.95");
    const urlCarrier = searchParams.get("inboundCarrier") || "";
    const urlWeather = (searchParams.get("weatherCondition") as
      | "clear"
      | "rain"
      | "storm") || "clear";

    setAirport(urlAirport);
    setArrTime(urlTime);
    setWeekday(urlWeekday);
    setHasBag(urlHasBag);
    setTargetReliability(urlTarget);
    setInboundCarrier(urlCarrier);
    setWeatherCondition(urlWeather);
    setWeatherDelayOffset(
      urlWeather === "clear" ? 0 : urlWeather === "rain" ? 15 : 30
    );

    runCalculation();
  }, []);

  // Sync config changes to URL for shareable links (skip initial mount)
  useEffect(() => {
    if (!hasInitializedRef.current) return;
    syncToUrl({
      airport,
      arrTime,
      weekday: String(weekday),
      hasBag: String(hasBag),
      targetReliability: String(targetReliability),
      inboundCarrier,
      weatherCondition,
    });
  }, [
    airport,
    arrTime,
    weekday,
    hasBag,
    targetReliability,
    inboundCarrier,
    weatherCondition,
    syncToUrl,
  ]);

  const handleWeatherChange = (condition: "clear" | "rain" | "storm") => {
    setWeatherCondition(condition);
    const offset = condition === "clear" ? 0 : condition === "rain" ? 15 : 30;
    setWeatherDelayOffset(offset);
    runCalculation(airport, arrTime, hasBag, targetReliability, inboundCarrier, weekday, offset);
  };

  const handleReset = () => {
    setAirport("ORD");
    setArrTime("14:00");
    setWeekday(2);
    setHasBag(true);
    setTargetReliability(0.95);
    setInboundCarrier("");
    setWeatherCondition("clear");
    setWeatherDelayOffset(0);
    setSearchDest("");
    syncToUrl({});
    runCalculation();
  };

  const handleSaveTrip = () => {
    if (!bufferData) return;
    const name = tripName.trim() || `Trip to ${selectedAirportObj.name}`;
    const saved = saveTrip({
      name,
      airport,
      arrTime,
      weekday,
      hasBag,
      targetReliability,
      inboundCarrier,
      weatherCondition,
      totalBuffer,
      transitTime,
      terminalTime,
      cushionTime,
      targetMet: rankData?.recommended?.success_probability
        ? rankData.recommended.success_probability >= targetReliability
        : false,
    });
    setTripSaved(saved.id);
    setTimeout(() => setTripSaved(null), 4000);
  };

  const handleExportCalendar = () => {
    if (!bufferData || !rankData?.recommended) return;
    const today = new Date();
    const dateStr = exportDate || today.toISOString().split("T")[0];

    // Compute departure time from the recommended flight
    const depHour = Math.floor(rankData.recommended.sched_dep_min / 60);
    const depMin = rankData.recommended.sched_dep_min % 60;
    const depTime = `${String(depHour).padStart(2, "0")}:${String(depMin).padStart(2, "0")}`;

    // Arrival = departure + layover window
    const totalMinutes = rankData.recommended.sched_dep_min + rankData.recommended.wait_minutes;
    const arrHour = Math.floor(totalMinutes / 60) % 24;
    const arrMin = totalMinutes % 60;
    const arrTime = `${String(arrHour).padStart(2, "0")}:${String(arrMin).padStart(2, "0")}`;

    const icsContent = generateICS({
      title: `ConnectSafe: ${rankData.recommended.carrier} ${rankData.recommended.flight_number}`,
      description: `Self-transfer connection at ${airport}\n\nRecommended layover: ${totalBuffer} minutes\nConnection safety: ${(targetReliability * 100).toFixed(0)}%\nBuffer margin: ${rankData.recommended.wait_minutes - totalBuffer} minutes\n\nReasons:\n${rankData.recommended.reasons?.join("\n") || ""}`,
      startDate: dateStr,
      startTime: depTime,
      endTime: dateStr === today.toISOString().split("T")[0] ? arrTime : depTime, // same-day assumption
      location: `${airport} Airport`,
    });

    const flight = rankData.recommended;
    const filename = `connectsafe-${flight.carrier}${flight.flight_number}-${dateStr}.ics`;
    downloadICS(icsContent, filename);
  };

  const totalBuffer = (bufferData ? bufferData.required_layover_min : 95) + weatherDelayOffset;
  const transitTime = hasBag ? 50 : 25;
  const terminalTime = 20;
  const cushionTime = Math.max(20, totalBuffer - (transitTime + terminalTime));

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

  const selectedAirportObj = POPULAR_HUBS.find((h) => h.code === airport) || POPULAR_HUBS[0];

  return (
    <div className="space-y-8 w-full">
      {/* Hero */}
      <Card variant="elevated" className="animate-fade-in border-white/[0.12]">
        <CardHeader aligned="between">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-500/10 border border-sky-500/20 text-sky-400 text-xs font-semibold uppercase tracking-wider">
              <Zap className="w-3.5 h-3.5 text-sky-400" />
              <span>Virtual Interline Protection</span>
            </div>
            <CardTitle className="text-3xl sm:text-4xl lg:text-5xl">
              Smart Flight Layover Planner
            </CardTitle>
            <CardDescription className="text-sm sm:text-base max-w-2xl">
              Protect your self-transfer connections with calibrated layover buffers and plain-language match reasons.
            </CardDescription>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto sm:items-end sm:justify-end">
            <div className="flex gap-2">
              <Badge variant="sky">Live Network</Badge>
              <Badge variant="emerald">Conformal Calibration</Badge>
            </div>
            {bufferData && (
              <div className="flex items-end gap-2 w-full sm:w-auto">
                <Input
                  value={tripName}
                  onChange={(e) => setTripName(e.target.value)}
                  placeholder="Save trip as..."
                  className="w-full sm:w-48 text-xs"
                  aria-label="Trip name"
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleSaveTrip}
                  disabled={tripSaved !== null}
                  aria-label="Save connection plan"
                >
                  {tripSaved ? (
                    <>
                      <CheckCircle2 className="w-3 h-3 mr-1.5" /> Saved
                    </>
                  ) : (
                    <>
                      <span className="text-[10px]">Save Trip</span>
                    </>
                  )}
                </Button>
              </div>
            )}
            {bufferData && rankData?.recommended && (
              <div className="flex items-end gap-2 w-full sm:w-auto">
                <Input
                  type="date"
                  value={exportDate}
                  onChange={(e) => setExportDate(e.target.value)}
                  className="w-full sm:w-40 text-xs"
                  aria-label="Export date"
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleExportCalendar}
                  aria-label="Export connection to calendar"
                >
                  <span className="text-[10px]">Export to Calendar</span>
                </Button>
              </div>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={handleReset}
              aria-label="Reset all connection plan settings"
            >
              <RefreshCw className="w-4 h-4 mr-2" /> Reset
            </Button>
          </div>
        </CardHeader>

        <CardContent className="pt-6">
          {/* Quick Scenario Pills */}
          <div className="space-y-4">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
              <Sparkles className="w-3.5 h-3.5 text-sky-400" /> Quick Test Scenarios
            </span>
            <div className="flex flex-wrap gap-2.5">
              {PRESETS.map((p) => {
                const active =
                  airport === p.airport && arrTime === p.time && hasBag === p.hasBag;
                return (
                  <Button
                    key={p.title}
                    variant={active ? "primary" : "secondary"}
                    size="sm"
                    onClick={() => {
                      setAirport(p.airport);
                      setArrTime(p.time);
                      setWeekday(p.weekday);
                      setHasBag(p.hasBag);
                      setTargetReliability(p.target);
                      runCalculation(
                        p.airport,
                        p.time,
                        p.hasBag,
                        p.target,
                        inboundCarrier,
                        p.weekday,
                        weatherDelayOffset
                      );
                    }}
                    aria-label={`Load preset: ${p.title}`}
                  >
                    {p.title}
                  </Button>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 w-full items-start">
        {/* LEFT COLUMN: Configurator */}
        <div className="lg:col-span-5 space-y-6">
          <Card variant="elevated" className="animate-slide-up border-white/[0.12]">
            <CardHeader aligned="between">
              <div className="flex items-center gap-3">
                <Plane className="w-5 h-5 text-sky-400" />
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-sky-400 block">
                    Configuration
                  </span>
                  <CardTitle className="text-xl">Step 1: Your Flight Itinerary</CardTitle>
                </div>
              </div>
              <span className="w-8 h-8 rounded-full bg-sky-500/10 text-sky-400 border border-sky-500/20 flex items-center justify-center font-mono font-bold text-sm">
                1
              </span>
            </CardHeader>

            <CardContent className="space-y-6 pt-2">
              {/* Airport */}
              <div className="space-y-2.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
                  Connection Transit Airport
                </label>
                <Select
                  value={airport}
                  onChange={(e) => setAirport(e.target.value)}
                  className="w-full"
                  aria-label="Connection transit airport"
                >
                  {POPULAR_HUBS.map((h) => (
                    <option key={h.code} value={h.code}>
                      {h.name} ({h.city})
                    </option>
                  ))}
                </Select>
              </div>

              {/* Landing Time & Airline */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
                    Landing Time
                  </label>
                  <Input
                    type="time"
                    value={arrTime}
                    onChange={(e) => setArrTime(e.target.value)}
                    className="w-full"
                    aria-label="Inbound landing time"
                  />
                </div>
                <div className="space-y-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
                    Inbound Airline
                  </label>
                  <Select value={inboundCarrier} onChange={(e) => setInboundCarrier(e.target.value)} className="w-full" aria-label="Inbound airline">
                    <option value="">Any Carrier</option>
                    <option value="UA">United Airlines (UA)</option>
                    <option value="AA">American Airlines (AA)</option>
                    <option value="DL">Delta Air Lines (DL)</option>
                    <option value="WN">Southwest Airlines (WN)</option>
                    <option value="OO">SkyWest Airlines (OO)</option>
                    <option value="NK">Spirit Airlines (NK)</option>
                  </Select>
                </div>
              </div>

              {/* Day of Week */}
              <div className="space-y-2.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
                  Day of Travel
                </label>
                <div className="grid grid-cols-7 gap-1.5" role="radiogroup" aria-label="Day of travel">
                  {WEEKDAYS.map((d) => (
                    <button
                      key={d.val}
                      type="button"
                      role="radio"
                      aria-checked={weekday === d.val}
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

              {/* Luggage Mode */}
              <div className="space-y-2.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
                  Luggage Transfer Mode
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={!hasBag}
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
                  <button
                    type="button"
                    role="radio"
                    aria-checked={hasBag}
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

              {/* Protection Level */}
              <div className="space-y-2.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
                  Connection Safety Assurance
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" role="radiogroup" aria-label="Connection safety assurance">
                  {[
                    { val: 0.90, label: "90%", desc: "Fast" },
                    { val: 0.95, label: "95%", desc: "Safe (Rec)" },
                    { val: 0.98, label: "98%", desc: "High" },
                    { val: 0.99, label: "99%", desc: "Max" },
                  ].map((tier) => (
                    <button
                      key={tier.val}
                      type="button"
                      role="radio"
                      aria-checked={targetReliability === tier.val}
                      onClick={() => setTargetReliability(tier.val)}
                      className={`py-3 px-2 rounded-2xl border text-center transition-all cursor-pointer ${
                        targetReliability === tier.val
                          ? "bg-emerald-500/15 border-emerald-400 text-emerald-300 ring-2 ring-emerald-400/30"
                          : "bg-[#162035] border-white/10 text-slate-400 hover:text-white"
                      }`}
                    >
                      <span className="text-sm font-extrabold block text-white">{tier.label}</span>
                      <span className="text-[10px] uppercase tracking-wider text-slate-400">
                        {tier.desc}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Weather Simulator */}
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
                  Simulate airport weather to see how your connection safety cushion adjusts in real time.
                </p>
                <div className="grid grid-cols-3 gap-2 pt-1" role="radiogroup" aria-label="Weather condition">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={weatherCondition === "clear"}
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
                    role="radio"
                    aria-checked={weatherCondition === "rain"}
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
                    role="radio"
                    aria-checked={weatherCondition === "storm"}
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

              {/* Primary Action */}
              <Button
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
              </Button>

              {error && (
                <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* RIGHT COLUMN: Results */}
        <div className="lg:col-span-7 space-y-6">
          {/* Layover Hero */}
          <Card variant="elevated" className="animate-slide-up border-white/[0.12]">
            <CardHeader aligned="between">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400 block">
                  Step 2: Recommended Safe Layover
                </span>
                <CardTitle className="text-xl">Transfer Window for {selectedAirportObj.name}</CardTitle>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-3 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 font-bold text-xs flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{(targetReliability * 100).toFixed(0)}% On-Time Guarantee</span>
                </span>
              </div>
            </CardHeader>

            <CardContent className="space-y-5 pt-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-2">
                <div className="space-y-1">
                  <span className="text-5xl sm:text-6xl font-black text-white tracking-tight tabular-nums">
                    {Math.floor(totalBuffer / 60)}h {totalBuffer % 60}m
                  </span>
                  <p className="text-xs text-slate-400 font-medium">
                    Minimum recommended time between landing and next departure
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-2xl font-bold text-sky-400 font-mono">{totalBuffer} Mins</span>
                  <span className="block text-[11px] text-slate-400">Total buffer</span>
                </div>
              </div>

              <div className="space-y-3">
                <div className="h-4 w-full bg-slate-800 rounded-full overflow-hidden flex shadow-inner">
                  <div
                    style={{ width: `${(transitTime / totalBuffer) * 100}%` }}
                    className="bg-sky-500 h-full transition-all duration-300"
                    title={`Taxi &amp; Bags: ${transitTime}m`}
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

              <div className="p-4 rounded-2xl bg-sky-500/10 border border-sky-500/20 text-xs text-sky-200 flex items-start gap-3">
                <Sparkles className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold block text-white">Why this layover is recommended:</span>
                  <p className="mt-1 leading-relaxed text-slate-300">
                    Landing at {airport} at {arrTime} typically incurs a 15–25 minute taxi-in delay during afternoon congestion. Adding a +{cushionTime}m safety cushion guarantees you will not miss your separate onward flight even if your first leg is delayed.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Flight Board */}
          <Card variant="elevated" className="animate-slide-up border-white/[0.12]">
            <CardHeader aligned="between">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-sky-400 block">
                  Step 3: Recommended Flights
                </span>
                <CardTitle className="text-xl">Available Connecting Flights</CardTitle>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <Input
                  type="text"
                  value={searchDest}
                  onChange={(e) => setSearchDest(e.target.value)}
                  placeholder="Filter city (e.g. SFO, LAX)..."
                  className="w-full bg-[#162035] border border-white/15 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-sky-400"
                  aria-label="Filter connecting flights by city or carrier"
                />
              </div>
            </CardHeader>

            <CardContent className="space-y-3 pt-2">
              {loading && (
                <div className="space-y-3">
                  <Skeleton variant="button" />
                  <Skeleton variant="card" className="h-24" />
                  <Skeleton variant="card" className="h-24" />
                </div>
              )}
              {!loading && filteredFlights.length === 0 && (
                <div className="py-16 text-center text-slate-400 text-sm">
                  <AlertTriangle className="w-8 h-8 mx-auto mb-3 text-slate-500" />
                  <p>No connecting flights match this departure window.</p>
                  <p className="text-[11px] text-slate-500 mt-1">Adjust landing time or try another airport.</p>
                </div>
              )}
              {!loading &&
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
                      className="rounded-2xl border border-white/10 bg-[#141d33] hover:border-sky-500/40 transition-all overflow-hidden animate-fade-in"
                    >
                      <div
                        onClick={() => setExpandedFlight(isExpanded ? null : flightKey)}
                        className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 cursor-pointer"
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setExpandedFlight(isExpanded ? null : flightKey);
                          }
                        }}
                        aria-expanded={isExpanded}
                        aria-label={`Flight ${flight.carrier} ${flight.flight_number} to ${flight.dest}, ${isSafe ? "safe" : "tight"} connection`}
                      >
                        <div className="flex items-center gap-3.5">
                          <div className="w-11 h-11 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400 font-mono font-bold text-sm">
                            {flight.carrier}
                          </div>
                          <div>
                            <span className="font-mono text-base font-bold text-white block">
                              {flight.carrier} {flight.flight_number}
                            </span>
                            <span className="text-xs text-slate-400">{airport} → {flight.dest}</span>
                          </div>
                        </div>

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
                })}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
