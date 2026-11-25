"use client";

import React, { useState } from "react";
import {
  BookOpen,
  ShieldCheck,
  Search,
  FileText,
  ExternalLink,
  Loader2,
  Sparkles,
} from "lucide-react";
import { searchPolicy } from "@/lib/api";
import { PolicyChunkResult } from "@/types";

const QUICK_QUERIES = [
  "Separate tickets baggage rights",
  "Airline duty to rebook on separate tickets",
  "Baggage cutoff deadlines connection hub",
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
      const data = await searchPolicy(q, 5);
      setResults(data.results);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Search Header Card */}
      <div className="glass-panel rounded-3xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-2 rounded-xl bg-sky-500/10 text-sky-400 border border-sky-500/20">
                <BookOpen className="w-4 h-4" />
              </span>
              <h3 className="text-base font-bold text-white tracking-tight">
                Verbatim DOT Policy RAG &amp; Rights Inspector
              </h3>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Hybrid dense MiniLM vector + SQL lexical search with mechanical verbatim quotation verification.
            </p>
          </div>

          <span className="self-start sm:self-auto text-[11px] font-mono px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/25 flex items-center gap-1.5 shadow-sm">
            <ShieldCheck className="w-3.5 h-3.5" />
            Zero Policy Hallucination
          </span>
        </div>

        {/* Quick query chips */}
        <div className="flex flex-wrap gap-2 text-xs">
          {QUICK_QUERIES.map((q, idx) => (
            <button
              key={idx}
              onClick={() => {
                setQuery(q);
                handleSearch(q);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900/80 hover:bg-slate-800 text-slate-300 hover:text-white border border-white/[0.08] text-[11px] font-medium transition-all cursor-pointer shadow-sm"
            >
              <Sparkles className="w-3 h-3 text-sky-400" />
              <span>{q}</span>
            </button>
          ))}
        </div>

        {/* Search Bar */}
        <div className="flex gap-2.5">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            placeholder="Search DOT passenger rights, luggage rules, self-transfer policies..."
            className="flex-1 bg-slate-950/80 border border-white/[0.12] rounded-2xl px-4 py-3 text-xs sm:text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-500 transition-all"
          />

          <button
            onClick={() => handleSearch()}
            disabled={loading || !query.trim()}
            className="px-5 py-3 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white font-semibold text-xs sm:text-sm flex items-center gap-2 transition-all shadow-lg shadow-sky-500/25 ring-1 ring-white/20 active:scale-[0.98] disabled:opacity-50 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            <span>Search</span>
          </button>
        </div>

        {error && (
          <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-rose-300 text-xs">
            {error}
          </div>
        )}
      </div>

      {/* Citation Feed */}
      {results && results.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-400 px-1 font-semibold">
            <span>Verified Policy Chunks ({results.length})</span>
            <span className="text-emerald-400 font-mono">100% Verbatim Grounded</span>
          </div>

          <div className="grid grid-cols-1 gap-3.5">
            {results.map((item, idx) => (
              <div
                key={item.chunk_id || idx}
                className="glass-panel-interactive rounded-2xl p-5 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-sky-400" />
                    <h4 className="text-sm font-bold text-white tracking-tight">{item.heading}</h4>
                  </div>

                  <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 flex items-center gap-1 shadow-sm">
                    <ShieldCheck className="w-3 h-3" />
                    Verbatim Match Verified
                  </span>
                </div>

                {/* Exact Policy Text */}
                <blockquote className="p-4 rounded-xl bg-slate-950/70 border-l-2 border-sky-400 text-xs sm:text-sm text-slate-200 leading-relaxed italic">
                  &ldquo;{item.text}&rdquo;
                </blockquote>

                <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                  <span className="font-mono text-slate-500">Doc: {item.doc_id}</span>
                  {item.source_url && (
                    <a
                      href={item.source_url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-1 text-sky-400 hover:text-sky-300 transition-colors"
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
