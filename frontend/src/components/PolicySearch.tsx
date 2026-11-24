"use client";

import React, { useState } from "react";
import { BookOpen, ShieldCheck, Search, FileText, ExternalLink, Loader2 } from "lucide-react";
import { searchPolicy } from "@/lib/api";
import { PolicyResult } from "@/types";

const POPULAR_QUERIES = [
  "Checked baggage rules separate tickets",
  "Airline cancellation compensation refund",
  "Tarmac delay passenger rights",
];

export function PolicySearch() {
  const [query, setQuery] = useState("Checked baggage rules separate tickets");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<PolicyResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSearch = async (overrideQuery?: string) => {
    const q = overrideQuery || query;
    if (!q.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const data = await searchPolicy(q, 3);
      setResults(data.results);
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
            <BookOpen className="w-4 h-4 text-sky-400" />
            <span>Verbatim Policy RAG &amp; DOT Rights</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Dense MiniLM embeddings + SQL lexical search merged via Reciprocal Rank Fusion ($k=60$) with mechanical verbatim citation verification.
          </p>
        </div>

        {/* Quick query chips */}
        <div className="flex flex-wrap gap-2 text-xs">
          {POPULAR_QUERIES.map((pq, idx) => (
            <button
              key={idx}
              onClick={() => {
                setQuery(pq);
                handleSearch(pq);
              }}
              className="px-2.5 py-1 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700/60 text-[11px] transition-all"
            >
              {pq}
            </button>
          ))}
        </div>

        {/* Search Input Bar */}
        <div className="flex gap-2">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            placeholder="Search DOT passenger rights & separate ticket rules..."
            className="flex-1 bg-slate-950 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-200 focus:outline-none focus:border-sky-500"
          />
          <button
            onClick={() => handleSearch()}
            disabled={loading || !query.trim()}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-500 hover:to-indigo-500 text-white font-medium text-xs sm:text-sm flex items-center gap-1.5 transition-all shadow-md shadow-sky-600/20 disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            <span>Search</span>
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs">
            {error}
          </div>
        )}
      </div>

      {/* Results List */}
      {results && results.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-400 px-1">
            <span>Verified DOT Policy Citations ({results.length})</span>
            <span className="text-[11px] font-mono text-emerald-400">Verbatim Verified</span>
          </div>

          {results.map((res, idx) => (
            <div
              key={idx}
              className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 hover:border-slate-700 transition-all space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-sky-400" />
                  <h4 className="text-xs sm:text-sm font-semibold text-white">{res.heading}</h4>
                </div>

                <div className="flex items-center gap-2">
                  {res.verbatim_verified ? (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
                      <ShieldCheck className="w-3 h-3" />
                      Verbatim Match Verified
                    </span>
                  ) : (
                    <span className="text-[10px] text-amber-400 font-mono">Unverified Quote</span>
                  )}
                  <span className="text-[10px] font-mono text-slate-500">
                    RRF Score: {res.score.toFixed(3)}
                  </span>
                </div>
              </div>

              {/* Exact quote text */}
              <blockquote className="p-3 rounded-xl bg-slate-950/80 border-l-2 border-sky-500 text-xs text-slate-300 leading-relaxed italic">
                &ldquo;{res.content}&rdquo;
              </blockquote>

              <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                <span className="font-mono text-slate-400">Source: {res.source_file}</span>
                <span className="flex items-center gap-1 text-sky-400 hover:underline cursor-pointer">
                  <span>DOT Regulation</span>
                  <ExternalLink className="w-3 h-3" />
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
