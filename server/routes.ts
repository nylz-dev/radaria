import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import session from "express-session";
import createMemoryStore from "memorystore";
import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import { storage } from "./storage";
import { seedDatabase, hashPassword, verifyPassword } from "./seed";
import { insertBrandSchema, insertUserSchema, insertOutreachSchema, PLANS, LLM_PROVIDERS } from "@shared/schema";
import { runFullScan, generateQueriesForBrand, parseResponse, queryLLM } from "./llm-engine";

// ── Auth Middleware ───────────────────────────────────────

function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (req.isAuthenticated && req.isAuthenticated()) {
    return next();
  }
  return res.status(401).json({ message: "Not authenticated" });
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // ── Session setup ────────────────────────────────────
  const MemoryStore = createMemoryStore(session);

  app.use(
    session({
      secret: "radaria-secret-key-2026",
      resave: false,
      saveUninitialized: false,
      store: new MemoryStore({ checkPeriod: 86400000 }),
      cookie: { maxAge: 24 * 60 * 60 * 1000 }, // 24 hours
    })
  );

  // ── Passport setup ───────────────────────────────────
  app.use(passport.initialize());
  app.use(passport.session());

  passport.use(
    new LocalStrategy(async (username, password, done) => {
      try {
        const user = await storage.getUserByUsername(username);
        if (!user) {
          return done(null, false, { message: "Utilisateur introuvable" });
        }
        if (!verifyPassword(password, user.password)) {
          return done(null, false, { message: "Mot de passe incorrect" });
        }
        return done(null, user);
      } catch (err) {
        return done(err);
      }
    })
  );

  passport.serializeUser((user: any, done) => {
    done(null, user.id);
  });

  passport.deserializeUser(async (id: number, done) => {
    try {
      const user = await storage.getUser(id);
      done(null, user || null);
    } catch (err) {
      done(err);
    }
  });

  // ── Seed database ────────────────────────────────────
  await seedDatabase();

  // ══════════════════════════════════════════════════════
  // AUTH ROUTES
  // ══════════════════════════════════════════════════════

  app.post("/api/auth/register", async (req: Request, res: Response) => {
    try {
      const parsed = insertUserSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Données invalides", errors: parsed.error.flatten() });
      }

      const existing = await storage.getUserByUsername(parsed.data.username);
      if (existing) {
        return res.status(409).json({ message: "Ce nom d'utilisateur existe déjà" });
      }

      const user = await storage.createUser({
        ...parsed.data,
        password: hashPassword(parsed.data.password),
      });

      req.login(user, (err) => {
        if (err) return res.status(500).json({ message: "Erreur lors de la connexion" });
        const { password, ...safeUser } = user;
        return res.status(201).json(safeUser);
      });
    } catch (error: any) {
      return res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/auth/login", (req: Request, res: Response, next: NextFunction) => {
    passport.authenticate("local", (err: any, user: any, info: any) => {
      if (err) return next(err);
      if (!user) return res.status(401).json({ message: info?.message || "Identifiants incorrects" });

      req.login(user, (loginErr) => {
        if (loginErr) return next(loginErr);
        const { password, ...safeUser } = user;
        return res.json(safeUser);
      });
    })(req, res, next);
  });

  app.get("/api/auth/me", (req: Request, res: Response) => {
    if (!req.isAuthenticated || !req.isAuthenticated()) {
      return res.status(401).json({ message: "Not authenticated" });
    }
    const user = req.user as any;
    const { password, ...safeUser } = user;
    return res.json(safeUser);
  });

  app.post("/api/auth/logout", (req: Request, res: Response) => {
    req.logout((err) => {
      if (err) return res.status(500).json({ message: "Erreur lors de la déconnexion" });
      return res.json({ message: "Déconnecté" });
    });
  });

  // ══════════════════════════════════════════════════════
  // BRAND ROUTES
  // ══════════════════════════════════════════════════════

  app.get("/api/brands", requireAuth, async (req: Request, res: Response) => {
    const user = req.user as any;
    const userBrands = await storage.getBrandsByUser(user.id);
    return res.json(userBrands);
  });

  app.get("/api/brands/:id", requireAuth, async (req: Request, res: Response) => {
    const brand = await storage.getBrand(parseInt(req.params.id));
    if (!brand) return res.status(404).json({ message: "Marque introuvable" });

    const user = req.user as any;
    if (brand.user_id !== user.id) return res.status(403).json({ message: "Accès refusé" });

    return res.json(brand);
  });

  app.post("/api/brands", requireAuth, async (req: Request, res: Response) => {
    const parsed = insertBrandSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: "Données invalides", errors: parsed.error.flatten() });
    }

    const user = req.user as any;
    const brand = await storage.createBrand(user.id, parsed.data);
    return res.status(201).json(brand);
  });

  app.put("/api/brands/:id", requireAuth, async (req: Request, res: Response) => {
    const brand = await storage.getBrand(parseInt(req.params.id));
    if (!brand) return res.status(404).json({ message: "Marque introuvable" });

    const user = req.user as any;
    if (brand.user_id !== user.id) return res.status(403).json({ message: "Accès refusé" });

    const updated = await storage.updateBrand(brand.id, req.body);
    return res.json(updated);
  });

  app.delete("/api/brands/:id", requireAuth, async (req: Request, res: Response) => {
    const brand = await storage.getBrand(parseInt(req.params.id));
    if (!brand) return res.status(404).json({ message: "Marque introuvable" });

    const user = req.user as any;
    if (brand.user_id !== user.id) return res.status(403).json({ message: "Accès refusé" });

    await storage.deleteBrand(brand.id);
    return res.json({ message: "Marque supprimée" });
  });

  // ══════════════════════════════════════════════════════
  // DASHBOARD DATA
  // ══════════════════════════════════════════════════════

  app.get("/api/brands/:id/dashboard", requireAuth, async (req: Request, res: Response) => {
    const brand = await storage.getBrand(parseInt(req.params.id));
    if (!brand) return res.status(404).json({ message: "Marque introuvable" });

    const user = req.user as any;
    if (brand.user_id !== user.id) return res.status(403).json({ message: "Accès refusé" });

    // Get recent scores (last 7 days)
    const scores = await storage.getDailyScores(brand.id, 7);
    const recentResults = await storage.getRecentResults(brand.id, 50);

    // Calculate aggregated presence score (average of last 7 days)
    const avgPresence = scores.length > 0
      ? Math.round(scores.reduce((sum, s) => sum + (s.presence_score || 0), 0) / scores.length)
      : 0;

    // Calculate breakdown by LLM
    const latestScore = scores.length > 0 ? scores[scores.length - 1] : null;
    const llmBreakdown = {
      openai: latestScore?.openai_score || 0,
      gemini: latestScore?.gemini_score || 0,
      perplexity: latestScore?.perplexity_score || 0,
      anthropic: latestScore?.anthropic_score || 0,
    };

    // Calculate trend (compare last 7 to previous 7)
    const olderScores = await storage.getDailyScores(brand.id, 14);
    const first7 = olderScores.slice(0, Math.max(0, olderScores.length - 7));
    const avgOlder = first7.length > 0
      ? first7.reduce((sum, s) => sum + (s.presence_score || 0), 0) / first7.length
      : avgPresence;
    const trend = Math.round(avgPresence - avgOlder);

    // Sentiment distribution from recent results
    const sentimentCounts = { positive: 0, neutral: 0, negative: 0, absent: 0 };
    for (const r of recentResults) {
      const s = (r.sentiment || "absent") as keyof typeof sentimentCounts;
      if (sentimentCounts[s] !== undefined) sentimentCounts[s]++;
    }

    // Recent mentions (only results where brand was mentioned)
    const recentMentions = recentResults
      .filter(r => r.brand_mentioned === 1)
      .slice(0, 10)
      .map(r => ({
        id: r.id,
        llmProvider: r.llm_provider,
        sentiment: r.sentiment,
        position: r.position,
        mentionContext: r.mention_context,
        checkedAt: r.checked_at,
      }));

    return res.json({
      presenceScore: avgPresence,
      trend,
      llmBreakdown,
      sentimentDistribution: sentimentCounts,
      recentMentions,
      totalResults: recentResults.length,
      totalMentions: recentResults.filter(r => r.brand_mentioned === 1).length,
    });
  });

  app.get("/api/brands/:id/scores", requireAuth, async (req: Request, res: Response) => {
    const brand = await storage.getBrand(parseInt(req.params.id));
    if (!brand) return res.status(404).json({ message: "Marque introuvable" });

    const user = req.user as any;
    if (brand.user_id !== user.id) return res.status(403).json({ message: "Accès refusé" });

    const days = parseInt(req.query.days as string) || 30;
    const scores = await storage.getDailyScores(brand.id, days);
    return res.json(scores);
  });

  app.get("/api/brands/:id/results", requireAuth, async (req: Request, res: Response) => {
    const brand = await storage.getBrand(parseInt(req.params.id));
    if (!brand) return res.status(404).json({ message: "Marque introuvable" });

    const user = req.user as any;
    if (brand.user_id !== user.id) return res.status(403).json({ message: "Accès refusé" });

    let allResults = await storage.getResultsByBrand(brand.id);

    // Filter by LLM provider if specified
    const llm = req.query.llm as string;
    if (llm && LLM_PROVIDERS.includes(llm as any)) {
      allResults = allResults.filter(r => r.llm_provider === llm);
    }

    // Apply limit
    const limit = parseInt(req.query.limit as string) || 50;
    return res.json(allResults.slice(0, limit));
  });

  app.get("/api/brands/:id/results/recent", requireAuth, async (req: Request, res: Response) => {
    const brand = await storage.getBrand(parseInt(req.params.id));
    if (!brand) return res.status(404).json({ message: "Marque introuvable" });

    const user = req.user as any;
    if (brand.user_id !== user.id) return res.status(403).json({ message: "Accès refusé" });

    const limit = parseInt(req.query.limit as string) || 20;
    const recent = await storage.getRecentResults(brand.id, limit);

    // Only return results that have mentions
    const withMentions = recent.filter(r => r.brand_mentioned === 1);
    return res.json(withMentions);
  });

  // ══════════════════════════════════════════════════════
  // QUERY ENGINE / SCAN
  // ══════════════════════════════════════════════════════

  app.post("/api/brands/:id/scan", requireAuth, async (req: Request, res: Response) => {
    const brand = await storage.getBrand(parseInt(req.params.id));
    if (!brand) return res.status(404).json({ message: "Marque introuvable" });

    const user = req.user as any;
    if (brand.user_id !== user.id) return res.status(403).json({ message: "Accès refusé" });

    try {
      // Run full scan
      const scanResults = await runFullScan(brand);

      // Save queries and results
      const savedResults = [];

      for (const sr of scanResults) {
        // Find or create the query record
        let queryRecord = (await storage.getQueriesByBrand(brand.id))
          .find(q => q.query_text === sr.queryText);

        if (!queryRecord) {
          queryRecord = await storage.createQuery({
            brand_id: brand.id,
            query_text: sr.queryText,
            category: sr.category,
          });
        }

        // Save result
        const result = await storage.createResult({
          query_id: queryRecord.id,
          brand_id: brand.id,
          llm_provider: sr.provider,
          raw_response: sr.rawResponse,
          brand_mentioned: sr.parsed.brandMentioned ? 1 : 0,
          mention_context: sr.parsed.mentionContext,
          sentiment: sr.parsed.sentiment,
          position: sr.parsed.position,
        });
        savedResults.push(result);
      }

      // Calculate and save daily score
      const today = new Date().toISOString().split("T")[0];
      const totalQueries = savedResults.length;
      const totalMentions = savedResults.filter(r => r.brand_mentioned === 1).length;
      const presenceScore = totalQueries > 0 ? Math.round((totalMentions / totalQueries) * 100) : 0;

      const providerScore = (p: string) => {
        const provResults = savedResults.filter(r => r.llm_provider === p);
        const provMentions = provResults.filter(r => r.brand_mentioned === 1).length;
        return provResults.length > 0 ? Math.round((provMentions / provResults.length) * 100) : 0;
      };

      await storage.upsertDailyScore({
        brand_id: brand.id,
        date: today,
        presence_score: presenceScore,
        openai_score: providerScore("openai"),
        gemini_score: providerScore("gemini"),
        perplexity_score: providerScore("perplexity"),
        anthropic_score: providerScore("anthropic"),
        total_queries: totalQueries,
        total_mentions: totalMentions,
      });

      return res.json({
        message: "Scan terminé",
        totalQueries,
        totalMentions,
        presenceScore,
        results: savedResults.length,
      });
    } catch (error: any) {
      return res.status(500).json({ message: "Erreur lors du scan", error: error.message });
    }
  });

  // ══════════════════════════════════════════════════════
  // REPORTS
  // ══════════════════════════════════════════════════════

  app.get("/api/brands/:id/reports", requireAuth, async (req: Request, res: Response) => {
    const brand = await storage.getBrand(parseInt(req.params.id));
    if (!brand) return res.status(404).json({ message: "Marque introuvable" });

    const user = req.user as any;
    if (brand.user_id !== user.id) return res.status(403).json({ message: "Accès refusé" });

    const reports = await storage.getReportsByBrand(brand.id);
    return res.json(reports);
  });

  app.get("/api/reports/:id", requireAuth, async (req: Request, res: Response) => {
    // Get all reports for the user's brands to find this one
    const user = req.user as any;
    const userBrands = await storage.getBrandsByUser(user.id);
    const reportId = parseInt(req.params.id);

    for (const brand of userBrands) {
      const brandReports = await storage.getReportsByBrand(brand.id);
      const report = brandReports.find(r => r.id === reportId);
      if (report) return res.json(report);
    }

    return res.status(404).json({ message: "Rapport introuvable" });
  });

  // ══════════════════════════════════════════════════════
  // OUTREACH
  // ══════════════════════════════════════════════════════

  app.get("/api/outreach", requireAuth, async (_req: Request, res: Response) => {
    const campaigns = await storage.getOutreachCampaigns();
    return res.json(campaigns);
  });

  app.post("/api/outreach/generate", requireAuth, async (req: Request, res: Response) => {
    const parsed = insertOutreachSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: "Données invalides", errors: parsed.error.flatten() });
    }

    try {
      const { target_domain, brand_name, target_name } = parsed.data;

      // Simulate a scan for the target brand
      const mockBrand = {
        id: 0,
        user_id: 0,
        name: brand_name,
        domain: target_domain,
        sector: "général",
        keywords: "[]",
        competitors: "[]",
        created_at: new Date().toISOString(),
      };

      const scanResults = await runFullScan(mockBrand);
      const totalMentions = scanResults.filter(r => r.parsed.brandMentioned).length;
      const presenceScore = Math.round((totalMentions / scanResults.length) * 100);

      // Generate email template
      const emailTemplate = `Bonjour ${target_name || ""},

Je suis tombé sur votre site ${target_domain} et j'ai effectué une analyse de votre visibilité sur les principaux assistants IA (ChatGPT, Gemini, Perplexity, Claude).

Résultat : votre marque "${brand_name}" n'apparaît que dans ${presenceScore}% des réponses pertinentes.

Avec l'explosion de l'usage des LLMs pour la recherche d'information (42% des internautes en 2026), ne pas être visible dans ces réponses est un manque à gagner considérable.

Je peux vous montrer exactement :
- Quand et comment votre marque est mentionnée (ou pas)
- Comment vos concurrents se positionnent
- Les actions concrètes pour améliorer votre visibilité

Seriez-vous disponible pour un call de 15min cette semaine ?

Cordialement,
L'équipe RadarIA`;

      const reportData = {
        presenceScore,
        totalQueries: scanResults.length,
        totalMentions,
        sentimentBreakdown: {
          positive: scanResults.filter(r => r.parsed.sentiment === "positive").length,
          neutral: scanResults.filter(r => r.parsed.sentiment === "neutral").length,
          negative: scanResults.filter(r => r.parsed.sentiment === "negative").length,
          absent: scanResults.filter(r => r.parsed.sentiment === "absent").length,
        },
        topProviders: LLM_PROVIDERS.map(p => ({
          provider: p,
          mentions: scanResults.filter(r => r.provider === p && r.parsed.brandMentioned).length,
          total: scanResults.filter(r => r.provider === p).length,
        })),
      };

      // Save the outreach campaign
      const campaign = await storage.createOutreach(parsed.data);
      const updated = await storage.updateOutreach(campaign.id, {
        presence_score: presenceScore,
        report_data: JSON.stringify(reportData),
        email_template: emailTemplate,
        status: "generated",
      });

      return res.status(201).json(updated);
    } catch (error: any) {
      return res.status(500).json({ message: "Erreur lors de la génération", error: error.message });
    }
  });

  // ══════════════════════════════════════════════════════
  // PLANS
  // ══════════════════════════════════════════════════════

  app.get("/api/plans", (_req: Request, res: Response) => {
    return res.json(PLANS);
  });

  return httpServer;
}
