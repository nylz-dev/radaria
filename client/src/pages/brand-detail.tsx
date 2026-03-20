import { useQuery, useMutation } from "@tanstack/react-query";
import { useParams, Link } from "wouter";
import { DashboardLayout } from "@/components/dashboard-layout";
import { LLMBadge, SentimentBadge, ScoreRing, PositionBadge, LLMIcon, getLLMLabel } from "@/components/shared";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Loader2, Radar, ArrowRight, TrendingUp, TrendingDown } from "lucide-react";
import type { Brand, DailyScore, LLMProvider } from "@shared/schema";

const PROVIDERS: LLMProvider[] = ["openai", "gemini", "perplexity", "anthropic"];
const BAR_COLORS = [
  "hsl(var(--chart-1))",
  "hsl(var(--chart-5))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
];

type DashboardData = {
  presenceScore: number;
  trend: number;
  llmBreakdown: Record<string, number>;
  sentimentDistribution: Record<string, number>;
  recentMentions: any[];
  totalResults: number;
  totalMentions: number;
};

export default function BrandDetailPage() {
  const params = useParams<{ id: string }>();
  const brandId = Number(params.id);
  const { toast } = useToast();

  const { data: brand, isLoading: brandLoading } = useQuery<Brand>({
    queryKey: ["/api/brands", brandId],
    enabled: !!brandId,
  });

  const { data: dashboard, isLoading: dashLoading } = useQuery<DashboardData>({
    queryKey: ["/api/brands", brandId, "dashboard"],
    enabled: !!brandId,
  });

  const { data: scores } = useQuery<DailyScore[]>({
    queryKey: ["/api/brands", brandId, "scores?days=30"],
    enabled: !!brandId,
  });

  const { data: recentResults } = useQuery<any[]>({
    queryKey: ["/api/brands", brandId, "results", "recent?limit=20"],
    enabled: !!brandId,
  });

  const scanMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/brands/${brandId}/scan`);
      return await res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/brands", brandId] });
      toast({
        title: "Scan terminé",
        description: `${data.totalMentions} mentions trouvées sur ${data.totalQueries} requêtes. Score: ${data.presenceScore}%`,
      });
    },
    onError: (err: Error) => {
      toast({ title: "Erreur de scan", description: err.message, variant: "destructive" });
    },
  });

  if (brandLoading) {
    return (
      <DashboardLayout title="Chargement...">
        <div className="space-y-4">
          <Skeleton className="h-10 w-64" />
          <div className="grid grid-cols-2 gap-4">
            <Skeleton className="h-72" />
            <Skeleton className="h-72" />
          </div>
        </div>
      </DashboardLayout>
    );
  }

  if (!brand) {
    return (
      <DashboardLayout title="Marque introuvable">
        <p className="text-muted-foreground">Cette marque n'existe pas ou a été supprimée.</p>
      </DashboardLayout>
    );
  }

  const chartData = (scores || []).map((s) => ({
    date: s.date,
    score: Math.round(s.presence_score || 0),
  }));

  const mentions = dashboard?.recentMentions || recentResults || [];

  return (
    <DashboardLayout title={brand.name}>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-bold">{brand.name}</h2>
            {brand.sector && <Badge variant="secondary">{brand.sector}</Badge>}
          </div>
          {brand.domain && (
            <p className="text-sm text-muted-foreground mt-0.5">{brand.domain}</p>
          )}
        </div>
        <Button
          onClick={() => scanMutation.mutate()}
          disabled={scanMutation.isPending}
          data-testid="button-scan"
        >
          {scanMutation.isPending ? (
            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
          ) : (
            <Radar className="h-4 w-4 mr-2" />
          )}
          Lancer un scan
        </Button>
      </div>

      {/* KPI row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <Card className="bg-primary text-primary-foreground" data-testid="kpi-brand-presence">
          <CardContent className="p-4 flex items-center gap-4">
            <ScoreRing
              score={dashboard?.presenceScore || 0}
              size={64}
              strokeWidth={5}
              className="text-primary-foreground [&_circle:last-child]:stroke-white/80 [&_circle:first-child]:stroke-white/20"
            />
            <div>
              <p className="text-sm opacity-80">Presence Score</p>
              <p className="text-2xl font-bold">{dashboard?.presenceScore || 0}%</p>
              {dashboard && (
                <div className="flex items-center gap-1 text-xs opacity-80 mt-0.5">
                  {dashboard.trend >= 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                  {dashboard.trend >= 0 ? "+" : ""}{dashboard.trend}%
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <Card data-testid="kpi-brand-mentions">
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Mentions</p>
            <p className="text-2xl font-bold">{dashboard?.totalMentions || 0}</p>
          </CardContent>
        </Card>

        <Card data-testid="kpi-brand-results">
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Résultats totaux</p>
            <p className="text-2xl font-bold">{dashboard?.totalResults || 0}</p>
          </CardContent>
        </Card>

        <Card data-testid="kpi-brand-sentiment">
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Sentiment dominant</p>
            <p className="text-2xl font-bold">
              {dashboard
                ? (() => {
                    const sd = dashboard.sentimentDistribution;
                    const max = Object.entries(sd).reduce(
                      (a, b) => (b[1] > a[1] ? b : a),
                      ["absent", 0] as [string, number]
                    );
                    return max[0] === "positive" ? "Positif" : max[0] === "negative" ? "Négatif" : max[0] === "neutral" ? "Neutre" : "—";
                  })()
                : "—"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Score chart */}
      <Card className="mb-6" data-testid="chart-brand-evolution">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">Évolution du score (30j)</CardTitle>
        </CardHeader>
        <CardContent>
          {!chartData.length ? (
            <p className="text-sm text-muted-foreground py-12 text-center">
              Aucune donnée. Lancez un scan pour alimenter le graphique.
            </p>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="brandScoreGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(var(--chart-1))" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="hsl(var(--chart-1))" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis
                  dataKey="date"
                  tickFormatter={(d) => { const p = d.split("-"); return `${p[2]}/${p[1]}`; }}
                  stroke="hsl(var(--muted-foreground))"
                  fontSize={11}
                />
                <YAxis domain={[0, 100]} stroke="hsl(var(--muted-foreground))" fontSize={11} />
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
                  fill="url(#brandScoreGradient)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      {/* Per-LLM cards */}
      <div className="mb-6">
        <h3 className="text-sm font-semibold mb-3">Détail par LLM</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {PROVIDERS.map((p, i) => (
            <Link key={p} href={`/brands/${brandId}/llm/${p}`}>
              <Card className="cursor-pointer hover:border-primary/30 transition-colors" data-testid={`card-llm-${p}`}>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-3">
                    <LLMBadge provider={p} />
                    <ArrowRight className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <div className="flex items-end gap-2">
                    <span className="text-2xl font-bold">
                      {Math.round(dashboard?.llmBreakdown[p] || 0)}%
                    </span>
                    <span className="text-xs text-muted-foreground mb-1">présence</span>
                  </div>
                  <div className="mt-2 h-1.5 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.round(dashboard?.llmBreakdown[p] || 0)}%`,
                        backgroundColor: BAR_COLORS[i],
                      }}
                    />
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </div>

      {/* Recent mentions */}
      <Card data-testid="brand-recent-mentions">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">Dernières mentions</CardTitle>
        </CardHeader>
        <CardContent>
          {!mentions.length ? (
            <p className="text-sm text-muted-foreground py-8 text-center">
              Aucune mention récente.
            </p>
          ) : (
            <div className="space-y-2">
              {mentions.slice(0, 15).map((m: any, i: number) => (
                <div
                  key={m.id || i}
                  className="flex items-start gap-3 p-3 rounded-lg border bg-card/50"
                  data-testid={`brand-mention-${i}`}
                >
                  <LLMIcon provider={m.llmProvider as LLMProvider} size={24} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm line-clamp-2">
                      {m.mentionContext || "Contexte non disponible"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <SentimentBadge sentiment={m.sentiment} />
                    <PositionBadge position={m.position} />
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
