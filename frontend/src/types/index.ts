export interface BufferParams {
  airport: string;
  arrival_hour: number;
  arrival_weekday: number;
  target_success_prob: number;
  terminal_transfer: boolean;
  has_checked_bag: boolean;
}

export interface BufferResponse {
  airport: string;
  arrival_hour: number;
  arrival_weekday: number;
  target_success_prob: number;
  terminal_transfer: boolean;
  has_checked_bag: boolean;
  recommended_buffer_minutes: number;
  probability_of_success: number;
  model_version: string;
}

export interface FlightRecommendation {
  flight_number: string;
  carrier: string;
  origin: string;
  destination: string;
  departure_time: string;
  arrival_time: string;
  layover_minutes: number;
  required_buffer_minutes: number;
  success_probability: number;
  score: number;
  reason: string;
}

export interface RankParams {
  inbound_arrival: string;
  connection_airport: string;
  target_success_prob?: number;
  has_checked_bag?: boolean;
  terminal_transfer?: boolean;
  max_candidates?: number;
  preferred_carriers?: string[];
  disliked_carriers?: string[];
}

export interface RankResponse {
  status: string;
  count: number;
  recommendations: FlightRecommendation[];
}

export interface PolicyResult {
  source_file: string;
  heading: string;
  content: string;
  verbatim_verified: boolean;
  score: number;
}

export interface PolicyResponse {
  status: string;
  query: string;
  results: PolicyResult[];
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
  }>;
}

export interface FeedbackParams {
  chat_id: string;
  thumb: number;
  comment?: string;
}
