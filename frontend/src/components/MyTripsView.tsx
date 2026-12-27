"use client";

import React, { useEffect, useState } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { Trash2, Clock, RefreshCw, Play } from "lucide-react";
import {
  Button,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Badge,
} from "@/components/ui";
import { getTrips, deleteTrip, type SavedTrip } from "@/lib/trips";

export function MyTripsView({ onLoadTrip }: { onLoadTrip: () => void }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [trips, setTrips] = useState<SavedTrip[]>([]);
  const [deleting, setDeleting] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setTrips(getTrips());
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const handleDelete = (id: string) => {
    setDeleting(id);
    deleteTrip(id);
    setTrips(getTrips());
    setDeleting(null);
  };

  const handleLoad = (trip: SavedTrip) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("airport", trip.airport);
    params.set("arrTime", trip.arrTime);
    params.set("weekday", String(trip.weekday));
    params.set("hasBag", String(trip.hasBag));
    params.set("targetReliability", String(trip.targetReliability));
    params.set("inboundCarrier", trip.inboundCarrier);
    params.set("weatherCondition", trip.weatherCondition);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    onLoadTrip();
  };

  if (trips.length === 0) {
    return (
      <Card variant="compact" className="border-white/[0.08] animate-fade-in">
        <CardContent className="py-16 text-center">
          <Clock className="w-12 h-12 mx-auto mb-4 text-slate-500" />
          <CardTitle className="text-xl">No Saved Trips</CardTitle>
          <CardDescription>
            Save your connection plans from the Layover Planner to revisit them later.
          </CardDescription>
          <div className="mt-8 flex justify-center">
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.replace("/")}
            >
              <Play className="w-4 h-4 mr-2" /> Go to Planner
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card variant="compact" className="border-white/[0.12] animate-fade-in">
        <CardHeader>
          <CardTitle className="text-xl">My Saved Trips</CardTitle>
          <CardDescription>
            Previously saved connection plans. Click a trip to reload it in the planner.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-2">
          <div className="space-y-3">
            {trips.map((trip) => (
              <Card
                key={trip.id}
                variant="compact"
                className="border-white/[0.06] hover:border-white/20 transition-all group cursor-pointer"
              >
                <CardHeader aligned="between" className="pb-2">
                  <div className="flex items-center gap-3">
                    <Clock className="w-4 h-4 text-sky-400 shrink-0" />
                    <div>
                      <div className="font-semibold text-white">{trip.name}</div>
                      <div className="text-xs text-slate-400">
                        {trip.airport} • {new Date(trip.createdAt).toLocaleDateString()}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={
                        trip.targetMet ? "emerald" : "warning"
                      }
                      className="text-[10px]"
                    >
                      {trip.targetMet ? "Target Met" : "Target Missed"}
                    </Badge>
                    <Badge variant="secondary" className="text-[10px]">
                      {trip.totalBuffer}m buffer
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="pt-2 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                    <div className="p-2 rounded-xl bg-white/[0.02]">
                      <div className="text-[10px] text-slate-400 uppercase tracking-wider">
                        Airport
                      </div>
                      <div className="font-mono text-slate-200">{trip.airport}</div>
                    </div>
                    <div className="p-2 rounded-xl bg-white/[0.02]">
                      <div className="text-[10px] text-slate-400 uppercase tracking-wider">
                        Arrival
                      </div>
                      <div className="font-mono text-slate-200">{trip.arrTime}</div>
                    </div>
                    <div className="p-2 rounded-xl bg-white/[0.02]">
                      <div className="text-[10px] text-slate-400 uppercase tracking-wider">
                        Reliability
                      </div>
                      <div className="font-mono text-slate-200">
                        {(trip.targetReliability * 100).toFixed(0)}%
                      </div>
                    </div>
                    <div className="p-2 rounded-xl bg-white/[0.02]">
                      <div className="text-[10px] text-slate-400 uppercase tracking-wider">
                        Luggage
                      </div>
                      <div className="font-mono text-slate-200">
                        {trip.hasBag ? "Checked" : "Carry-on"}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-3 border-t border-white/[0.04]">
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleLoad(trip);
                        }}
                      >
                        <Play className="w-3 h-3 mr-1.5" /> Load
                      </Button>
                    </div>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(trip.id);
                      }}
                      disabled={deleting === trip.id}
                    >
                      {deleting === trip.id ? (
                        <RefreshCw className="w-3 h-3 animate-spin" />
                      ) : (
                        <Trash2 className="w-3 h-3" />
                      )}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
