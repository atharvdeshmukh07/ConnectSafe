/**
 * Client-side trip persistence using localStorage.
 * Stores saved connection plans so users can revisit them later.
 */

const STORAGE_KEY = "connectsafe_trips";

export interface SavedTrip {
  id: string;
  createdAt: string;
  name: string;
  // Input parameters
  airport: string;
  arrTime: string;
  weekday: number;
  hasBag: boolean;
  targetReliability: number;
  inboundCarrier: string;
  weatherCondition: "clear" | "rain" | "storm";
  // Results
  totalBuffer: number;
  transitTime: number;
  terminalTime: number;
  cushionTime: number;
  targetMet: boolean;
}

const MAX_TRIPS = 50;

function getStoredTrips(): SavedTrip[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

function storeTrips(trips: SavedTrip[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(trips));
  } catch {
    // localStorage may be unavailable in private mode
  }
}

export function saveTrip(trip: Omit<SavedTrip, "id" | "createdAt">): SavedTrip {
  const trips = getStoredTrips();
  const newTrip: SavedTrip = {
    ...trip,
    id: `trip-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
  };
  const updated = [newTrip, ...trips].slice(0, MAX_TRIPS);
  storeTrips(updated);
  return newTrip;
}

export function getTrips(): SavedTrip[] {
  return getStoredTrips().sort((a, b) => {
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

export function deleteTrip(id: string): void {
  const trips = getStoredTrips().filter((t) => t.id !== id);
  storeTrips(trips);
}

export function updateTripName(id: string, name: string): void {
  const trips = getStoredTrips().map((t) =>
    t.id === id ? { ...t, name } : t
  );
  storeTrips(trips);
}

export function getTrip(id: string): SavedTrip | undefined {
  return getStoredTrips().find((t) => t.id === id);
}
