"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Search,
  Calendar,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Filter,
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
import { fetchFlightList } from "@/lib/api";
import { FlightRecord } from "@/types";

const PAGE_SIZE = 15;

const filterSchema = z.object({
  q: z.string().optional(),
  carrier: z.string().optional(),
  origin: z.string().optional(),
  min_delay: z.string().optional(),
  page: z.coerce.number().min(1).default(1),
});

type FilterValues = z.infer<typeof filterSchema>;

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

const DELAY_OPTIONS = [
  { value: "", label: "All Flight Records" },
  { value: "15", label: "Delayed 15+ Mins" },
  { value: "30", label: "Delayed 30+ Mins" },
  { value: "60", label: "Severe Delay (60+ Mins)" },
];

function formatMin(m: number) {
  const hours = Math.floor(m / 60) % 24;
  const mins = m % 60;
  return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
}

export function FlightBoardView() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [flights, setFlights] = useState<FlightRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const formRef = useRef<HTMLFormElement>(null);
  const hasInitializedRef = useRef(false);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<FilterValues>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(filterSchema) as any,
    defaultValues: {
      q: searchParams.get("q") || undefined,
      carrier: searchParams.get("carrier") || undefined,
      origin: searchParams.get("origin") || undefined,
      min_delay: searchParams.get("min_delay") || undefined,
      page: parseInt(searchParams.get("page") || "1", 10),
    },
  });

  const q = watch("q");
  const carrier = watch("carrier");
  const origin = watch("origin");
  const minDelay = watch("min_delay");
  const page = watch("page");
  // Sync form changes to URL for shareable links
  const syncToUrl = useCallback(
    (values: Partial<FilterValues>) => {
      const params = new URLSearchParams(searchParams.toString());
      Object.entries(values).forEach(([key, value]) => {
        if (value === undefined || value === "") {
          params.delete(key);
        } else {
          params.set(key, String(value));
        }
      });
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    },
    [router, pathname, searchParams]
  );

  const fetchFlights = useCallback(
    async (
      values: FilterValues,
      isPagination = false
    ) => {
      if (!isPagination) setLoading(true);
      setError(null);

      const minDelayVal = values.min_delay ? parseFloat(values.min_delay) : undefined;

      try {
        const res = await fetchFlightList({
          q: values.q || undefined,
          carrier: values.carrier || undefined,
          origin: values.origin || undefined,
          min_delay: minDelayVal,
          limit: PAGE_SIZE,
          offset: (values.page - 1) * PAGE_SIZE,
        });
        setFlights(res.items);
        setTotal(res.total);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : String(err));
        setFlights([]);
        setTotal(0);
      } finally {
        if (!isPagination) setLoading(false);
      }
    },
    [] // setState setters and PAGE_SIZE are stable
  );

  // Debounced search on input changes
  useEffect(() => {
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = setTimeout(() => {
      const values: FilterValues = {
        q,
        carrier,
        origin,
        min_delay: minDelay,
        page: 1,
      };
      syncToUrl(values);
      fetchFlights(values);
    }, 300);
    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, [q, carrier, origin, minDelay, syncToUrl, fetchFlights]);

  // Handle initial page load from URL (runs once on mount)
  useEffect(() => {
    if (hasInitializedRef.current) return;
    hasInitializedRef.current = true;
    fetchFlights({
      q: searchParams.get("q") || undefined,
      carrier: searchParams.get("carrier") || undefined,
      origin: searchParams.get("origin") || undefined,
      min_delay: searchParams.get("min_delay") || undefined,
      page: parseInt(searchParams.get("page") || "1", 10),
    });
  }, []);

  const handleFilterSubmit = (values: FilterValues) => {
    syncToUrl(values);
    fetchFlights(values);
  };

  const handlePageChange = (newPage: number) => {
    setValue("page", newPage, { shouldValidate: true });
    syncToUrl({ page: newPage });
    const values: FilterValues = {
      q,
      carrier,
      origin,
      min_delay: minDelay,
      page: newPage,
    };
    fetchFlights(values, true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleReset = () => {
    reset({
      q: undefined,
      carrier: undefined,
      origin: undefined,
      min_delay: undefined,
      page: 1,
    });
    syncToUrl({});
    fetchFlights({
      q: undefined,
      carrier: undefined,
      origin: undefined,
      min_delay: undefined,
      page: 1,
    });
  };

  const firstOnPage = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const lastOnPage = Math.min(page * PAGE_SIZE, total);
  const totalPages = Math.ceil(total / PAGE_SIZE);

  return (
    <div className="space-y-6">
      {/* View Header */}
      <Card variant="compact" className="border-white/[0.12] animate-fade-in">
        <CardHeader aligned="between">
          <div>
            <div className="flex items-center gap-2.5">
              <Calendar className="w-5 h-5 text-sky-400" />
              <CardTitle className="text-xl">
                Flight Schedules &amp; Delay Status
              </CardTitle>
            </div>
            <CardDescription>
              Browse authentic commercial flight schedules and track historical
              on-time performance.
            </CardDescription>
          </div>
          <span className="text-xs text-slate-400 px-3 py-1.5 rounded-lg bg-white/[0.04] border border-white/[0.08]">
            Official US BTS Flight Records
          </span>
        </CardHeader>
      </Card>

      {/* Filter Form */}
      <Card variant="compact" className="border-white/[0.12] animate-slide-up">
        <CardHeader>
          <CardTitle className="text-sm">Filters &amp; Search</CardTitle>
        </CardHeader>
        <CardContent className="pt-2 space-y-4">
          <form
            ref={formRef}
            onSubmit={handleSubmit(handleFilterSubmit)}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {/* Search Input */}
              <div className="relative">
                <Search
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400"
                />
                <Input
                  {...register("q")}
                  type="text"
                  placeholder="Search flight #, origin, destination..."
                  className="w-full bg-[#141b2c] border border-white/10 rounded-xl pl-10 pr-3 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
                  aria-label="Search flights"
                />
                {errors.q && (
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-red-400">
                    {errors.q.message}
                  </span>
                )}
              </div>

              {/* Carrier Filter */}
              <div>
                <label
                  className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5"
                >
                  Airline
                </label>
                <Select
                  {...register("carrier")}
                  className="w-full text-xs"
                  aria-label="Filter by airline"
                >
                  <option value="">All Airlines</option>
                  {MAJOR_CARRIERS.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </div>

              {/* Origin Hub Filter */}
              <div>
                <label
                  className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5"
                >
                  Departure Airport
                </label>
                <Select
                  {...register("origin")}
                  className="w-full text-xs"
                  aria-label="Filter by origin airport"
                >
                  <option value="">All Departure Airports</option>
                  {MAJOR_HUBS.map((h) => (
                    <option key={h.code} value={h.code}>
                      {h.name}
                    </option>
                  ))}
                </Select>
              </div>

              {/* Delay Filter */}
              <div>
                <label
                  className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5"
                >
                  Delay Threshold
                </label>
                <Select
                  {...register("min_delay")}
                  className="w-full text-xs"
                  aria-label="Filter by delay threshold"
                >
                  {DELAY_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2 border-t border-white/[0.06]">
              <Filter className="w-4 h-4 text-slate-400 shrink-0" />
              <Button type="submit" variant="primary" size="sm">
                Apply Filters
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleReset}
              >
                Reset
              </Button>
              {total > 0 && (
                <Badge variant="secondary">
                  {total.toLocaleString()} records found
                </Badge>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Status Bar */}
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
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs flex items-center gap-2">
          <span className="w-4 h-4 shrink-0">⚠</span>
          <span>{error}</span>
        </div>
      )}

      {/* Flight Board Table */}
      <Card variant="compact" className="border-white/[0.08] overflow-hidden">
        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-8 space-y-3">
              <Skeleton variant="button" />
              <Skeleton variant="card" className="h-16" />
              <Skeleton variant="card" className="h-16" />
              <Skeleton variant="card" className="h-16" />
            </div>
          ) : (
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
                {flights.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400">
                      <span className="text-[10px] text-slate-500 block mb-1">
                        No flight records match the chosen search criteria.
                      </span>
                      <span className="text-[11px] text-slate-500">
                        Try adjusting your filters.
                      </span>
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
                      className="hover:bg-white/[0.02] transition-colors group"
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
                          {arrDelay > 0
                            ? `+${arrDelay.toFixed(0)}m delay`
                            : arrDelay < 0
                            ? `${Math.abs(arrDelay).toFixed(0)}m early`
                            : "On time"}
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
          )}

          {/* Pagination Controls */}
          {total > PAGE_SIZE && !loading && (
            <div className="border-t border-white/[0.08] px-5 py-3.5 flex items-center justify-between text-xs text-slate-400 bg-[#0e1422]">
              <span className="font-medium text-slate-200">
                Page {page} of {totalPages}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page === 1}
                  onClick={() => handlePageChange(page - 1)}
                >
                  <ChevronLeft className="w-3 h-3 mr-1.5" /> Previous
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => handlePageChange(page + 1)}
                >
                  Next <ChevronRight className="w-3 h-3 ml-1.5" />
                </Button>
              </div>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
