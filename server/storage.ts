import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type {
  User, InsertUser,
  Brand, InsertBrand,
  Query, InsertQuery,
  Result, InsertResult,
  DailyScore, InsertDailyScore,
  Report,
  OutreachCampaign, InsertOutreach,
} from "@shared/schema";

// ── Supabase client ─────────────────────────────────────────

const SUPABASE_URL = process.env.SUPABASE_URL || "https://ayvkclqqdonyhrqvahdh.supabase.co";
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_KEY || "";

if (!SUPABASE_KEY) {
  console.error("[storage] SUPABASE_KEY or SUPABASE_SERVICE_KEY is required");
}

const supabase: SupabaseClient = createClient(SUPABASE_URL, SUPABASE_KEY);

// ── Helper: throw on error ──────────────────────────────────

function throwIfError<T>(result: { data: T | null; error: any }): T {
  if (result.error) {
    console.error("[supabase]", result.error);
    throw new Error(result.error.message || "Supabase error");
  }
  return result.data as T;
}

// ── Storage Interface ───────────────────────────────────────

export interface IStorage {
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;

  getBrandsByUser(userId: number): Promise<Brand[]>;
  getBrand(id: number): Promise<Brand | undefined>;
  createBrand(userId: number, brand: InsertBrand): Promise<Brand>;
  updateBrand(id: number, brand: Partial<InsertBrand>): Promise<Brand | undefined>;
  deleteBrand(id: number): Promise<void>;

  getQueriesByBrand(brandId: number): Promise<Query[]>;
  createQuery(query: InsertQuery): Promise<Query>;
  getQueryById(id: number): Promise<Query | undefined>;

  getResultsByBrand(brandId: number): Promise<Result[]>;
  getResultsByQuery(queryId: number): Promise<Result[]>;
  createResult(result: InsertResult): Promise<Result>;
  getRecentResults(brandId: number, limit: number): Promise<Result[]>;

  getDailyScores(brandId: number, days: number): Promise<DailyScore[]>;
  upsertDailyScore(score: InsertDailyScore): Promise<DailyScore>;

  getReportsByBrand(brandId: number): Promise<Report[]>;
  createReport(report: Omit<Report, "id">): Promise<Report>;

  getOutreachCampaigns(): Promise<OutreachCampaign[]>;
  createOutreach(outreach: InsertOutreach): Promise<OutreachCampaign>;
  updateOutreach(id: number, data: Partial<OutreachCampaign>): Promise<OutreachCampaign | undefined>;
}

// ── Supabase Storage Implementation ─────────────────────────

export class SupabaseStorage implements IStorage {

  // ── Users ──────────────────────────────────────────────
  async getUser(id: number): Promise<User | undefined> {
    const { data, error } = await supabase
      .from("radaria_users")
      .select("*")
      .eq("id", id)
      .single();
    if (error) {
      if (error.code === "PGRST205" || error.code === "PGRST116") return undefined;
      throw new Error(error.message);
    }
    return data ?? undefined;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const { data, error } = await supabase
      .from("radaria_users")
      .select("*")
      .eq("username", username)
      .single();
    if (error) {
      if (error.code === "PGRST205" || error.code === "PGRST116") return undefined;
      throw new Error(error.message);
    }
    return data ?? undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const row = throwIfError(
      await supabase
        .from("radaria_users")
        .insert({
          username: insertUser.username,
          password: insertUser.password,
          email: insertUser.email || null,
          plan: "solo",
          brands_limit: 1,
        })
        .select()
        .single()
    );
    return row;
  }

  // ── Brands ─────────────────────────────────────────────
  async getBrandsByUser(userId: number): Promise<Brand[]> {
    const rows = throwIfError(
      await supabase
        .from("radaria_brands")
        .select("*")
        .eq("user_id", userId)
    );
    return rows;
  }

  async getBrand(id: number): Promise<Brand | undefined> {
    const { data, error } = await supabase
      .from("radaria_brands")
      .select("*")
      .eq("id", id)
      .single();
    if (error) {
      if (error.code === "PGRST205" || error.code === "PGRST116") return undefined;
      throw new Error(error.message);
    }
    return data ?? undefined;
  }

  async createBrand(userId: number, brand: InsertBrand): Promise<Brand> {
    const row = throwIfError(
      await supabase
        .from("radaria_brands")
        .insert({
          user_id: userId,
          name: brand.name,
          domain: brand.domain || null,
          sector: brand.sector || null,
          keywords: brand.keywords || "[]",
          competitors: brand.competitors || "[]",
        })
        .select()
        .single()
    );
    return row;
  }

  async updateBrand(id: number, brand: Partial<InsertBrand>): Promise<Brand | undefined> {
    const row = throwIfError(
      await supabase
        .from("radaria_brands")
        .update(brand)
        .eq("id", id)
        .select()
        .single()
    );
    return row;
  }

  async deleteBrand(id: number): Promise<void> {
    await supabase.from("radaria_brands").delete().eq("id", id);
  }

  // ── Queries ────────────────────────────────────────────
  async getQueriesByBrand(brandId: number): Promise<Query[]> {
    const rows = throwIfError(
      await supabase
        .from("radaria_queries")
        .select("*")
        .eq("brand_id", brandId)
    );
    return rows;
  }

  async createQuery(query: InsertQuery): Promise<Query> {
    const row = throwIfError(
      await supabase
        .from("radaria_queries")
        .insert({
          brand_id: query.brand_id,
          query_text: query.query_text,
          category: query.category,
        })
        .select()
        .single()
    );
    return row;
  }

  async getQueryById(id: number): Promise<Query | undefined> {
    const { data, error } = await supabase
      .from("radaria_queries")
      .select("*")
      .eq("id", id)
      .single();
    if (error) {
      if (error.code === "PGRST205" || error.code === "PGRST116") return undefined;
      throw new Error(error.message);
    }
    return data ?? undefined;
  }

  // ── Results ────────────────────────────────────────────
  async getResultsByBrand(brandId: number): Promise<Result[]> {
    const rows = throwIfError(
      await supabase
        .from("radaria_results")
        .select("*")
        .eq("brand_id", brandId)
        .order("checked_at", { ascending: false })
    );
    return rows;
  }

  async getResultsByQuery(queryId: number): Promise<Result[]> {
    const rows = throwIfError(
      await supabase
        .from("radaria_results")
        .select("*")
        .eq("query_id", queryId)
    );
    return rows;
  }

  async createResult(result: InsertResult): Promise<Result> {
    const row = throwIfError(
      await supabase
        .from("radaria_results")
        .insert({
          query_id: result.query_id,
          brand_id: result.brand_id,
          llm_provider: result.llm_provider,
          raw_response: result.raw_response || null,
          brand_mentioned: result.brand_mentioned ?? 0,
          mention_context: result.mention_context || null,
          sentiment: result.sentiment || "absent",
          position: result.position ?? null,
        })
        .select()
        .single()
    );
    return row;
  }

  async getRecentResults(brandId: number, limit: number): Promise<Result[]> {
    const rows = throwIfError(
      await supabase
        .from("radaria_results")
        .select("*")
        .eq("brand_id", brandId)
        .order("checked_at", { ascending: false })
        .limit(limit)
    );
    return rows;
  }

  // ── Daily Scores ───────────────────────────────────────
  async getDailyScores(brandId: number, days: number): Promise<DailyScore[]> {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);
    const cutoffStr = cutoff.toISOString().split("T")[0];

    const rows = throwIfError(
      await supabase
        .from("radaria_daily_scores")
        .select("*")
        .eq("brand_id", brandId)
        .gte("date", cutoffStr)
        .order("date", { ascending: true })
    );
    return rows;
  }

  async upsertDailyScore(score: InsertDailyScore): Promise<DailyScore> {
    // Check if record exists
    const { data: existing } = await supabase
      .from("radaria_daily_scores")
      .select("id")
      .eq("brand_id", score.brand_id)
      .eq("date", score.date)
      .single();

    if (existing) {
      const row = throwIfError(
        await supabase
          .from("radaria_daily_scores")
          .update(score)
          .eq("id", existing.id)
          .select()
          .single()
      );
      return row;
    }

    const row = throwIfError(
      await supabase
        .from("radaria_daily_scores")
        .insert(score)
        .select()
        .single()
    );
    return row;
  }

  // ── Reports ────────────────────────────────────────────
  async getReportsByBrand(brandId: number): Promise<Report[]> {
    const rows = throwIfError(
      await supabase
        .from("radaria_reports")
        .select("*")
        .eq("brand_id", brandId)
        .order("created_at", { ascending: false })
    );
    return rows;
  }

  async createReport(report: Omit<Report, "id">): Promise<Report> {
    const row = throwIfError(
      await supabase
        .from("radaria_reports")
        .insert(report)
        .select()
        .single()
    );
    return row;
  }

  // ── Outreach Campaigns ─────────────────────────────────
  async getOutreachCampaigns(): Promise<OutreachCampaign[]> {
    const rows = throwIfError(
      await supabase
        .from("radaria_outreach_campaigns")
        .select("*")
        .order("created_at", { ascending: false })
    );
    return rows;
  }

  async createOutreach(outreach: InsertOutreach): Promise<OutreachCampaign> {
    const row = throwIfError(
      await supabase
        .from("radaria_outreach_campaigns")
        .insert({
          target_domain: outreach.target_domain,
          target_name: outreach.target_name || null,
          brand_name: outreach.brand_name,
          status: "pending",
        })
        .select()
        .single()
    );
    return row;
  }

  async updateOutreach(id: number, data: Partial<OutreachCampaign>): Promise<OutreachCampaign | undefined> {
    const row = throwIfError(
      await supabase
        .from("radaria_outreach_campaigns")
        .update(data)
        .eq("id", id)
        .select()
        .single()
    );
    return row;
  }
}

export const storage = new SupabaseStorage();
