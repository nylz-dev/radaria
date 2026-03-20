import { useQuery } from "@tanstack/react-query";
import { useParams } from "wouter";
import { DashboardLayout } from "@/components/dashboard-layout";
import { LLMBadge, SentimentBadge, PositionBadge, getLLMLabel } from "@/components/shared";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Check, X, Eye, MessageSquare, BarChart3 } from "lucide-react";
import type { Brand, Result, LLMProvider } from "@shared/schema";

export default function LLMDetailPage() {
  const params = useParams<{ id: string; provider: string }>();
  const brandId = Number(params.id);
  const provider = params.provider as LLMProvider;

  const { data: brand } = useQuery<Brand>({
    queryKey: ["/api/brands", brandId],
    enabled: !!brandId,
  });

  const { data: results, isLoading } = useQuery<Result[]>({
    queryKey: ["/api/brands", brandId, `results?llm=${provider}&limit=100`],
    enabled: !!brandId && !!provider,
  });

  const label = getLLMLabel(provider);
  const allResults = results || [];
  const mentioned = allResults.filter((r) => r.brand_mentioned === 1);
  const mentionRate = allResults.length > 0 ? Math.round((mentioned.length / allResults.length) * 100) : 0;

  const sentimentCounts = { positive: 0, neutral: 0, negative: 0, absent: 0 };
  for (const r of allResults) {
    const s = r.sentiment as keyof typeof sentimentCounts;
    if (sentimentCounts[s] !== undefined) sentimentCounts[s]++;
  }
  const dominantSentiment = Object.entries(sentimentCounts).reduce((a, b) => b[1] > a[1] ? b : a, ["absent", 0] as [string, number]);

  const avgPosition = mentioned.length > 0
    ? Math.round(mentioned.reduce((sum, r) => sum + (r.position || 0), 0) / mentioned.length)
    : null;

  return (
    <DashboardLayout title={`${brand?.name || "Marque"} — ${label}`}>
      {/* Provider header */}
      <div className="flex items-center gap-3 mb-6">
        <LLMBadge provider={provider} />
        <span className="text-lg font-bold">{label}</span>
      </div>

      {/* Stats cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <Card data-testid="stat-mention-rate">
          <CardContent className="p-4 flex items-center gap-3">
            <Eye className="h-8 w-8 text-primary/40" />
            <div>
              <p className="text-xs text-muted-foreground">Taux de mention</p>
              <p className="text-2xl font-bold">{mentionRate}%</p>
              <p className="text-xs text-muted-foreground">{mentioned.length}/{allResults.length} résultats</p>
            </div>
          </CardContent>
        </Card>

        <Card data-testid="stat-avg-sentiment">
          <CardContent className="p-4 flex items-center gap-3">
            <MessageSquare className="h-8 w-8 text-primary/40" />
            <div>
              <p className="text-xs text-muted-foreground">Sentiment dominant</p>
              <p className="text-lg font-bold">
                {dominantSentiment[0] === "positive" ? "Positif" :
                 dominantSentiment[0] === "negative" ? "Négatif" :
                 dominantSentiment[0] === "neutral" ? "Neutre" : "Absent"}
              </p>
              <div className="flex gap-1.5 mt-1">
                <span className="text-[10px] text-emerald-600">+{sentimentCounts.positive}</span>
                <span className="text-[10px] text-gray-500">~{sentimentCounts.neutral}</span>
                <span className="text-[10px] text-red-500">−{sentimentCounts.negative}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card data-testid="stat-avg-position">
          <CardContent className="p-4 flex items-center gap-3">
            <BarChart3 className="h-8 w-8 text-primary/40" />
            <div>
              <p className="text-xs text-muted-foreground">Position moyenne</p>
              <p className="text-2xl font-bold">{avgPosition !== null ? `#${avgPosition}` : "—"}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Results table */}
      <Card data-testid="llm-results-table">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">
            Résultats ({allResults.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : !allResults.length ? (
            <p className="text-sm text-muted-foreground py-8 text-center">
              Aucun résultat pour ce fournisseur. Lancez un scan.
            </p>
          ) : (
            <ScrollArea className="max-h-[600px]">
              <Accordion type="multiple" className="space-y-1">
                {allResults.map((result, i) => (
                  <AccordionItem key={result.id} value={String(result.id)} className="border rounded-lg px-3">
                    <AccordionTrigger className="py-3 hover:no-underline" data-testid={`result-row-${i}`}>
                      <div className="flex items-center gap-3 w-full mr-4">
                        {/* Mentioned icon */}
                        {result.brand_mentioned === 1 ? (
                          <Check className="h-4 w-4 text-emerald-500 shrink-0" />
                        ) : (
                          <X className="h-4 w-4 text-red-400 shrink-0" />
                        )}

                        {/* Context */}
                        <span className="text-sm text-left flex-1 line-clamp-1">
                          {result.mention_context || "Pas de contexte"}
                        </span>

                        {/* Badges */}
                        <div className="flex items-center gap-2 shrink-0">
                          <SentimentBadge sentiment={result.sentiment as any} />
                          <PositionBadge position={result.position} />
                          {result.checked_at && (
                            <span className="text-[10px] text-muted-foreground">
                              {new Date(result.checked_at).toLocaleDateString("fr-FR", {
                                day: "numeric",
                                month: "short",
                              })}
                            </span>
                          )}
                        </div>
                      </div>
                    </AccordionTrigger>
                    <AccordionContent>
                      <div className="bg-muted/30 rounded-md p-3 text-xs font-mono whitespace-pre-wrap max-h-48 overflow-y-auto">
                        {result.raw_response || "Réponse brute non disponible"}
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </ScrollArea>
          )}
        </CardContent>
      </Card>
    </DashboardLayout>
  );
}
