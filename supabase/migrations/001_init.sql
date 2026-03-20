-- RadarIA — Migration initiale
-- Colle ce script dans le SQL Editor de Supabase
-- IMPORTANT : les tables sont préfixées "radaria_" pour éviter les conflits avec tes autres projets

-- Nettoyer les tables RadarIA si elles existent déjà
DROP TABLE IF EXISTS radaria_outreach_campaigns CASCADE;
DROP TABLE IF EXISTS radaria_reports CASCADE;
DROP TABLE IF EXISTS radaria_daily_scores CASCADE;
DROP TABLE IF EXISTS radaria_results CASCADE;
DROP TABLE IF EXISTS radaria_queries CASCADE;
DROP TABLE IF EXISTS radaria_brands CASCADE;
DROP TABLE IF EXISTS radaria_users CASCADE;

-- Table radaria_users
CREATE TABLE radaria_users (
  id SERIAL PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  password TEXT NOT NULL,
  email TEXT,
  plan TEXT DEFAULT 'solo',
  stripe_customer_id TEXT,
  brands_limit INTEGER DEFAULT 1,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Table radaria_brands
CREATE TABLE radaria_brands (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES radaria_users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  domain TEXT,
  sector TEXT,
  keywords TEXT DEFAULT '[]',
  competitors TEXT DEFAULT '[]',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Table radaria_queries
CREATE TABLE radaria_queries (
  id SERIAL PRIMARY KEY,
  brand_id INTEGER NOT NULL REFERENCES radaria_brands(id) ON DELETE CASCADE,
  query_text TEXT NOT NULL,
  category TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Table radaria_results
CREATE TABLE radaria_results (
  id SERIAL PRIMARY KEY,
  query_id INTEGER NOT NULL REFERENCES radaria_queries(id) ON DELETE CASCADE,
  brand_id INTEGER NOT NULL REFERENCES radaria_brands(id) ON DELETE CASCADE,
  llm_provider TEXT NOT NULL,
  raw_response TEXT,
  brand_mentioned INTEGER DEFAULT 0,
  mention_context TEXT,
  sentiment TEXT DEFAULT 'absent',
  "position" INTEGER,
  checked_at TIMESTAMPTZ DEFAULT NOW()
);

-- Table radaria_daily_scores
CREATE TABLE radaria_daily_scores (
  id SERIAL PRIMARY KEY,
  brand_id INTEGER NOT NULL REFERENCES radaria_brands(id) ON DELETE CASCADE,
  "date" TEXT NOT NULL,
  presence_score REAL DEFAULT 0,
  openai_score REAL DEFAULT 0,
  gemini_score REAL DEFAULT 0,
  perplexity_score REAL DEFAULT 0,
  anthropic_score REAL DEFAULT 0,
  total_queries INTEGER DEFAULT 0,
  total_mentions INTEGER DEFAULT 0
);

ALTER TABLE radaria_daily_scores ADD CONSTRAINT radaria_daily_scores_brand_date_unique UNIQUE (brand_id, "date");

-- Table radaria_reports
CREATE TABLE radaria_reports (
  id SERIAL PRIMARY KEY,
  brand_id INTEGER NOT NULL REFERENCES radaria_brands(id) ON DELETE CASCADE,
  period_start TEXT NOT NULL,
  period_end TEXT NOT NULL,
  presence_score REAL DEFAULT 0,
  report_data TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Table radaria_outreach_campaigns
CREATE TABLE radaria_outreach_campaigns (
  id SERIAL PRIMARY KEY,
  target_domain TEXT NOT NULL,
  target_name TEXT,
  brand_name TEXT NOT NULL,
  presence_score REAL,
  report_data TEXT,
  email_template TEXT,
  status TEXT DEFAULT 'pending',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index
CREATE INDEX idx_radaria_brands_user_id ON radaria_brands(user_id);
CREATE INDEX idx_radaria_queries_brand_id ON radaria_queries(brand_id);
CREATE INDEX idx_radaria_results_brand_id ON radaria_results(brand_id);
CREATE INDEX idx_radaria_results_query_id ON radaria_results(query_id);
CREATE INDEX idx_radaria_daily_scores_brand_id ON radaria_daily_scores(brand_id);
CREATE INDEX idx_radaria_daily_scores_date ON radaria_daily_scores("date");
CREATE INDEX idx_radaria_reports_brand_id ON radaria_reports(brand_id);
