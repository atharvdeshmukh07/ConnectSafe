import {
  BufferParams,
  BufferResponse,
  RankParams,
  RankResponse,
  PolicyResponse,
  FeedbackParams,
  HealthResponse,
  FlightListResponse,
  FlightSummaryResponse,
} from "@/types";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ||
  (typeof window !== "undefined" && window.location.port === "3000"
    ? "http://localhost:8000"
    : "");

export async function fetchHealth(): Promise<HealthResponse> {
  try {
    const res = await fetch(`${API_BASE}/health`);
    if (!res.ok) throw new Error(`Health check failed: ${res.statusText}`);
    return await res.json();
  } catch (err) {
    console.warn("Backend offline or unreachable:", err);
    return {
      status: "offline",
      db_ok: false,
      data_window: { min_date: "2026-01-01", max_date: "2026-03-31" },
      model_version: "1.0.0",
      airports: ["ORD", "ATL"],
    };
  }
}

export async function fetchBuffer(params: BufferParams): Promise<BufferResponse> {
  const query = new URLSearchParams({
    airport: params.airport.toUpperCase(),
    arrival_hour: params.arrival_hour.toString(),
    weekday: params.weekday.toString(),
    target: (params.target ?? 0.95).toString(),
    transfer_minutes: (params.transfer_minutes ?? 60).toString(),
  });

  if (params.inbound_carrier) query.set("inbound_carrier", params.inbound_carrier);
  if (params.outbound_carrier) query.set("outbound_carrier", params.outbound_carrier);

  const res = await fetch(`${API_BASE}/buffer?${query.toString()}`);
  if (!res.ok) {
    const errorBody = await res.text();
    throw new Error(`Buffer calculation failed: ${errorBody || res.statusText}`);
  }
  return await res.json();
}

export async function fetchRecommendations(params: RankParams): Promise<RankResponse> {
  const payload = {
    airport: params.airport.toUpperCase(),
    arrival_minutes: params.arrival_minutes,
    weekday: params.weekday,
    inbound_carrier: params.inbound_carrier || null,
    has_checked_bag: Boolean(params.has_checked_bag),
    target: params.target ?? 0.95,
    preferences: params.preferences || null,
  };

  const res = await fetch(`${API_BASE}/rank`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errorBody = await res.text();
    throw new Error(`Ranking failed: ${errorBody || res.statusText}`);
  }
  return await res.json();
}

export async function searchPolicy(query: string, k: number = 5): Promise<PolicyResponse> {
  const res = await fetch(`${API_BASE}/policy/search`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query, k }),
  });

  if (!res.ok) {
    const errorBody = await res.text();
    throw new Error(`Policy search failed: ${errorBody || res.statusText}`);
  }
  return await res.json();
}

export async function sendChatMessage(
  message: string,
  userId?: string
): Promise<{
  reply: string;
  chat_id: string;
  user_id: string;
  tool_calls: Array<{
    name: string;
    args: Record<string, unknown>;
    result?: Record<string, unknown>;
  }>;
  clarification_needed: boolean;
  disclaimer: string;
}> {
  const res = await fetch(`${API_BASE}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, user_id: userId || null }),
  });

  if (!res.ok) {
    const errorBody = await res.text();
    throw new Error(`Chat failed: ${errorBody || res.statusText}`);
  }
  return await res.json();
}

export async function sendFeedback(params: FeedbackParams): Promise<{ ok: boolean }> {
  const res = await fetch(`${API_BASE}/feedback`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });

  if (!res.ok) {
    const errorBody = await res.text();
    throw new Error(`Feedback submission failed: ${errorBody || res.statusText}`);
  }
  return await res.json();
}

export async function fetchFlightList(params: {
  q?: string;
  origin?: string;
  dest?: string;
  carrier?: string;
  min_delay?: number;
  limit?: number;
  offset?: number;
}): Promise<FlightListResponse> {
  const query = new URLSearchParams();
  if (params.q) query.set("q", params.q);
  if (params.origin) query.set("origin", params.origin);
  if (params.dest) query.set("dest", params.dest);
  if (params.carrier) query.set("carrier", params.carrier);
  if (params.min_delay !== undefined) query.set("min_delay", params.min_delay.toString());
  if (params.limit) query.set("limit", params.limit.toString());
  if (params.offset !== undefined) query.set("offset", params.offset.toString());

  const res = await fetch(`${API_BASE}/flights?${query.toString()}`);
  if (!res.ok) {
    throw new Error(`Flight query failed: ${res.statusText}`);
  }
  return await res.json();
}

export async function fetchFlightSummary(): Promise<FlightSummaryResponse> {
  const res = await fetch(`${API_BASE}/flights/summary`);
  if (!res.ok) {
    throw new Error(`Flight summary failed: ${res.statusText}`);
  }
  return await res.json();
}
