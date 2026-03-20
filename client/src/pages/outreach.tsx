import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { DashboardLayout } from "@/components/dashboard-layout";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { Mail, Loader2, Copy, Check, Globe, Send } from "lucide-react";
import type { OutreachCampaign } from "@shared/schema";

export default function OutreachPage() {
  const { toast } = useToast();
  const [targetDomain, setTargetDomain] = useState("");
  const [targetName, setTargetName] = useState("");
  const [brandName, setBrandName] = useState("");
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const { data: campaigns, isLoading } = useQuery<OutreachCampaign[]>({
    queryKey: ["/api/outreach"],
  });

  const generateMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/outreach/generate", {
        target_domain: targetDomain,
        target_name: targetName || undefined,
        brand_name: brandName,
      });
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/outreach"] });
      toast({ title: "Rapport généré", description: "L'analyse outreach est terminée." });
      setTargetDomain("");
      setTargetName("");
      setBrandName("");
    },
    onError: (err: Error) => {
      toast({ title: "Erreur", description: err.message, variant: "destructive" });
    },
  });

  const copyEmail = (id: number, text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
      toast({ title: "Email copié dans le presse-papier" });
    });
  };

  const statusConfig: Record<string, { label: string; className: string }> = {
    pending: { label: "En attente", className: "bg-yellow-500/10 text-yellow-700 dark:text-yellow-400" },
    generated: { label: "Généré", className: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400" },
    sent: { label: "Envoyé", className: "bg-blue-500/10 text-blue-700 dark:text-blue-400" },
  };

  return (
    <DashboardLayout title="Outreach">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Form */}
        <Card className="lg:col-span-1" data-testid="outreach-form">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Send className="h-4 w-4" />
              Générer un rapport
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                generateMutation.mutate();
              }}
              className="space-y-4"
            >
              <div className="space-y-2">
                <Label htmlFor="target-domain">Domaine cible</Label>
                <Input
                  id="target-domain"
                  data-testid="input-target-domain"
                  value={targetDomain}
                  onChange={(e) => setTargetDomain(e.target.value)}
                  placeholder="example.com"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="target-name">Nom du contact (optionnel)</Label>
                <Input
                  id="target-name"
                  data-testid="input-target-name"
                  value={targetName}
                  onChange={(e) => setTargetName(e.target.value)}
                  placeholder="Jean Dupont"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="brand-name">Marque à analyser</Label>
                <Input
                  id="brand-name"
                  data-testid="input-outreach-brand"
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  placeholder="Nom de la marque"
                  required
                />
              </div>
              <Button
                type="submit"
                className="w-full"
                disabled={generateMutation.isPending}
                data-testid="button-generate-outreach"
              >
                {generateMutation.isPending ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Mail className="h-4 w-4 mr-2" />
                )}
                Générer le rapport
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Campaigns list */}
        <div className="lg:col-span-2">
          <h3 className="text-sm font-semibold mb-3">Campagnes générées</h3>
          {isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-32" />
              ))}
            </div>
          ) : !campaigns?.length ? (
            <Card>
              <CardContent className="py-12 text-center">
                <Mail className="h-10 w-10 text-muted-foreground/40 mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">
                  Aucune campagne outreach générée. Utilisez le formulaire pour commencer.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {campaigns.map((campaign) => {
                const status = statusConfig[campaign.status || "pending"];
                return (
                  <Card key={campaign.id} data-testid={`outreach-card-${campaign.id}`}>
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between mb-3">
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <Globe className="h-3.5 w-3.5 text-muted-foreground" />
                            <span className="text-sm font-medium">{campaign.target_domain}</span>
                            <Badge variant="outline" className={`text-xs ${status.className}`}>
                              {status.label}
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            Marque analysée : <span className="font-medium">{campaign.brand_name}</span>
                            {campaign.target_name && ` • Contact : ${campaign.target_name}`}
                          </p>
                        </div>
                        {campaign.presence_score !== null && (
                          <div className="text-right">
                            <span className="text-lg font-bold text-primary">
                              {Math.round(campaign.presence_score || 0)}%
                            </span>
                            <p className="text-[10px] text-muted-foreground">présence</p>
                          </div>
                        )}
                      </div>

                      {campaign.email_template && (
                        <>
                          <Separator className="my-3" />
                          <div className="relative">
                            <div className="bg-muted/30 rounded-md p-3 text-xs whitespace-pre-wrap max-h-40 overflow-y-auto">
                              {campaign.email_template}
                            </div>
                            <Button
                              variant="outline"
                              size="sm"
                              className="absolute top-2 right-2 h-7"
                              onClick={() => copyEmail(campaign.id, campaign.email_template!)}
                              data-testid={`copy-email-${campaign.id}`}
                            >
                              {copiedId === campaign.id ? (
                                <Check className="h-3 w-3 mr-1" />
                              ) : (
                                <Copy className="h-3 w-3 mr-1" />
                              )}
                              {copiedId === campaign.id ? "Copié" : "Copier"}
                            </Button>
                          </div>
                        </>
                      )}

                      <div className="text-[10px] text-muted-foreground mt-2">
                        {campaign.created_at && new Date(campaign.created_at).toLocaleDateString("fr-FR", {
                          day: "numeric",
                          month: "long",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
