import {
  BufferParams,
  BufferResponse,
  RankParams,
  RankResponse,
  PolicyResponse,
  FeedbackParams,
} from "@/types";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ||
  (typeof window !== "undefined" && window.location.port === "3000"
    ? "http://localhost:8000"
    : "");

export async function fetchHealth(): Promise<{ status: string; version?: string }> {
  try {
    const res = await fetch(`${API_BASE}/health`);
    if (!res.ok) throw new Error(`Health check failed: ${res.statusText}`);
    return await res.json();
  } catch (err) {
    console.warn("Backend offline or unreachable:", err);
    return { status: "offline" };
  }
}

export async function fetchBuffer(params: BufferParams): Promise<BufferResponse> {
  const query = new URLSearchParams({
    airport: params.airport,
    arrival_hour: params.arrival_hour.toString(),
    arrival_weekday: params.arrival_weekday.toString(),
    target_success_prob: params.target_success_prob.toString(),
    terminal_transfer: params.terminal_transfer ? "true" : "false",
    has_checked_bag: params.has_checked_bag ? "true" : "false",
  });

  const res = await fetch(`${API_BASE}/buffer?${query.toString()}`);
  if (!res.ok) {
    const errorBody = await res.text();
    throw new Error(`Buffer calculation failed: ${errorBody || res.statusText}`);
  }
  return await res.json();
}

export async function fetchRecommendations(params: RankParams): Promise<RankResponse> {
  const res = await fetch(`${API_BASE}/rank`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });

  if (!res.ok) {
    const errorBody = await res.text();
    throw new Error(`Ranking failed: ${errorBody || res.statusText}`);
  }
  return await res.json();
}

export async function searchPolicy(query: string, k: number = 3): Promise<PolicyResponse> {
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
  userId: string = "user_default"
): Promise<{ response: string; chat_id: string; tool_calls?: Array<{ name: string; args: Record<string, unknown> }> }> {
  const res = await fetch(`${API_BASE}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, user_id: userId }),
  });

  if (!res.ok) {
    const errorBody = await res.text();
    throw new Error(`Chat failed: ${errorBody || res.statusText}`);
  }
  return await res.json();
}

export async function sendFeedback(params: FeedbackParams): Promise<{ status: string }> {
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
