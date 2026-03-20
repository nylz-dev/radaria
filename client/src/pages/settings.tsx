import { useAuth } from "@/hooks/use-auth";
import { DashboardLayout } from "@/components/dashboard-layout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { User, Mail, Crown, Check } from "lucide-react";
import { PLANS } from "@shared/schema";

export default function SettingsPage() {
  const { user } = useAuth();
  const currentPlan = user?.plan || "solo";

  return (
    <DashboardLayout title="Paramètres">
      {/* Account info */}
      <Card className="mb-6" data-testid="account-info">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold">Informations du compte</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center gap-3">
            <User className="h-4 w-4 text-muted-foreground" />
            <div>
              <p className="text-xs text-muted-foreground">Nom d'utilisateur</p>
              <p className="text-sm font-medium">{user?.username || "—"}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Mail className="h-4 w-4 text-muted-foreground" />
            <div>
              <p className="text-xs text-muted-foreground">Email</p>
              <p className="text-sm font-medium">{user?.email || "Non renseigné"}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Crown className="h-4 w-4 text-muted-foreground" />
            <div>
              <p className="text-xs text-muted-foreground">Plan actuel</p>
              <Badge variant="secondary" className="mt-0.5">
                {PLANS.find((p) => p.id === currentPlan)?.name || "Solo"}
              </Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Plans comparison */}
      <h3 className="text-sm font-semibold mb-4">Choisir un plan</h3>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {PLANS.map((plan) => {
          const isCurrent = plan.id === currentPlan;
          return (
            <Card
              key={plan.id}
              className={`relative ${isCurrent ? "border-primary ring-1 ring-primary/20" : ""}`}
              data-testid={`plan-card-${plan.id}`}
            >
              {isCurrent && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <Badge className="bg-primary text-primary-foreground text-xs">
                    Plan actuel
                  </Badge>
                </div>
              )}
              <CardHeader className="pb-2 pt-5">
                <CardTitle className="text-base">{plan.name}</CardTitle>
                <CardDescription>
                  <span className="text-2xl font-bold text-foreground">
                    {plan.price}€
                  </span>
                  <span className="text-muted-foreground"> /mois</span>
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Separator className="mb-4" />
                <ul className="space-y-2 mb-4">
                  {plan.features.map((feature, i) => (
                    <li key={i} className="flex items-center gap-2 text-sm">
                      <Check className="h-3.5 w-3.5 text-primary shrink-0" />
                      {feature}
                    </li>
                  ))}
                </ul>
                <Button
                  variant={isCurrent ? "outline" : "default"}
                  className="w-full"
                  disabled={isCurrent}
                  data-testid={`button-plan-${plan.id}`}
                >
                  {isCurrent ? "Plan actuel" : "Changer de plan"}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </DashboardLayout>
  );
}
