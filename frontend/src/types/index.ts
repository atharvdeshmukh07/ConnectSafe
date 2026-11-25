export interface BufferParams {
  airport: string;
  arrival_hour: number;
  weekday: number;
  target?: number;
  transfer_minutes?: number;
  inbound_carrier?: string;
  outbound_carrier?: string;
}

export interface BufferResponse {
  required_layover_min: number;
  target: number;
  transfer_minutes: number;
  achieved_probability_at_required: number;
  extrapolated: boolean;
  method: string;
  notes: string[];
}

export interface FlightOption {
  carrier: string;
  flight_number: string;
  dest: string;
  sched_dep_min: number;
  wait_minutes: number;
  success_probability: number;
  target_met: boolean;
  reasons: string[];
}

export interface RankParams {
  airport: string;
  arrival_minutes: number;
  weekday: number;
  inbound_carrier?: string;
  has_checked_bag?: boolean;
  target?: number;
  preferences?: Record<string, unknown>;
}

export interface RankResponse {
  recommended: FlightOption | null;
  alternatives: FlightOption[];
  target_met: boolean;
  notes: string[];
}

export interface PolicyChunkResult {
  chunk_id: string;
  doc_id: string;
  heading: string;
  text: string;
  source_url?: string;
  retrieved_on?: string;
  score?: number;
  verbatim_verified?: boolean;
}

export interface PolicyResponse {
  results: PolicyChunkResult[];
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  chatId?: string;
  toolCalls?: Array<{
    name: string;
    args: Record<string, unknown>;
    result?: Record<string, unknown>;
  }>;
  disclaimer?: string;
}

export interface FeedbackParams {
  chat_id: string;
  thumbs: -1 | 1;
}

export interface HealthResponse {
  status: string;
  db_ok: boolean;
  data_window: {
    min_date: string;
    max_date: string;
  };
  model_version: string;
  airports: string[];
}
