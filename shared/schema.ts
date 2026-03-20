import { z } from "zod";

// ── Types (matching PostgreSQL tables in Supabase) ──────────

export interface User {
  id: number;
  username: string;
  password: string;
  email: string | null;
  plan: string | null;
  stripe_customer_id: string | null;
  brands_limit: number | null;
  created_at: string | null;
}

export interface Brand {
  id: number;
  user_id: number;
  name: string;
  domain: string | null;
  sector: string | null;
  keywords: string | null;
  competitors: string | null;
  created_at: string | null;
}

export interface Query {
  id: number;
  brand_id: number;
  query_text: string;
  category: string;
  created_at: string | null;
}

export interface Result {
  id: number;
  query_id: number;
  brand_id: number;
  llm_provider: string;
  raw_response: string | null;
  brand_mentioned: number | null;
  mention_context: string | null;
  sentiment: string | null;
  position: number | null;
  checked_at: string | null;
}

export interface DailyScore {
  id: number;
  brand_id: number;
  date: string;
  presence_score: number | null;
  openai_score: number | null;
  gemini_score: number | null;
  perplexity_score: number | null;
  anthropic_score: number | null;
  total_queries: number | null;
  total_mentions: number | null;
}

export interface Report {
  id: number;
  brand_id: number;
  period_start: string;
  period_end: string;
  presence_score: number | null;
  report_data: string | null;
  created_at: string | null;
}

export interface OutreachCampaign {
  id: number;
  target_domain: string;
  target_name: string | null;
  brand_name: string;
  presence_score: number | null;
  report_data: string | null;
  email_template: string | null;
  status: string | null;
  created_at: string | null;
}

// ── Insert schemas (Zod) ────────────────────────────────────

export const insertUserSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
  email: z.string().email().optional().nullable(),
});
export type InsertUser = z.infer<typeof insertUserSchema>;

export const insertBrandSchema = z.object({
  name: z.string().min(1),
  domain: z.string().optional().nullable(),
  sector: z.string().optional().nullable(),
  keywords: z.string().optional().nullable(),
  competitors: z.string().optional().nullable(),
});
export type InsertBrand = z.infer<typeof insertBrandSchema>;

export const insertQuerySchema = z.object({
  brand_id: z.number(),
  query_text: z.string().min(1),
  category: z.string().min(1),
});
export type InsertQuery = z.infer<typeof insertQuerySchema>;

export const insertResultSchema = z.object({
  query_id: z.number(),
  brand_id: z.number(),
  llm_provider: z.string(),
  raw_response: z.string().optional().nullable(),
  brand_mentioned: z.number().optional().nullable(),
  mention_context: z.string().optional().nullable(),
  sentiment: z.string().optional().nullable(),
  position: z.number().optional().nullable(),
});
export type InsertResult = z.infer<typeof insertResultSchema>;

export const insertDailyScoreSchema = z.object({
  brand_id: z.number(),
  date: z.string(),
  presence_score: z.number().optional().nullable(),
  openai_score: z.number().optional().nullable(),
  gemini_score: z.number().optional().nullable(),
  perplexity_score: z.number().optional().nullable(),
  anthropic_score: z.number().optional().nullable(),
  total_queries: z.number().optional().nullable(),
  total_mentions: z.number().optional().nullable(),
});
export type InsertDailyScore = z.infer<typeof insertDailyScoreSchema>;

export const insertOutreachSchema = z.object({
  target_domain: z.string().min(1),
  target_name: z.string().optional().nullable(),
  brand_name: z.string().min(1),
});
export type InsertOutreach = z.infer<typeof insertOutreachSchema>;

// ── Enums ───────────────────────────────────────────────────

export const LLM_PROVIDERS = ["openai", "gemini", "perplexity", "anthropic"] as const;
export type LLMProvider = typeof LLM_PROVIDERS[number];

export const QUERY_CATEGORIES = ["brand_mention", "competitor", "sector", "recommendation", "trust"] as const;
export type QueryCategory = typeof QUERY_CATEGORIES[number];

export const SENTIMENTS = ["positive", "neutral", "negative", "absent"] as const;
export type Sentiment = typeof SENTIMENTS[number];

export const PLANS = [
  { id: "solo", name: "Solo", price: 99, brandsLimit: 1, features: ["1 marque", "4 LLMs", "Rapport hebdomadaire"] },
  { id: "agency", name: "Agence", price: 299, brandsLimit: 5, features: ["5 marques", "4 LLMs", "Rapport PDF brandé", "Support prioritaire"] },
  { id: "enterprise", name: "Enterprise", price: 799, brandsLimit: 20, features: ["20 marques", "Concurrents", "API access", "Alertes Slack", "Onboarding dédié"] },
] as const;
