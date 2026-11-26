"use client";

import React, { useState, useEffect } from "react";
import { Search, ShieldCheck, ExternalLink, Loader2, AlertCircle } from "lucide-react";
import { searchPolicy } from "@/lib/api";
import { PolicyChunkResult } from "@/types";

const SUGGESTED_QUERIES = [
  "Separate tickets baggage rights",
  "Airline duty to rebook on separate tickets",
  "Baggage cutoff deadlines",
];

export function PassengerRightsView() {
  const [query, setQuery] = useState("Separate tickets baggage rights");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<PolicyChunkResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSearch = (q = query) => {
    if (!q.trim()) return;
    setLoading(true);
    setError(null);

    searchPolicy(q, 4)
      .then((data) => setResults(data.results))
      .catch((err: unknown) => setError(err instanceof Error ? err.message : String(err)))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    let active = true;
    searchPolicy("Separate tickets baggage rights", 4)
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
    <div className="max-w-4xl mx-auto space-y-8 py-4">
      {/* Title */}
      <div className="text-center space-y-2">
        <h1 className="text-2xl sm:text-3xl font-semibold text-white tracking-tight">
          DOT Passenger Rights &amp; Airline Policies
        </h1>
        <p className="text-sm text-slate-400 max-w-lg mx-auto">
          Search official US Department of Transportation regulations and airline policies with verified verbatim quotations.
        </p>
      </div>

      {/* Search Input Box */}
      <div className="card-clean p-6 space-y-4 shadow-lg">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleSearch();
              }}
              placeholder="Search airline rules (e.g. baggage delay, missed connection)..."
              className="w-full bg-[#161d2d] border border-white/[0.1] rounded-xl pl-11 pr-4 py-3.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-500"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-4 top-4" />
          </div>

          <button
            onClick={() => handleSearch()}
            disabled={loading}
            className="px-6 py-3.5 bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm rounded-xl transition-all shadow-md active:scale-[0.99] disabled:opacity-50 cursor-pointer flex items-center gap-2"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <span>Search</span>}
          </button>
        </div>

        {/* Suggested Searches */}
        <div className="flex items-center gap-2 flex-wrap text-xs pt-1">
          <span className="text-slate-500">Suggested:</span>
          {SUGGESTED_QUERIES.map((sq, idx) => (
            <button
              key={idx}
              onClick={() => {
                setQuery(sq);
                handleSearch(sq);
              }}
              className="px-3 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-slate-300 transition-colors cursor-pointer"
            >
              {sq}
            </button>
          ))}
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Results List */}
      {results && results.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">
            Verified DOT Documents ({results.length})
          </h2>

          <div className="space-y-4">
            {results.map((item, idx) => (
              <div key={item.chunk_id + idx} className="card-clean p-6 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="text-xs font-mono text-sky-400 block mb-1">
                      {item.doc_id}
                    </span>
                    <h3 className="text-base font-semibold text-white">
                      {item.heading}
                    </h3>
                  </div>

                  <span className="text-xs font-medium text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-lg border border-emerald-500/20 flex items-center gap-1.5 shrink-0">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Quote Verified
                  </span>
                </div>

                <blockquote className="p-4 rounded-xl bg-white/[0.02] border-l-2 border-sky-500 text-xs sm:text-sm text-slate-200 leading-relaxed italic">
                  &ldquo;{item.text}&rdquo;
                </blockquote>

                {item.source_url && (
                  <div className="pt-2 flex justify-end">
                    <a
                      href={item.source_url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs text-sky-400 hover:text-sky-300 flex items-center gap-1 font-medium transition-colors"
                    >
                      <span>Official DOT Source</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
