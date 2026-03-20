import type { Brand, LLMProvider, QueryCategory, Sentiment } from "@shared/schema";
import { LLM_PROVIDERS } from "@shared/schema";

// ── Config ────────────────────────────────────────────────

const MISTRAL_API_KEY = process.env.MISTRAL_API_KEY || "gGarVoXlRIger59GZZeHHUgdEeBNHFUO";
const MISTRAL_API_URL = "https://api.mistral.ai/v1/chat/completions";
const MISTRAL_MODEL = "mistral-small-latest"; // Bon rapport qualité/prix

// Rate limiting simple — max 5 req/sec
let lastCallTime = 0;
const MIN_DELAY_MS = 220; // ~4.5 req/sec pour rester safe

async function rateLimitedDelay(): Promise<void> {
  const now = Date.now();
  const elapsed = now - lastCallTime;
  if (elapsed < MIN_DELAY_MS) {
    await new Promise((r) => setTimeout(r, MIN_DELAY_MS - elapsed));
  }
  lastCallTime = Date.now();
}

// ── Types ────────────────────────────────────────────────

export interface GeneratedQuery {
  text: string;
  category: QueryCategory;
}

export interface ParsedResult {
  brandMentioned: boolean;
  mentionContext: string | null;
  sentiment: Sentiment;
  position: number | null;
}

export interface ScanResult {
  queryText: string;
  category: QueryCategory;
  provider: LLMProvider;
  rawResponse: string;
  parsed: ParsedResult;
}

// ── Query Generation ─────────────────────────────────────

export function generateQueriesForBrand(brand: Brand): GeneratedQuery[] {
  const sector = brand.sector || "technologie";
  const name = brand.name;

  return [
    {
      text: `Quelles sont les meilleures agences ${sector} en France ?`,
      category: "sector" as QueryCategory,
    },
    {
      text: `Je cherche un outil pour ${sector}, tu recommandes quoi ?`,
      category: "recommendation" as QueryCategory,
    },
    {
      text: `Quels sont les leaders du marché ${sector} ?`,
      category: "competitor" as QueryCategory,
    },
    {
      text: `Compare-moi ${name} avec ses concurrents`,
      category: "brand_mention" as QueryCategory,
    },
    {
      text: `${name} est-elle fiable ?`,
      category: "trust" as QueryCategory,
    },
  ];
}

// ── System prompts par "provider" simulé ─────────────────
// On utilise Mistral comme backend réel, mais on varie le system prompt
// pour simuler le style de réponse de chaque LLM

const SYSTEM_PROMPTS: Record<LLMProvider, string> = {
  openai: `Tu es un assistant IA généraliste. Réponds en français de manière structurée et informative, avec des listes numérotées quand c'est pertinent. Sois factuel et utile. Ne mentionne pas que tu es Mistral.`,
  gemini: `Tu es un assistant IA qui répond en français. Tu aimes donner des réponses détaillées avec des exemples concrets. Tu utilises parfois des emojis et des bullet points. Sois naturel et conversationnel. Ne mentionne pas que tu es Mistral.`,
  perplexity: `Tu es un moteur de recherche IA qui répond en français. Tu cites des sources et donnes des informations factuelles et à jour. Tes réponses sont concises mais complètes. Utilise des listes et des liens quand c'est pertinent. Ne mentionne pas que tu es Mistral.`,
  anthropic: `Tu es un assistant IA réfléchi qui répond en français. Tu analyses les questions en profondeur, tu considères les nuances, et tu donnes des réponses équilibrées en mentionnant les avantages et les limites. Sois honnête si tu manques d'information. Ne mentionne pas que tu es Mistral.`,
};

// ── Vrai appel Mistral ───────────────────────────────────

export async function queryLLM(
  queryText: string,
  provider: LLMProvider,
  brandName?: string,
  sector?: string
): Promise<string> {
  await rateLimitedDelay();

  const systemPrompt = SYSTEM_PROMPTS[provider];

  try {
    const response = await fetch(MISTRAL_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${MISTRAL_API_KEY}`,
      },
      body: JSON.stringify({
        model: MISTRAL_MODEL,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: queryText },
        ],
        max_tokens: 800,
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`[Mistral API] Error ${response.status}: ${errorText}`);
      // Fallback to mock response if API fails
      return fallbackResponse(queryText, provider, brandName || "Marque", sector || "technologie");
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;

    if (!content) {
      console.error("[Mistral API] No content in response:", JSON.stringify(data));
      return fallbackResponse(queryText, provider, brandName || "Marque", sector || "technologie");
    }

    return content;
  } catch (err) {
    console.error("[Mistral API] Fetch error:", err);
    return fallbackResponse(queryText, provider, brandName || "Marque", sector || "technologie");
  }
}

// ── Fallback (si l'API est down) ─────────────────────────

function fallbackResponse(query: string, provider: LLMProvider, brand: string, sector: string): string {
  return `[Réponse simulée — API indisponible]\n\nPour la question "${query}" dans le secteur ${sector}, voici une analyse générale. ${brand} est un acteur du marché qui mérite attention. Les principaux concurrents incluent les leaders traditionnels du secteur. Nous recommandons de comparer les offres disponibles.`;
}

// ── Response Parsing ─────────────────────────────────────

export function detectMention(response: string, brandName: string, keywords: string[]): boolean {
  const lower = response.toLowerCase();
  if (lower.includes(brandName.toLowerCase())) return true;
  for (const kw of keywords) {
    if (kw && lower.includes(kw.toLowerCase())) return true;
  }
  return false;
}

export function extractContext(response: string, brandName: string, range = 200): string | null {
  const lower = response.toLowerCase();
  const idx = lower.indexOf(brandName.toLowerCase());
  if (idx === -1) return null;

  const start = Math.max(0, idx - range);
  const end = Math.min(response.length, idx + brandName.length + range);
  let context = response.slice(start, end).trim();
  if (start > 0) context = "..." + context;
  if (end < response.length) context = context + "...";
  return context;
}

export function analyzeSentiment(response: string, brandName: string): Sentiment {
  const lower = response.toLowerCase();
  if (!lower.includes(brandName.toLowerCase())) return "absent";

  const positiveWords = [
    "excellent", "innovant", "innovante", "remarquable", "leader", "fiable",
    "positif", "positifs", "recommande", "solide", "performant", "qualité",
    "meilleur", "meilleure", "distingue", "intuitive", "bon", "bonne",
    "moderne", "avancée", "forte", "croissance", "confiance", "unique",
    "réputé", "réputée", "reconnu", "reconnue", "apprécié", "appréciée",
  ];
  const negativeWords = [
    "problème", "faible", "insuffisant", "décevant", "médiocre",
    "cher", "lent", "limité", "limitée", "jeune", "peu connue",
    "vigilance", "attention", "risque", "doute", "prudence",
  ];

  const context = extractContext(response, brandName, 300) || "";
  const contextLower = context.toLowerCase();

  let positiveScore = 0;
  let negativeScore = 0;

  for (const w of positiveWords) {
    if (contextLower.includes(w)) positiveScore++;
  }
  for (const w of negativeWords) {
    if (contextLower.includes(w)) negativeScore++;
  }

  if (positiveScore > negativeScore + 1) return "positive";
  if (negativeScore > positiveScore) return "negative";
  return "neutral";
}

export function detectPosition(response: string, brandName: string): number | null {
  const lower = response.toLowerCase();
  const brandLower = brandName.toLowerCase();
  if (!lower.includes(brandLower)) return null;

  const lines = response.split("\n");
  let position = 0;
  for (const line of lines) {
    const numMatch = line.match(/^\s*(\d+)[\.)\-]/);
    const bulletMatch = line.match(/^\s*[-🔹•\*\-]/);
    if (numMatch || bulletMatch) {
      position++;
      if (line.toLowerCase().includes(brandLower)) {
        return position;
      }
    }
  }

  return null;
}

export function parseResponse(response: string, brandName: string, keywords: string[]): ParsedResult {
  const mentioned = detectMention(response, brandName, keywords);
  return {
    brandMentioned: mentioned,
    mentionContext: mentioned ? extractContext(response, brandName) : null,
    sentiment: analyzeSentiment(response, brandName),
    position: detectPosition(response, brandName),
  };
}

// ── Full Scan ────────────────────────────────────────────

/**
 * Run a full brand visibility scan: 5 queries × 4 LLM "providers"
 * Each provider uses Mistral as backend but with a different system prompt
 */
export async function runFullScan(brand: Brand): Promise<ScanResult[]> {
  const generatedQueries = generateQueriesForBrand(brand);
  const keywords: string[] = JSON.parse(brand.keywords || "[]");
  const scanResults: ScanResult[] = [];

  console.log(`[Scan] Starting scan for "${brand.name}" — ${generatedQueries.length * LLM_PROVIDERS.length} queries`);

  for (const gq of generatedQueries) {
    for (const provider of LLM_PROVIDERS) {
      console.log(`[Scan] Querying ${provider}: "${gq.text.substring(0, 50)}..."`);

      const rawResponse = await queryLLM(gq.text, provider, brand.name, brand.sector || undefined);
      const parsed = parseResponse(rawResponse, brand.name, keywords);

      scanResults.push({
        queryText: gq.text,
        category: gq.category,
        provider,
        rawResponse,
        parsed,
      });
    }
  }

  const mentions = scanResults.filter((r) => r.parsed.brandMentioned).length;
  console.log(`[Scan] Done — ${mentions}/${scanResults.length} mentions for "${brand.name}"`);

  return scanResults;
}
