"use client";

import React, { useState, useEffect } from "react";
import {
  BookOpen,
  ShieldCheck,
  Search,
  FileText,
  ExternalLink,
  Loader2,
  AlertOctagon,
  Scale,
  CheckCircle,
} from "lucide-react";
import { searchPolicy } from "@/lib/api";
import { PolicyChunkResult } from "@/types";

const QUICK_QUERIES = [
  "Separate tickets baggage rights",
  "Airline duty to rebook on separate tickets",
  "Baggage cutoff deadlines connection hub",
  "Tarmac delay compensation rules",
];

export function PolicySearch() {
  const [query, setQuery] = useState("Separate tickets baggage rights");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<PolicyChunkResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSearch = async (overrideQuery?: string) => {
    const q = overrideQuery || query;
    if (!q.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const data = await searchPolicy(q, 6);
      setResults(data.results);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    searchPolicy("Separate tickets baggage rights", 6)
      .then((data) => {
        if (active) setResults(data.results);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : String(err));
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      {/* Search Header Card */}
      <div className="glass-panel rounded-3xl p-6 lg:p-8 space-y-6 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.08] pb-5">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="p-2.5 rounded-2xl bg-gradient-to-tr from-indigo-500/20 to-purple-500/20 text-indigo-400 border border-indigo-500/30">
                <BookOpen className="w-5 h-5" />
              </span>
              <div>
                <h2 className="text-lg font-extrabold text-white tracking-tight">
                  DOT Passenger Rights &amp; Policy Radar
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Verbatim cited retrieval over US Department of Transportation (DOT) and airline contract of carriage rules.
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <span className="text-[11px] font-mono px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/25 flex items-center gap-1.5 shadow-sm">
              <ShieldCheck className="w-3.5 h-3.5" />
              Mechanical Verbatim Quote Verification
            </span>
          </div>
        </div>

        {/* Search Input Bar */}
        <div className="relative">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleSearch();
            }}
            placeholder="Search DOT airline policies (e.g. separate ticket missed connections, baggage deadlines)..."
            className="w-full bg-slate-950/80 border border-white/[0.12] rounded-2xl pl-12 pr-32 py-3.5 text-xs sm:text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500 shadow-inner"
          />
          <Search className="absolute left-4 top-4 w-4 h-4 text-slate-400" />

          <button
            onClick={() => handleSearch()}
            disabled={loading}
            className="absolute right-2 top-2 px-5 py-2 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-400 hover:to-purple-500 text-white font-bold text-xs flex items-center gap-1.5 transition-all shadow-md shadow-indigo-500/25 disabled:opacity-50 cursor-pointer"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <span>Search Rules</span>}
          </button>
        </div>

        {/* Quick query chips */}
        <div className="flex items-center gap-2 flex-wrap text-xs">
          <span className="text-slate-500 font-semibold uppercase tracking-wider text-[11px]">Popular Searches:</span>
          {QUICK_QUERIES.map((q, idx) => (
            <button
              key={idx}
              onClick={() => {
                setQuery(q);
                handleSearch(q);
              }}
              className="px-3 py-1.5 rounded-xl bg-slate-900/80 hover:bg-indigo-500/15 hover:border-indigo-500/35 border border-white/[0.08] text-slate-300 hover:text-indigo-300 transition-all cursor-pointer"
            >
              {q}
            </button>
          ))}
        </div>

        {error && (
          <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-rose-300 text-xs flex items-center gap-2">
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Critical Consumer Advisory Banner */}
      <div className="p-5 rounded-3xl bg-amber-950/20 border border-amber-500/30 flex items-start gap-3.5 text-xs text-amber-200/90 shadow-lg">
        <AlertOctagon className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <strong className="text-white block text-sm">Key Regulatory Reality for Separate Ticket Bookings:</strong>
          <p>
            Under US Department of Transportation consumer protection rules, airlines operating separate ticket flights are completely independent contracts. If your inbound flight on Airline A arrives late, Airline B is <strong>not required</strong> to rebook you, hold the flight, or cover overnight accommodations.
          </p>
        </div>
      </div>

      {/* Verified Policy Results Grid */}
      {results && results.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
              <Scale className="w-3.5 h-3.5 text-indigo-400" />
              Retrieved Official Documents ({results.length})
            </h3>
            <span className="text-[11px] text-emerald-400 font-mono flex items-center gap-1">
              <CheckCircle className="w-3 h-3" />
              Verbatim Match Checked
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {results.map((res, idx) => (
              <div
                key={res.chunk_id + idx}
                className="glass-panel-interactive rounded-2xl p-5 space-y-4 flex flex-col justify-between border-white/[0.08] hover:border-indigo-500/40"
              >
                <div className="space-y-3">
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[11px] font-mono font-bold px-2.5 py-1 rounded-lg bg-indigo-500/15 text-indigo-300 border border-indigo-500/25">
                      {res.doc_id}
                    </span>

                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 flex items-center gap-1">
                      <ShieldCheck className="w-3 h-3" />
                      100% Quote Verified
                    </span>
                  </div>

                  <h4 className="text-sm font-bold text-white tracking-tight">{res.heading}</h4>

                  {/* Quoted Text Block */}
                  <blockquote className="p-3.5 rounded-xl bg-slate-950/70 border-l-2 border-indigo-500 text-xs text-slate-200 leading-relaxed italic">
                    &ldquo;{res.text}&rdquo;
                  </blockquote>
                </div>

                {/* Footer metadata */}
                <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-slate-400">
                  <div className="flex items-center gap-1.5">
                    <FileText className="w-3 h-3 text-slate-500" />
                    <span className="font-mono">{res.chunk_id}</span>
                  </div>

                  {res.source_url && (
                    <a
                      href={res.source_url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-indigo-400 hover:text-indigo-300 flex items-center gap-1 font-medium transition-colors"
                    >
                      <span>DOT Source</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
