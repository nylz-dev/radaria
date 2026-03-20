import { ReactNode, useState } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useTheme } from "@/hooks/use-theme";
import { useQuery } from "@tanstack/react-query";
import { RadarIALogo, RadarIAWordmark } from "@/components/shared";
import { PerplexityAttribution } from "@/components/PerplexityAttribution";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  LayoutDashboard,
  Tags,
  FileBarChart2,
  Mail,
  Settings,
  Moon,
  Sun,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Menu,
} from "lucide-react";
import type { Brand } from "@shared/schema";

const NAV_ITEMS = [
  { href: "/", icon: LayoutDashboard, label: "Tableau de bord" },
  { href: "/brands", icon: Tags, label: "Marques" },
  { href: "/outreach", icon: Mail, label: "Outreach" },
  { href: "/settings", icon: Settings, label: "Paramètres" },
];

export function DashboardLayout({
  children,
  title,
}: {
  children: ReactNode;
  title: string;
}) {
  const { user, logout } = useAuth();
  const { isDark, toggle } = useTheme();
  const [location] = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const { data: brands = [] } = useQuery<Brand[]>({
    queryKey: ["/api/brands"],
  });

  const initials = user?.username
    ? user.username.slice(0, 2).toUpperCase()
    : "??";

  const sidebar = (
    <div
      className={`flex flex-col h-full bg-sidebar border-r border-sidebar-border transition-all duration-200 ${
        collapsed ? "w-16" : "w-60"
      }`}
    >
      {/* Logo */}
      <div className="flex items-center gap-2 px-4 py-4 h-14">
        <RadarIALogo className="h-7 w-7 text-primary shrink-0" />
        {!collapsed && <RadarIAWordmark className="text-base" />}
      </div>

      <Separator />

      {/* Brand selector */}
      {!collapsed && brands.length > 1 && (
        <div className="px-3 py-3">
          <Select>
            <SelectTrigger className="h-8 text-xs" data-testid="brand-selector">
              <SelectValue placeholder="Sélectionner une marque" />
            </SelectTrigger>
            <SelectContent>
              {brands.map((b) => (
                <SelectItem key={b.id} value={String(b.id)}>
                  {b.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Nav items */}
      <ScrollArea className="flex-1 px-2 py-2">
        <nav className="flex flex-col gap-0.5">
          {NAV_ITEMS.map((item) => {
            const isActive =
              item.href === "/"
                ? location === "/"
                : location.startsWith(item.href);
            return (
              <Link key={item.href} href={item.href}>
                <div
                  data-testid={`nav-${item.label.toLowerCase().replace(/\s/g, "-")}`}
                  className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors cursor-pointer ${
                    isActive
                      ? "bg-primary/10 text-primary"
                      : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                  } ${collapsed ? "justify-center px-2" : ""}`}
                >
                  <item.icon className="h-4 w-4 shrink-0" />
                  {!collapsed && <span>{item.label}</span>}
                </div>
              </Link>
            );
          })}

          {/* Reports nav — nested under brand if active */}
          {brands.length > 0 && (
            <Link href={`/brands/${brands[0]?.id}/reports`}>
              <div
                data-testid="nav-rapports"
                className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors cursor-pointer ${
                  location.includes("/reports")
                    ? "bg-primary/10 text-primary"
                    : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                } ${collapsed ? "justify-center px-2" : ""}`}
              >
                <FileBarChart2 className="h-4 w-4 shrink-0" />
                {!collapsed && <span>Rapports</span>}
              </div>
            </Link>
          )}
        </nav>
      </ScrollArea>

      {/* Bottom actions */}
      <div className="mt-auto px-2 pb-3 flex flex-col gap-1">
        <Button
          variant="ghost"
          size="sm"
          onClick={toggle}
          className={`justify-start gap-3 text-muted-foreground ${collapsed ? "justify-center px-2" : ""}`}
          data-testid="toggle-dark-mode"
        >
          {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          {!collapsed && (isDark ? "Mode clair" : "Mode sombre")}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setCollapsed(!collapsed)}
          className={`justify-start gap-3 text-muted-foreground hidden md:flex ${collapsed ? "justify-center px-2" : ""}`}
          data-testid="toggle-sidebar"
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          {!collapsed && "Réduire"}
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Desktop sidebar */}
      <div className="hidden md:flex">{sidebar}</div>

      {/* Mobile sidebar overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-50 h-full w-60">{sidebar}</div>
        </div>
      )}

      {/* Main area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top bar */}
        <header className="h-14 border-b flex items-center justify-between px-4 md:px-6 bg-card shrink-0">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden h-8 w-8"
              onClick={() => setMobileOpen(true)}
              data-testid="mobile-menu"
            >
              <Menu className="h-4 w-4" />
            </Button>
            <h1 className="text-base font-semibold truncate">{title}</h1>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                className="flex items-center gap-2 h-8 px-2"
                data-testid="user-menu"
              >
                <Avatar className="h-6 w-6">
                  <AvatarFallback className="text-xs bg-primary/10 text-primary">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                <span className="text-sm hidden sm:inline">{user?.username}</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem className="text-xs text-muted-foreground">
                {user?.email || user?.username}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link href="/settings">
                  <Settings className="h-3.5 w-3.5 mr-2" />
                  Paramètres
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={logout}
                data-testid="logout-button"
                className="text-destructive focus:text-destructive"
              >
                <LogOut className="h-3.5 w-3.5 mr-2" />
                Se déconnecter
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto">
          <div className="p-4 md:p-6 max-w-7xl mx-auto w-full">
            {children}
          </div>
          <PerplexityAttribution />
        </main>
      </div>
    </div>
  );
}
