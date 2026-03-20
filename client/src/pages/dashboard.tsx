import { useQuery } from "@tanstack/react-query";
import { DashboardLayout } from "@/components/dashboard-layout";
import { LLMBadge, SentimentBadge, ScoreRing, PositionBadge, LLMIcon, getLLMLabel } from "@/components/shared";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  PieChart,
  Pie,
} from "recharts";
import { TrendingUp, TrendingDown, Eye, Search, MessageSquare } from "lucide-react";
import type { Brand, DailyScore, LLMProvider } from "@shared/schema";

type DashboardData = {
  presenceScore: number;
  trend: number;
  llmBreakdown: Record<string, number>;
  sentimentDistribution: Record<string, number>;
  recentMentions: Array<{
    id: number;
    llmProvider: string;
    sentiment: string;
    position: number | null;
    mentionContext: string | null;
    checkedAt: string | null;
  }>;
  totalResults: number;
  totalMentions: number;
};

const BAR_COLORS = [
  "hsl(var(--chart-1))",
  "hsl(var(--chart-5))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
];

const SENTIMENT_COLORS: Record<string, string> = {
  positive: "hsl(160, 60%, 40%)",
  neutral: "hsl(240, 6%, 58%)",
  negative: "hsl(0, 72%, 50%)",
  absent: "hsl(240, 6%, 80%)",
};

export default function DashboardPage() {
  const { data: brands, isLoading: brandsLoading } = useQuery<Brand[]>({
    queryKey: ["/api/brands"],
  });

  const brandId = brands?.[0]?.id;

  const { data: dashboard, isLoading: dashLoading } = useQuery<DashboardData>({
    queryKey: ["/api/brands", brandId, "dashboard"],
    enabled: !!brandId,
  });

  const { data: scores, isLoading: scoresLoading } = useQuery<DailyScore[]>({
    queryKey: ["/api/brands", brandId, "scores?days=30"],
    enabled: !!brandId,
  });

  const { data: recentResults, isLoading: recentLoading } = useQuery<any[]>({
    queryKey: ["/api/brands", brandId, "results", "recent?limit=20"],
    enabled: !!brandId,
  });

  const isLoading = brandsLoading || dashLoading;

  if (brandsLoading) {
    return (
      <DashboardLayout title="Tableau de bord">
        <DashboardSkeleton />
      </DashboardLayout>
    );
  }

  if (!brands || brands.length === 0) {
    return (
      <DashboardLayout title="Tableau de bord">
        <EmptyDashboard />
      </DashboardLayout>
    );
  }

  const chartData = (scores || []).map((s) => ({
    date: s.date,
    score: Math.round(s.presence_score || 0),
  }));

  const llmBarData = dashboard
    ? (["openai", "gemini", "perplexity", "anthropic"] as const).map((p, i) => ({
        provider: getLLMLabel(p),
        key: p,
        score: Math.round(dashboard.llmBreakdown[p] || 0),
        fill: BAR_COLORS[i],
      }))
    : [];

  const sentimentPieData = dashboard
    ? Object.entries(dashboard.sentimentDistribution)
        .filter(([, v]) => v > 0)
        .map(([k, v]) => ({
          name: k === "positive" ? "Positif" : k === "neutral" ? "Neutre" : k === "negative" ? "Négatif" : "Absent",
          value: v,
          fill: SENTIMENT_COLORS[k],
        }))
    : [];

  const mentions = dashboard?.recentMentions || recentResults || [];

  return (
    <DashboardLayout title={`Tableau de bord — ${brands[0].name}`}>
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {/* Presence Score */}
        <Card className="bg-primary text-primary-foreground" data-testid="kpi-presence">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium opacity-80">Presence Score</p>
                <p className="text-3xl font-bold mt-1">
                  {isLoading ? "—" : `${dashboard?.presenceScore || 0}%`}
                </p>
                {dashboard && (
                  <div className="flex items-center gap-1 mt-1 text-sm opacity-90">
                    {dashboard.trend >= 0 ? (
                      <TrendingUp className="h-3.5 w-3.5" />
                    ) : (
                      <TrendingDown className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {dashboard.trend >= 0 ? "+" : ""}
                      {dashboard.trend}% vs sem. précédente
                    </span>
                  </div>
                )}
              </div>
              <Eye className="h-8 w-8 opacity-30" />
            </div>
          </CardContent>
        </Card>

        {/* Mentions */}
        <Card data-testid="kpi-mentions">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Mentions</p>
                <p className="text-3xl font-bold mt-1">
                  {isLoading ? "—" : (dashboard?.totalMentions || 0)}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  sur {dashboard?.totalResults || 0} résultats
                </p>
              </div>
              <MessageSquare className="h-8 w-8 text-muted-foreground/30" />
            </div>
          </CardContent>
        </Card>

        {/* Requêtes analysées */}
        <Card data-testid="kpi-queries">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Requêtes analysées</p>
                <p className="text-3xl font-bold mt-1">
                  {isLoading ? "—" : (dashboard?.totalResults || 0)}
                </p>
                <p className="text-xs text-muted-foreground mt-1">cette période</p>
              </div>
              <Search className="h-8 w-8 text-muted-foreground/30" />
            </div>
          </CardContent>
        </Card>

        {/* Sentiment moyen */}
        <Card data-testid="kpi-sentiment">
          <CardContent className="p-4">
            <p className="text-sm font-medium text-muted-foreground mb-2">Sentiment moyen</p>
            {isLoading || sentimentPieData.length === 0 ? (
              <p className="text-muted-foreground text-sm">Aucune donnée</p>
            ) : (
              <div className="flex items-center gap-3">
                <ResponsiveContainer width={60} height={60}>
                  <PieChart>
                    <Pie
                      data={sentimentPieData}
                      innerRadius={18}
                      outerRadius={28}
                      paddingAngle={2}
                      dataKey="value"
                      strokeWidth={0}
                    >
                      {sentimentPieData.map((entry, i) => (
                        <Cell key={i} fill={entry.fill} />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
                <div className="flex flex-col gap-0.5 text-xs">
                  {sentimentPieData.map((d) => (
                    <span key={d.name} className="flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full" style={{ background: d.fill }} />
                      {d.name}: {d.value}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
        {/* Score evolution chart */}
        <Card data-testid="chart-evolution">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Évolution du score (30j)</CardTitle>
          </CardHeader>
          <CardContent>
            {scoresLoading || !chartData.length ? (
              <div className="h-52 flex items-center justify-center text-sm text-muted-foreground">
                {scoresLoading ? <Skeleton className="h-full w-full" /> : "Aucune donnée disponible"}
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="scoreGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--chart-1))" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="hsl(var(--chart-1))" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis
                    dataKey="date"
                    tickFormatter={(d) => {
                      const parts = d.split("-");
                      return `${parts[2]}/${parts[1]}`;
                    }}
                    className="text-xs"
                    stroke="hsl(var(--muted-foreground))"
                    fontSize={11}
                  />
                  <YAxis
                    domain={[0, 100]}
                    className="text-xs"
                    stroke="hsl(var(--muted-foreground))"
                    fontSize={11}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                    formatter={(v: number) => [`${v}%`, "Score"]}
                  />
                  <Area
                    type="monotone"
                    dataKey="score"
                    stroke="hsl(var(--chart-1))"
                    fill="url(#scoreGradient)"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* LLM Breakdown */}
        <Card data-testid="chart-llm-breakdown">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Breakdown par LLM</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading || !llmBarData.length ? (
              <div className="h-52 flex items-center justify-center text-sm text-muted-foreground">
                {isLoading ? <Skeleton className="h-full w-full" /> : "Aucune donnée"}
              </div>
            ) : (
              <div className="space-y-3 pt-2">
                {llmBarData.map((item) => (
                  <div key={item.key} className="flex items-center gap-3">
                    <LLMIcon provider={item.key as LLMProvider} size={24} />
                    <div className="flex-1">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-medium">{item.provider}</span>
                        <span className="text-xs font-bold">{item.score}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-muted overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-700"
                          style={{
                            width: `${item.score}%`,
                            backgroundColor: item.fill,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Mentions */}
      <Card data-testid="recent-mentions">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">Dernières mentions</CardTitle>
        </CardHeader>
        <CardContent>
          {recentLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : !mentions.length ? (
            <p className="text-sm text-muted-foreground py-6 text-center">
              Aucune mention récente. Lancez un scan pour commencer.
            </p>
          ) : (
            <div className="space-y-2">
              {mentions.slice(0, 20).map((m: any, i: number) => (
                <div
                  key={m.id || i}
                  className="flex items-start gap-3 p-3 rounded-lg border bg-card/50 hover:bg-muted/30 transition-colors"
                  data-testid={`mention-row-${i}`}
                >
                  <LLMIcon provider={m.llmProvider as LLMProvider} size={28} />
                  <div className="flex-1 min-w-0">
                    {m.queryText && (
                      <p className="text-xs text-muted-foreground truncate mb-0.5">
                        {m.queryText}
                      </p>
                    )}
                    <p className="text-sm leading-relaxed line-clamp-2">
                      {m.mentionContext || "Contexte non disponible"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <SentimentBadge sentiment={m.sentiment} />
                    <PositionBadge position={m.position} />
                    {m.checkedAt && (
                      <span className="text-[10px] text-muted-foreground whitespace-nowrap">
                        {new Date(m.checkedAt).toLocaleDateString("fr-FR", {
                          day: "numeric",
                          month: "short",
                        })}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </DashboardLayout>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-28" />
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Skeleton className="h-72" />
        <Skeleton className="h-72" />
      </div>
      <Skeleton className="h-64" />
    </div>
  );
}

function EmptyDashboard() {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <Eye className="h-12 w-12 text-muted-foreground/40 mb-4" />
      <h2 className="text-lg font-semibold mb-2">Aucune marque ajoutée</h2>
      <p className="text-sm text-muted-foreground mb-4 max-w-sm">
        Ajoutez votre première marque pour commencer le suivi de votre visibilité dans les LLMs.
      </p>
      <a href="/#/brands" className="text-primary hover:underline text-sm font-medium" data-testid="link-add-brand">
        Ajouter une marque →
      </a>
    </div>
  );
}
