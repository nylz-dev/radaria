import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "wouter";
import { DashboardLayout } from "@/components/dashboard-layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FileBarChart2, Calendar, Eye } from "lucide-react";
import type { Report, Brand } from "@shared/schema";

export default function ReportsPage() {
  const params = useParams<{ id: string }>();
  const brandId = Number(params.id);
  const [selectedReport, setSelectedReport] = useState<Report | null>(null);

  const { data: brand } = useQuery<Brand>({
    queryKey: ["/api/brands", brandId],
    enabled: !!brandId,
  });

  const { data: reports, isLoading } = useQuery<Report[]>({
    queryKey: ["/api/brands", brandId, "reports"],
    enabled: !!brandId,
  });

  return (
    <DashboardLayout title={`Rapports — ${brand?.name || "Marque"}`}>
      <p className="text-sm text-muted-foreground mb-6">
        Consultez les rapports générés pour votre marque.
      </p>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-20" />
          ))}
        </div>
      ) : !reports?.length ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <FileBarChart2 className="h-12 w-12 text-muted-foreground/40 mb-4" />
          <h2 className="text-lg font-semibold mb-2">Aucun rapport</h2>
          <p className="text-sm text-muted-foreground max-w-sm">
            Les rapports sont générés automatiquement après chaque analyse. Lancez un scan pour créer votre premier rapport.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {reports.map((report) => {
            const reportData = report.report_data ? (() => { try { return JSON.parse(report.report_data); } catch { return null; } })() : null;

            return (
              <Card key={report.id} className="hover:border-primary/20 transition-colors" data-testid={`report-card-${report.id}`}>
                <CardContent className="p-4 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                      <FileBarChart2 className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium">
                          Rapport du {new Date(report.period_start).toLocaleDateString("fr-FR")} au{" "}
                          {new Date(report.period_end).toLocaleDateString("fr-FR")}
                        </span>
                        <Badge variant="secondary" className="text-xs">
                          {Math.round(report.presence_score || 0)}%
                        </Badge>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                        <Calendar className="h-3 w-3" />
                        Créé le {report.created_at ? new Date(report.created_at).toLocaleDateString("fr-FR") : "—"}
                      </div>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setSelectedReport(report)}
                    data-testid={`view-report-${report.id}`}
                  >
                    <Eye className="h-3.5 w-3.5 mr-1" />
                    Voir le rapport
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Report detail dialog */}
      <Dialog open={!!selectedReport} onOpenChange={(o) => !o && setSelectedReport(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              Rapport du{" "}
              {selectedReport
                ? `${new Date(selectedReport.period_start).toLocaleDateString("fr-FR")} — ${new Date(selectedReport.period_end).toLocaleDateString("fr-FR")}`
                : ""}
            </DialogTitle>
          </DialogHeader>
          {selectedReport && (
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <div className="text-center">
                  <p className="text-3xl font-bold text-primary">
                    {Math.round(selectedReport.presence_score || 0)}%
                  </p>
                  <p className="text-xs text-muted-foreground">Presence Score</p>
                </div>
              </div>
              <Separator />
              {selectedReport.report_data && (
                <div className="bg-muted/30 rounded-md p-4 text-sm">
                  <pre className="whitespace-pre-wrap font-mono text-xs">
                    {JSON.stringify(
                      (() => { try { return JSON.parse(selectedReport.report_data); } catch { return selectedReport.report_data; } })(),
                      null,
                      2
                    )}
                  </pre>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}
