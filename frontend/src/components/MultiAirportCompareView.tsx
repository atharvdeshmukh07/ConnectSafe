"use client";

import React, { useEffect, useState, useCallback } from "react";
import { fetchBuffer } from "@/lib/api";
import { BufferResponse } from "@/types";
import {
  Button,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Badge,
  Select,
  Skeleton,
} from "@/components/ui";
import { Plane, Clock, ChevronUp, ChevronDown, Zap } from "lucide-react";

const COMPARE_HUBS = [
  { code: "ORD", name: "Chicago O'Hare (ORD)" },
  { code: "ATL", name: "Atlanta Hartsfield (ATL)" },
  { code: "DFW", name: "Dallas/Fort Worth (DFW)" },
  { code: "DEN", name: "Denver International (DEN)" },
  { code: "LAX", name: "Los Angeles (LAX)" },
  { code: "JFK", name: "New York JFK (JFK)" },
  { code: "MIA", name: "Miami International (MIA)" },
  { code: "SEA", name: "Seattle-Tacoma (SEA)" },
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

const RELIABILITY_TIERS = [
  { val: 0.90, label: "90%" },
  { val: 0.95, label: "95%" },
  { val: 0.98, label: "98%" },
];

export function MultiAirportCompareView() {
  const [airports, setAirports] = useState<string[]>(["ORD", "ATL", "DFW"]);
  const [arrTime, setArrTime] = useState("14:00");
  const [weekday, setWeekday] = useState(2);
  const [targetReliability, setTargetReliability] = useState(0.95);
  const [hasBag, setHasBag] = useState(true);
  const [results, setResults] = useState<Record<string, BufferResponse | null>>({});
  const [loading, setLoading] = useState<Record<string, boolean>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const runComparison = useCallback(async () => {
    const [hours, mins] = arrTime.split(":").map(Number);
    const arrivalMinutes = (hours || 0) * 60 + (mins || 0);
    const transferMinutes = (hasBag ? 50 : 25) + 20 + 20;

    const newResults: Record<string, BufferResponse | null> = {};
    const newLoading: Record<string, boolean> = {};
    const newErrors: Record<string, string> = {};

    for (const airport of airports) {
      newLoading[airport] = true;
      newResults[airport] = null;
      newErrors[airport] = "";
    }
    setLoading(newLoading);
    setResults(newResults);
    setErrors(newErrors);

    await Promise.all(
      airports.map(async (airport) => {
        try {
          const res = await fetchBuffer({
            airport,
            arrival_hour: hours || 0,
            weekday,
            target: targetReliability,
            transfer_minutes: transferMinutes,
          });
          setResults((prev) => ({ ...prev, [airport]: res }));
          setLoading((prev) => ({ ...prev, [airport]: false }));
        } catch (err: unknown) {
          setErrors((prev) => ({
            ...prev,
            [airport]: err instanceof Error ? err.message : "Unknown error",
          }));
          setLoading((prev) => ({ ...prev, [airport]: false }));
          setResults((prev) => ({ ...prev, [airport]: null }));
        }
      })
    );
  }, [airports, arrTime, weekday, targetReliability, hasBag]);

  useEffect(() => {
    runComparison();
  }, [runComparison]);

  const addAirport = () => {
    const available = COMPARE_HUBS.filter((h) => !airports.includes(h.code));
    if (available.length === 0) return;
    setAirports((prev) => [...prev, available[0].code]);
  };

  const removeAirport = (code: string) => {
    setAirports((prev) => prev.filter((c) => c !== code));
  };

  const formatMinutesToTime = (minOfDay: number) => {
    const h = Math.floor(minOfDay / 60) % 24;
    const m = minOfDay % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  };

  const [arrHours, arrMins] = arrTime.split(":").map(Number);

  return (
    <div className="space-y-6">
      <Card variant="compact" className="border-white/[0.12] animate-fade-in">
        <CardHeader>
          <CardTitle className="text-xl">Multi-Airport Comparison</CardTitle>
          <CardDescription>
            Compare recommended layover buffers across multiple hubs side by side
            to choose the best connection airport for your trip.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="space-y-2">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Arrival Time
              </label>
              <input
                type="time"
                value={arrTime}
                onChange={(e) => setArrTime(e.target.value)}
                className="w-full bg-[#162035] border border-white/[0.12] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-sky-500"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Day of Travel
              </label>
              <Select
                value={weekday}
                onChange={(e) => setWeekday(parseInt(e.target.value, 10))}
                className="w-full text-xs"
              >
                {WEEKDAYS.map((d) => (
                  <option key={d.val} value={d.val}>
                    {d.label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Reliability Target
              </label>
              <Select
                value={targetReliability}
                onChange={(e) => setTargetReliability(parseFloat(e.target.value))}
                className="w-full text-xs"
              >
                {RELIABILITY_TIERS.map((t) => (
                  <option key={t.val} value={t.val}>
                    {t.label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Luggage Mode
              </label>
              <div className="flex items-center gap-2 p-2 rounded-xl bg-white/[0.02] border border-white/[0.08]">
                <input
                  type="checkbox"
                  checked={hasBag}
                  onChange={(e) => setHasBag(e.target.checked)}
                  className="rounded bg-slate-900 border-slate-700 text-sky-500 focus:ring-sky-500"
                />
                <span className="text-xs text-slate-300">
                  {hasBag ? "Checked Bags" : "Carry-On Only"}
                </span>
              </div>
            </div>
          </div>

          <div className="flex gap-2">
            <Button
              type="button"
              onClick={addAirport}
              disabled={airports.length >= COMPARE_HUBS.length}
              variant="outline"
              size="sm"
            >
              <Zap className="w-3 h-3 mr-1.5" /> Add Airport
            </Button>
            <Button
              type="button"
              onClick={runComparison}
              disabled={loading[Object.keys(loading)[0]] || false}
              size="sm"
            >
              <Clock className="w-3 h-3 mr-1.5" /> Refresh Comparison
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Comparison Results Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {airports.map((code) => {
          const result = results[code];
          const isLoading = loading[code];
          const error = errors[code];
          const hub = COMPARE_HUBS.find((h) => h.code === code);
          const isExpanded = expanded[code];

          if (isLoading) {
            return (
              <Card key={code} variant="compact" className="border-white/[0.08]">
                <CardContent className="p-4 space-y-4">
                  <Skeleton variant="button" />
                  <Skeleton variant="card" className="h-24" />
                  <Skeleton variant="card" className="h-16" />
                </CardContent>
              </Card>
            );
          }

          if (error || !result) {
            return (
              <Card key={code} variant="compact" className="border-white/[0.08]">
                <CardContent className="p-4 text-center">
                  <span className="text-[10px] text-red-400 block mb-2">⚠</span>
                  <p className="text-xs text-slate-400">{error || "No data"}</p>
                </CardContent>
              </Card>
            );
          }

          const transitTime = hasBag ? 50 : 25;
          const terminalTime = 20;
          const cushionTime = Math.max(20, result.required_layover_min - transitTime - terminalTime);

          return (
            <Card
              key={code}
              variant="compact"
              className="border-white/[0.08] hover:border-white/20 transition-all group"
            >
              <CardHeader aligned="between" className="pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Plane className="w-4 h-4 text-sky-400" />
                    <span className="font-semibold text-white">{hub?.name}</span>
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    {formatMinutesToTime(arrHours * 60 + arrMins)} arrival • {(targetReliability * 100).toFixed(0)}% target
                  </div>
                </div>
                <button
                  onClick={() => setExpanded((prev) => ({ ...prev, [code]: !isExpanded }))}
                  className="p-1 hover:bg-white/[0.05] rounded-lg transition-colors"
                >
                  {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
                <button
                  onClick={() => removeAirport(code)}
                  className="p-1 text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                  title="Remove airport"
                >
                  <span className="text-[10px]">×</span>
                </button>
              </CardHeader>

              <CardContent className="pt-2">
                <div className="text-3xl font-black text-white tabular-nums mb-1">
                  {Math.floor(result.required_layover_min / 60)}h{" "}
                  {result.required_layover_min % 60}m
                </div>
                <div className="text-xs text-slate-400 mb-3">
                  Recommended buffer
                </div>

                <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden mb-3">
                  <div
                    style={{ width: `${(transitTime / result.required_layover_min) * 100}%` }}
                    className="bg-sky-500 h-full"
                  />
                  <div
                    style={{ width: `${(terminalTime / result.required_layover_min) * 100}%` }}
                    className="bg-indigo-500 h-full"
                  />
                  <div
                    style={{ width: `${(cushionTime / result.required_layover_min) * 100}%` }}
                    className="bg-emerald-500 h-full"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2 mb-3 text-xs">
                  <div className="p-2 rounded-xl bg-white/[0.02] text-center">
                    <div className="text-[10px] text-slate-400 block">Taxi &amp; Bags</div>
                    <div className="font-mono text-slate-200">{transitTime}m</div>
                  </div>
                  <div className="p-2 rounded-xl bg-white/[0.02] text-center">
                    <div className="text-[10px] text-slate-400 block">Terminal</div>
                    <div className="font-mono text-slate-200">{terminalTime}m</div>
                  </div>
                  <div className="p-2 rounded-xl bg-white/[0.02] text-center">
                    <div className="text-[10px] text-slate-400 block">Cushion</div>
                    <div className="font-mono text-emerald-400">+{cushionTime}m</div>
                  </div>
                </div>

                <Badge variant="emerald">
                  {result.achieved_probability_at_required
                    ? (result.achieved_probability_at_required * 100).toFixed(0) + "%"
                    : "—"}
                  coverage
                </Badge>
              </CardContent>

              {isExpanded && (
                <div className="border-t border-white/[0.04] bg-white/[0.02]">
                  <CardContent className="p-3 space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Method:</span>
                      <span className="font-mono text-slate-200">{result.method}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Extrapolated:</span>
                      <span className="font-mono text-slate-200">
                        {result.extrapolated ? "Yes" : "No"}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Transfer time:</span>
                      <span className="font-mono text-slate-200">
                        {result.transfer_minutes}m
                      </span>
                    </div>
                  </CardContent>
                </div>
              )}
            </Card>
          );
        })}
      </div>

      <div className="mt-4 text-[10px] text-slate-500">
        Buffers computed using conformal-calibrated LightGBM quantile models on
        historical US BTS flight delay data. Lower is better for connection speed;
        higher reliability targets require larger buffers.
      </div>
    </div>
  );
}
