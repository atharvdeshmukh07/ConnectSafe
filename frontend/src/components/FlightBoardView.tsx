"use client";

import React, { useEffect, useState } from "react";
import { Search, Calendar, ChevronLeft, ChevronRight, RefreshCw } from "lucide-react";
import { fetchFlightList } from "@/lib/api";
import { FlightRecord } from "@/types";

const PAGE_SIZE = 15;

const MAJOR_CARRIERS = [
  { code: "", name: "All Airlines" },
  { code: "DL", name: "Delta Air Lines (DL)" },
  { code: "UA", name: "United Airlines (UA)" },
  { code: "AA", name: "American Airlines (AA)" },
  { code: "WN", name: "Southwest Airlines (WN)" },
  { code: "OO", name: "SkyWest Airlines (OO)" },
  { code: "NK", name: "Spirit Airlines (NK)" },
  { code: "B6", name: "JetBlue Airways (B6)" },
  { code: "AS", name: "Alaska Airlines (AS)" },
];

const MAJOR_HUBS = [
  { code: "", name: "All Departure Airports" },
  { code: "ORD", name: "Chicago O'Hare (ORD)" },
  { code: "ATL", name: "Atlanta Hartsfield (ATL)" },
  { code: "DFW", name: "Dallas/Fort Worth (DFW)" },
  { code: "DEN", name: "Denver International (DEN)" },
  { code: "LAX", name: "Los Angeles (LAX)" },
  { code: "LGA", name: "New York LaGuardia (LGA)" },
  { code: "JFK", name: "New York JFK (JFK)" },
  { code: "MIA", name: "Miami (MIA)" },
  { code: "BOS", name: "Boston Logan (BOS)" },
  { code: "SEA", name: "Seattle-Tacoma (SEA)" },
];

export function FlightBoardView() {
  const [flights, setFlights] = useState<FlightRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [carrier, setCarrier] = useState("");
  const [origin, setOrigin] = useState("");
  const [delayFilter, setDelayFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      setError(null);

      const minDelayVal = delayFilter ? parseFloat(delayFilter) : undefined;

      fetchFlightList({
        q: searchQuery || undefined,
        carrier: carrier || undefined,
        origin: origin || undefined,
        min_delay: minDelayVal,
        limit: PAGE_SIZE,
        offset,
      })
        .then((res) => {
          if (active) {
            setFlights(res.items);
            setTotal(res.total);
            setLoading(false);
          }
        })
        .catch((err: unknown) => {
          if (active) {
            setError(err instanceof Error ? err.message : String(err));
            setLoading(false);
          }
        });
    }, 150);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [searchQuery, carrier, origin, delayFilter, offset]);

  const formatMin = (m: number) => {
    const hours = Math.floor(m / 60) % 24;
    const mins = m % 60;
    return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
  };

  const firstOnPage = total === 0 ? 0 : offset + 1;
  const lastOnPage = Math.min(offset + PAGE_SIZE, total);

  return (
    <div className="space-y-6">
      {/* View Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-white/[0.08]">
        <div>
          <h1 className="text-2xl font-semibold text-white tracking-tight flex items-center gap-2.5">
            <Calendar className="w-6 h-6 text-sky-400" />
            <span>Flight Schedules & Delay Status</span>
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Browse authentic commercial flight schedules and track historical on-time performance.
          </p>
        </div>

        <div className="text-xs text-slate-400">
          <span className="px-3 py-1.5 rounded-lg bg-white/[0.04] border border-white/[0.08] text-slate-300">
            Official US BTS Flight Records
          </span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Search Input */}
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setOffset(0);
            }}
            placeholder="Search flight #, origin, destination..."
            className="w-full bg-[#141b2c] border border-white/10 rounded-xl pl-10 pr-3 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
          />
        </div>

        {/* Carrier Filter */}
        <select
          value={carrier}
          onChange={(e) => {
            setCarrier(e.target.value);
            setOffset(0);
          }}
          className="bg-[#141b2c] border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-sky-500 cursor-pointer"
        >
          {MAJOR_CARRIERS.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name}
            </option>
          ))}
        </select>

        {/* Origin Hub Filter */}
        <select
          value={origin}
          onChange={(e) => {
            setOrigin(e.target.value);
            setOffset(0);
          }}
          className="bg-[#141b2c] border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-sky-500 cursor-pointer"
        >
          {MAJOR_HUBS.map((h) => (
            <option key={h.code} value={h.code}>
              {h.name}
            </option>
          ))}
        </select>

        {/* Delay Filter */}
        <select
          value={delayFilter}
          onChange={(e) => {
            setDelayFilter(e.target.value);
            setOffset(0);
          }}
          className="bg-[#141b2c] border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-sky-500 cursor-pointer"
        >
          <option value="">All Flight Records</option>
          <option value="15">Delayed 15+ Mins</option>
          <option value="30">Delayed 30+ Mins</option>
          <option value="60">Severe Delay (60+ Mins)</option>
        </select>
      </div>

      {/* Table Status Bar */}
      <div className="flex items-center justify-between text-xs text-slate-400 px-1">
        <span>
          {total === 0
            ? "No matching flights found"
            : `Showing ${firstOnPage}–${lastOnPage} of ${total.toLocaleString()} flights`}
        </span>
        {loading && (
          <span className="flex items-center gap-1.5 text-sky-400">
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            Loading schedules...
          </span>
        )}
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs">
          {error}
        </div>
      )}

      {/* Flight Board Table */}
      <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111726]/80 shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/[0.08] bg-[#141d33] text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <tr>
                <th className="py-3.5 pl-5 pr-3">Flight</th>
                <th className="px-3 py-3.5">Route</th>
                <th className="px-3 py-3.5">Scheduled Dep</th>
                <th className="px-3 py-3.5">Scheduled Arr</th>
                <th className="px-3 py-3.5">Arrival Performance</th>
                <th className="px-3 py-3.5">Status</th>
                <th className="px-3 py-3.5 pr-5">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.04]">
              {flights.length === 0 && !loading && (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    No flight records match the chosen search criteria.
                  </td>
                </tr>
              )}

              {flights.map((flight) => {
                const arrDelay = flight.arr_delay_min ?? 0;
                const isLate = arrDelay > 15;
                const isEarly = arrDelay < 0;

                return (
                  <tr
                    key={flight.flight_id}
                    className="hover:bg-white/[0.02] transition-colors"
                  >
                    <td className="py-3.5 pl-5 pr-3">
                      <div className="font-mono text-sm font-semibold text-white">
                        {flight.carrier} {flight.flight_number}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        Aircraft: {flight.tail_number || "Standard"}
                      </div>
                    </td>
                    <td className="px-3 py-3.5">
                      <div className="font-mono text-xs font-semibold text-slate-200">
                        {flight.origin} → {flight.dest}
                      </div>
                      <div className="text-[10px] text-slate-400">US Domestic</div>
                    </td>
                    <td className="px-3 py-3.5 font-mono text-slate-200">
                      {formatMin(flight.sched_dep_min)}
                    </td>
                    <td className="px-3 py-3.5 font-mono text-slate-200">
                      {formatMin(flight.sched_arr_min)}
                    </td>
                    <td className="px-3 py-3.5">
                      <span
                        className={`font-mono font-medium ${
                          isLate
                            ? "text-red-400"
                            : isEarly
                            ? "text-emerald-400"
                            : "text-slate-300"
                        }`}
                      >
                        {arrDelay > 0 ? `+${arrDelay.toFixed(0)}m delay` : arrDelay < 0 ? `${Math.abs(arrDelay).toFixed(0)}m early` : "On time"}
                      </span>
                    </td>
                    <td className="px-3 py-3.5">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider ${
                          isLate
                            ? "bg-red-500/10 text-red-400 border border-red-500/20"
                            : "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                        }`}
                      >
                        {isLate ? "Delayed" : "On-Time"}
                      </span>
                    </td>
                    <td className="px-3 py-3.5 pr-5 font-mono text-slate-400 text-[11px]">
                      {flight.flight_date}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Pagination Controls */}
        {total > PAGE_SIZE && (
          <div className="border-t border-white/[0.08] px-5 py-3.5 flex items-center justify-between text-xs text-slate-400 bg-[#0e1422]">
            <span>
              Page {Math.floor(offset / PAGE_SIZE) + 1} of{" "}
              {Math.ceil(total / PAGE_SIZE)}
            </span>
            <div className="flex items-center gap-2">
              <button
                disabled={offset === 0}
                onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-white/10 bg-[#161d2d] text-slate-200 hover:bg-white/10 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Previous
              </button>
              <button
                disabled={offset + PAGE_SIZE >= total}
                onClick={() => setOffset(offset + PAGE_SIZE)}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-white/10 bg-[#161d2d] text-slate-200 hover:bg-white/10 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
