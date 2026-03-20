import { useState } from "react";
import { Link } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { DashboardLayout } from "@/components/dashboard-layout";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Plus, Globe, Pencil, Trash2, Loader2, Tags } from "lucide-react";
import type { Brand } from "@shared/schema";

export default function BrandsPage() {
  const { toast } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editBrand, setEditBrand] = useState<Brand | null>(null);

  const { data: brands, isLoading } = useQuery<Brand[]>({
    queryKey: ["/api/brands"],
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/brands/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/brands"] });
      toast({ title: "Marque supprimée" });
    },
    onError: (err: Error) => {
      toast({ title: "Erreur", description: err.message, variant: "destructive" });
    },
  });

  return (
    <DashboardLayout title="Marques">
      <div className="flex items-center justify-between mb-6">
        <p className="text-sm text-muted-foreground">
          Gérez vos marques et lancez des analyses de visibilité.
        </p>
        <Dialog open={dialogOpen} onOpenChange={(o) => { setDialogOpen(o); if (!o) setEditBrand(null); }}>
          <DialogTrigger asChild>
            <Button size="sm" data-testid="button-add-brand">
              <Plus className="h-4 w-4 mr-1" />
              Ajouter une marque
            </Button>
          </DialogTrigger>
          <BrandFormDialog
            brand={editBrand}
            onClose={() => { setDialogOpen(false); setEditBrand(null); }}
          />
        </Dialog>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-44" />
          ))}
        </div>
      ) : !brands?.length ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <Tags className="h-12 w-12 text-muted-foreground/40 mb-4" />
          <h2 className="text-lg font-semibold mb-2">Aucune marque</h2>
          <p className="text-sm text-muted-foreground max-w-sm">
            Ajoutez votre première marque pour commencer le monitoring.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {brands.map((brand) => {
            const keywords: string[] = (() => {
              try { return JSON.parse(brand.keywords || "[]"); } catch { return []; }
            })();
            return (
              <Card key={brand.id} className="hover:border-primary/30 transition-colors" data-testid={`card-brand-${brand.id}`}>
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle className="text-base">
                        <Link href={`/brands/${brand.id}`} className="hover:text-primary transition-colors" data-testid={`link-brand-${brand.id}`}>
                          {brand.name}
                        </Link>
                      </CardTitle>
                      {brand.domain && (
                        <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                          <Globe className="h-3 w-3" />
                          {brand.domain}
                        </p>
                      )}
                    </div>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => { setEditBrand(brand); setDialogOpen(true); }}
                        data-testid={`edit-brand-${brand.id}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-destructive hover:text-destructive"
                        onClick={() => deleteMutation.mutate(brand.id)}
                        data-testid={`delete-brand-${brand.id}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="pt-0">
                  {brand.sector && (
                    <Badge variant="secondary" className="text-xs mb-2">
                      {brand.sector}
                    </Badge>
                  )}
                  {keywords.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {keywords.slice(0, 5).map((kw, i) => (
                        <Badge key={i} variant="outline" className="text-[10px] font-normal">
                          {kw}
                        </Badge>
                      ))}
                      {keywords.length > 5 && (
                        <Badge variant="outline" className="text-[10px] font-normal">
                          +{keywords.length - 5}
                        </Badge>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </DashboardLayout>
  );
}

// ── Brand Form Dialog ────────────────────────────────────

function BrandFormDialog({
  brand,
  onClose,
}: {
  brand: Brand | null;
  onClose: () => void;
}) {
  const { toast } = useToast();
  const [name, setName] = useState(brand?.name || "");
  const [domain, setDomain] = useState(brand?.domain || "");
  const [sector, setSector] = useState(brand?.sector || "");
  const [keywords, setKeywords] = useState(() => {
    try { return JSON.parse(brand?.keywords || "[]").join(", "); } catch { return ""; }
  });
  const [competitors, setCompetitors] = useState(() => {
    try { return JSON.parse(brand?.competitors || "[]").join(", "); } catch { return ""; }
  });

  const mutation = useMutation({
    mutationFn: async () => {
      const body = {
        name,
        domain,
        sector,
        keywords: JSON.stringify(keywords.split(",").map((k) => k.trim()).filter(Boolean)),
        competitors: JSON.stringify(competitors.split(",").map((c) => c.trim()).filter(Boolean)),
      };
      if (brand) {
        await apiRequest("PUT", `/api/brands/${brand.id}`, body);
      } else {
        await apiRequest("POST", "/api/brands", body);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/brands"] });
      toast({ title: brand ? "Marque mise à jour" : "Marque créée" });
      onClose();
    },
    onError: (err: Error) => {
      toast({ title: "Erreur", description: err.message, variant: "destructive" });
    },
  });

  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle>{brand ? "Modifier la marque" : "Ajouter une marque"}</DialogTitle>
        <DialogDescription>
          {brand
            ? "Modifiez les informations de votre marque."
            : "Renseignez les informations de votre marque pour lancer l'analyse."}
        </DialogDescription>
      </DialogHeader>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
        className="space-y-4"
      >
        <div className="space-y-2">
          <Label htmlFor="brand-name">Nom de la marque</Label>
          <Input
            id="brand-name"
            data-testid="input-brand-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ma Marque"
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="brand-domain">Domaine</Label>
          <Input
            id="brand-domain"
            data-testid="input-brand-domain"
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            placeholder="mamarque.com"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="brand-sector">Secteur</Label>
          <Input
            id="brand-sector"
            data-testid="input-brand-sector"
            value={sector}
            onChange={(e) => setSector(e.target.value)}
            placeholder="SaaS, e-commerce, etc."
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="brand-keywords">Mots-clés (séparés par des virgules)</Label>
          <Input
            id="brand-keywords"
            data-testid="input-brand-keywords"
            value={keywords}
            onChange={(e) => setKeywords(e.target.value)}
            placeholder="marketing, SEO, analytics"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="brand-competitors">Concurrents (séparés par des virgules)</Label>
          <Input
            id="brand-competitors"
            data-testid="input-brand-competitors"
            value={competitors}
            onChange={(e) => setCompetitors(e.target.value)}
            placeholder="Concurrent A, Concurrent B"
          />
        </div>
        <DialogFooter>
          <Button type="submit" disabled={mutation.isPending} data-testid="button-save-brand">
            {mutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            {brand ? "Enregistrer" : "Créer la marque"}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}
