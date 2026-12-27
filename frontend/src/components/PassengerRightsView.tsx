"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Search,
  ShieldCheck,
  ExternalLink,
  Loader2,
  AlertCircle,
  Quote,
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
  Skeleton,
} from "@/components/ui";
import { searchPolicy } from "@/lib/api";
import { PolicyChunkResult } from "@/types";

const SUGGESTED_QUERIES = [
  "Separate tickets baggage rights",
  "Airline duty to rebook on separate tickets",
  "Baggage cutoff deadlines",
];

const searchSchema = z.object({
  q: z.string().min(1, "Please enter a search query"),
});

type SearchValues = z.infer<typeof searchSchema>;

export function PassengerRightsView() {
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<PolicyChunkResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const formRef = useRef<HTMLFormElement>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<SearchValues>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(searchSchema) as any,
    defaultValues: { q: "" },
  });

  const runSearch = useCallback(
    async (values: SearchValues) => {
      const q = values.q.trim();
      if (!q) return;
      setLoading(true);
      setError(null);

      try {
        const data = await searchPolicy(q, 4);
        setResults(data.results);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : String(err));
        setResults(null);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const handleSearch = (values: SearchValues) => {
    runSearch(values);
  };

  const handleSuggested = (sq: string) => {
    reset({ q: sq });
    runSearch({ q: sq });
  };

  // Initial search on mount (deferred to avoid sync setState in effect)
  useEffect(() => {
    const timer = setTimeout(() => {
      runSearch({ q: "Separate tickets baggage rights" });
    }, 0);
    return () => clearTimeout(timer);
  }, [runSearch]);

  return (
    <div className="max-w-4xl mx-auto space-y-8 py-4">
      {/* Title */}
      <Card variant="compact" className="border-white/[0.12] animate-fade-in">
        <CardHeader>
          <CardTitle className="text-2xl sm:text-3xl">
            DOT Passenger Rights &amp; Airline Policies
          </CardTitle>
          <CardDescription className="max-w-lg">
            Search official US Department of Transportation regulations and
            airline policies with verified verbatim quotations.
          </CardDescription>
        </CardHeader>
      </Card>

      {/* Search Form */}
      <Card variant="compact" className="border-white/[0.12] animate-slide-up">
        <CardContent className="pt-2 space-y-4">
          <form
            ref={formRef}
            onSubmit={handleSubmit(handleSearch)}
            className="space-y-4"
          >
            <div className="relative flex flex-col lg:flex-row lg:items-end gap-3">
              <div className="relative flex-1">
                <Search
                  className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400"
                />
                <Input
                  {...register("q")}
                  type="text"
                  placeholder="Search airline rules (e.g. baggage delay, missed connection)..."
                  className="w-full bg-[#161d2d] border border-white/[0.1] rounded-xl pl-11 pr-4 py-3.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-500"
                  aria-label="Search airline policies"
                />
                {errors.q && (
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] text-red-400">
                    {errors.q.message}
                  </span>
                )}
              </div>

              <Button
                type="submit"
                variant="primary"
                disabled={loading}
                className="w-full lg:w-auto"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <span>Search</span>
                )}
              </Button>
            </div>

            {/* Suggested Searches */}
            <div className="flex items-center gap-2 flex-wrap text-xs pt-1">
              <span className="text-slate-500">Suggested:</span>
              {SUGGESTED_QUERIES.map((sq, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSuggested(sq)}
                  disabled={loading}
                  className="px-3 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-slate-300 transition-colors cursor-pointer disabled:opacity-50 border border-white/[0.06]"
                >
                  {sq}
                </button>
              ))}
            </div>

            {error && (
              <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </form>
        </CardContent>
      </Card>

      {/* Results List */}
      {loading ? (
        <div className="space-y-4">
          <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">
            Verified DOT Documents
          </h2>
          <div className="space-y-4">
            <Skeleton variant="card" className="h-48" />
            <Skeleton variant="card" className="h-48" />
          </div>
        </div>
      ) : results && results.length > 0 ? (
        <div className="space-y-4">
          <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">
            Verified DOT Documents ({results.length})
          </h2>

          <div className="space-y-4">
            {results.map((item, idx) => (
              <Card
                key={item.chunk_id + idx}
                variant="compact"
                className="border-white/[0.08] animate-fade-in"
              >
                <CardHeader aligned="between">
                  <div>
                    <span className="text-xs font-mono text-sky-400 block mb-1">
                      {item.doc_id}
                    </span>
                    <CardTitle className="text-base">
                      {item.heading}
                    </CardTitle>
                  </div>
                  <Badge variant="emerald">
                    <ShieldCheck className="w-3 h-3 mr-1.5" />
                    Quote Verified
                  </Badge>
                </CardHeader>

                <CardContent className="pt-2">
                  <blockquote className="p-4 rounded-xl bg-white/[0.02] border-l-2 border-sky-500 text-xs sm:text-sm text-slate-200 leading-relaxed italic">
                    <Quote className="w-4 h-4 text-slate-500 mr-2" />
                    {item.text}
                  </blockquote>

                  {item.source_url && (
                    <div className="pt-4 flex justify-end">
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
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      ) : (
        <div className="text-center py-16">
          <span className="text-[10px] text-slate-500 block mb-3">⚡</span>
          <p className="text-sm text-slate-400">
            No documents found. Try a different search query.
          </p>
        </div>
      )}
    </div>
  );
}
