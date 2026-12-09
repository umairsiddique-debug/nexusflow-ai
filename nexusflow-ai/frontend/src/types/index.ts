export interface User {
  id: number;
  email: string;
  full_name: string;
}

export interface Workspace {
  id: number;
  name: string;
  slug: string;
  role: string;
  created_at: string;
}

export interface DocumentItem {
  id: number;
  filename: string;
  content_type: string;
  char_count: number;
  chunk_count: number;
  status: string;
  created_at: string;
}

export interface Citation {
  document_id: number;
  filename: string;
  chunk_index: number;
  score: number;
  excerpt: string;
}

export interface ChatMessage {
  id?: number;
  local_id?: string;
  question: string;
  answer: string;
  citations: Citation[];
  latency_ms?: number;
}

export interface AnalyticsOverview {
  total_documents: number;
  total_chunks: number;
  total_queries: number;
  avg_latency_ms: number;
  daily_series: { date: string; queries: number; avg_latency_ms: number }[];
}
