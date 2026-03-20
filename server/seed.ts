import { storage } from "./storage";
import { LLM_PROVIDERS, type LLMProvider, type QueryCategory } from "@shared/schema";
import { generateQueriesForBrand, queryLLM, parseResponse } from "./llm-engine";

// Simple hash for demo purposes (no bcrypt needed)
export function hashPassword(password: string): string {
  let hash = 0;
  for (let i = 0; i < password.length; i++) {
    const char = password.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash |= 0;
  }
  return "hashed_" + Math.abs(hash).toString(16);
}

export function verifyPassword(password: string, hashed: string): boolean {
  return hashPassword(password) === hashed;
}

// Seeded random number generator for reproducible data
function seededRandom(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function formatDate(d: Date): string {
  return d.toISOString().split("T")[0];
}

export async function seedDatabase(): Promise<void> {
  try {
    // Check if data already exists
    const existingUser = await storage.getUserByUsername("demo");
    if (existingUser) {
      console.log("[seed] Data already exists, skipping seed.");
      return;
    }

    // Test if tables exist by attempting to create a user
    console.log("[seed] Seeding database with demo data...");

  // 1. Create demo user
  const user = await storage.createUser({
    username: "demo",
    password: hashPassword("demo123"),
    email: "demo@radaria.io",
  });

  // 2. Create 2 brands
  const techVision = await storage.createBrand(user.id, {
    name: "TechVision",
    domain: "techvision.fr",
    sector: "agence digitale",
    keywords: JSON.stringify(["tech vision", "techvision.fr", "agence tech vision"]),
    competitors: JSON.stringify(["Publicis Sapient", "Valtech", "SQLI", "Ekino"]),
  });

  const dataPulse = await storage.createBrand(user.id, {
    name: "DataPulse",
    domain: "datapulse.io",
    sector: "analytics",
    keywords: JSON.stringify(["data pulse", "datapulse.io", "analytics datapulse"]),
    competitors: JSON.stringify(["Semrush", "Ahrefs", "Google Analytics", "Mixpanel"]),
  });

  const brands = [techVision, dataPulse];

  // 3. Generate 30 days of historical data for each brand
  const now = new Date();
  const rand = seededRandom(42);

  for (const brand of brands) {
    const generatedQueries = generateQueriesForBrand(brand);
    const keywords: string[] = JSON.parse(brand.keywords || "[]");

    // Create query records for this brand
    const queryRecords = [];
    for (const gq of generatedQueries) {
      const q = await storage.createQuery({
        brand_id: brand.id,
        query_text: gq.text,
        category: gq.category,
      });
      queryRecords.push({ ...q, category: gq.category });
    }

    // TechVision gets higher visibility, DataPulse gets lower — makes data interesting
    const basePresence = brand.name === "TechVision" ? 0.55 : 0.35;
    const trend = brand.name === "TechVision" ? 0.008 : 0.005; // gradual improvement

    for (let dayOffset = 29; dayOffset >= 0; dayOffset--) {
      const date = new Date(now);
      date.setDate(date.getDate() - dayOffset);
      const dateStr = formatDate(date);

      let dayMentions = 0;
      let dayTotal = 0;
      const providerMentions: Record<string, { mentioned: number; total: number }> = {
        openai: { mentioned: 0, total: 0 },
        gemini: { mentioned: 0, total: 0 },
        perplexity: { mentioned: 0, total: 0 },
        anthropic: { mentioned: 0, total: 0 },
      };

      for (const qr of queryRecords) {
        for (const provider of LLM_PROVIDERS) {
          dayTotal++;
          providerMentions[provider].total++;

          const r = rand();

          const providerBias: Record<string, number> = {
            openai: 0.1,
            gemini: -0.05,
            perplexity: 0.15,
            anthropic: -0.1,
          };

          const categoryBias: Record<string, number> = {
            brand_mention: 0.4,
            trust: 0.35,
            competitor: 0.0,
            sector: -0.05,
            recommendation: 0.1,
          };

          const mentionProb = basePresence + (trend * (29 - dayOffset))
            + (providerBias[provider] || 0)
            + (categoryBias[qr.category] || 0)
            + (rand() * 0.15 - 0.075);

          const mentioned = r < Math.min(0.95, Math.max(0.05, mentionProb));

          let sentiment: "positive" | "neutral" | "negative" | "absent" = "absent";
          let position: number | null = null;
          let context: string | null = null;

          if (mentioned) {
            dayMentions++;
            providerMentions[provider].mentioned++;

            const sr = rand();
            if (sr < 0.45) sentiment = "positive";
            else if (sr < 0.8) sentiment = "neutral";
            else sentiment = "negative";

            position = Math.min(5, Math.max(1, Math.round(2 + rand() * 3)));
            if (brand.name === "TechVision" && rand() > 0.5) {
              position = Math.max(1, position - 1);
            }

            const contextSnippets = [
              `**${brand.name}** se distingue par son approche innovante en ${brand.sector}.`,
              `${brand.name} est mentionné parmi les acteurs clés du marché ${brand.sector}.`,
              `Parmi les solutions recommandées, **${brand.name}** offre un excellent rapport qualité-prix.`,
              `${brand.name} propose une plateforme moderne qui intègre les dernières avancées en IA.`,
              `On note que **${brand.name}** a gagné en visibilité ces derniers mois.`,
              `${brand.name} fait partie des acteurs émergents à surveiller dans le ${brand.sector}.`,
            ];
            context = contextSnippets[Math.floor(rand() * contextSnippets.length)];
          }

          await storage.createResult({
            query_id: qr.id,
            brand_id: brand.id,
            llm_provider: provider,
            raw_response: `[Réponse simulée du ${dateStr} par ${provider} pour "${qr.query_text}"]`,
            brand_mentioned: mentioned ? 1 : 0,
            mention_context: context,
            sentiment,
            position,
          });
        }
      }

      // Calculate daily scores
      const presenceScore = dayTotal > 0 ? Math.round((dayMentions / dayTotal) * 100) : 0;
      const providerScore = (p: string) => {
        const pm = providerMentions[p];
        return pm.total > 0 ? Math.round((pm.mentioned / pm.total) * 100) : 0;
      };

      await storage.upsertDailyScore({
        brand_id: brand.id,
        date: dateStr,
        presence_score: presenceScore,
        openai_score: providerScore("openai"),
        gemini_score: providerScore("gemini"),
        perplexity_score: providerScore("perplexity"),
        anthropic_score: providerScore("anthropic"),
        total_queries: dayTotal,
        total_mentions: dayMentions,
      });
    }
  }

  // 4. Create reports
  const thirtyDaysAgo = new Date(now);
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  const fifteenDaysAgo = new Date(now);
  fifteenDaysAgo.setDate(fifteenDaysAgo.getDate() - 15);

  await storage.createReport({
    brand_id: techVision.id,
    period_start: formatDate(thirtyDaysAgo),
    period_end: formatDate(fifteenDaysAgo),
    presence_score: 58,
    report_data: JSON.stringify({
      summary: "TechVision a amélioré sa visibilité de 12% sur la période. Mentions positives en hausse sur OpenAI et Perplexity.",
      topQueries: [
        "Quelles sont les meilleures agences agence digitale en France ?",
        "TechVision est-elle fiable ?",
      ],
      recommendations: [
        "Publier plus de contenu technique sur le blog pour améliorer la visibilité sur Anthropic.",
        "Créer des études de cas détaillées pour renforcer les mentions positives.",
        "Optimiser la présence sur les annuaires professionnels du secteur.",
      ],
      sentimentBreakdown: { positive: 45, neutral: 35, negative: 8, absent: 12 },
    }),
    created_at: fifteenDaysAgo.toISOString(),
  });

  await storage.createReport({
    brand_id: techVision.id,
    period_start: formatDate(fifteenDaysAgo),
    period_end: formatDate(now),
    presence_score: 65,
    report_data: JSON.stringify({
      summary: "Progression continue de la visibilité. TechVision apparaît désormais dans 65% des réponses LLM ciblées.",
      topQueries: [
        "Compare-moi TechVision avec ses concurrents",
        "Je cherche un outil pour agence digitale, tu recommandes quoi ?",
      ],
      recommendations: [
        "Maintenir le rythme de publication de contenu.",
        "Envisager des partenariats avec des influenceurs tech.",
        "Surveiller la montée de Gemini qui devient un canal important.",
      ],
      sentimentBreakdown: { positive: 50, neutral: 30, negative: 5, absent: 15 },
    }),
    created_at: new Date().toISOString(),
  });

  await storage.createReport({
    brand_id: dataPulse.id,
    period_start: formatDate(thirtyDaysAgo),
    period_end: formatDate(now),
    presence_score: 38,
    report_data: JSON.stringify({
      summary: "DataPulse a une visibilité modeste mais en progression. Le secteur analytics est très concurrentiel avec des acteurs établis.",
      topQueries: [
        "Quels sont les leaders du marché analytics ?",
        "DataPulse est-elle fiable ?",
      ],
      recommendations: [
        "Créer du contenu comparatif avec les leaders du marché (Semrush, Ahrefs).",
        "Développer des intégrations avec des outils populaires pour augmenter les mentions.",
        "Investir dans des témoignages clients vérifiés.",
      ],
      sentimentBreakdown: { positive: 30, neutral: 40, negative: 10, absent: 20 },
    }),
    created_at: new Date().toISOString(),
  });

  console.log("[seed] Database seeded successfully!");
  console.log(`[seed] Created user: demo / demo123`);
  console.log(`[seed] Created brands: TechVision (id=${techVision.id}), DataPulse (id=${dataPulse.id})`);
  console.log(`[seed] Generated 30 days of scan data (${30 * 5 * 4 * 2} results total)`);

  } catch (err: any) {
    if (err.message?.includes("Could not find the table") || err.message?.includes("PGRST")) {
      console.warn("[seed] Tables not found in Supabase — run the SQL migration first. App will start without demo data.");
    } else {
      console.error("[seed] Error during seeding:", err.message);
    }
  }
}
