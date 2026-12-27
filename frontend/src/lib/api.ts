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

/**
 * Fetch wrapper with exponential backoff retry for transient failures.
 * Retries on network errors and retryable HTTP statuses (408, 429, 5xx).
 */
async function fetchWithRetry<T>(
  fetchFn: () => Promise<Response>,
  options: {
    maxRetries?: number;
    baseDelayMs?: number;
    retryableStatuses?: number[];
  } = {}
): Promise<T> {
  const {
    maxRetries = 3,
    baseDelayMs = 800,
    retryableStatuses = [408, 429, 500, 502, 503, 504],
  } = options;

  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const res = await fetchFn();

      if (res.ok) {
        return (await res.json()) as T;
      }

      // Non-retryable status → throw immediately without backoff
      if (!retryableStatuses.includes(res.status)) {
        const errorBody = await res.text().catch(() => "");
        throw new Error(`Request failed: ${errorBody || res.statusText}`);
      }

      lastError = new Error(`Request failed with status ${res.status}`);
    } catch (err) {
      lastError = err;
      if (attempt === maxRetries) break;

      // Exponential backoff: 800ms, 1600ms, 3200ms, ...
      const delay = baseDelayMs * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  throw lastError;
}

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

  return fetchWithRetry<BufferResponse>(() =>
    fetch(`${API_BASE}/buffer?${query.toString()}`)
  );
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

  return fetchWithRetry<RankResponse>(() =>
    fetch(`${API_BASE}/rank`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })
  );
}

export async function searchPolicy(query: string, k: number = 5): Promise<PolicyResponse> {
  return fetchWithRetry<PolicyResponse>(() =>
    fetch(`${API_BASE}/policy/search`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query, k }),
    })
  );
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
  return fetchWithRetry(() =>
    fetch(`${API_BASE}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, user_id: userId || null }),
    })
  );
}

export async function sendFeedback(params: FeedbackParams): Promise<{ ok: boolean }> {
  return fetchWithRetry<{ ok: boolean }>(() =>
    fetch(`${API_BASE}/feedback`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
    })
  );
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

  return fetchWithRetry<FlightListResponse>(() =>
    fetch(`${API_BASE}/flights?${query.toString()}`)
  );
}

export async function fetchFlightSummary(): Promise<FlightSummaryResponse> {
  return fetchWithRetry<FlightSummaryResponse>(() =>
    fetch(`${API_BASE}/flights/summary`)
  );
}
