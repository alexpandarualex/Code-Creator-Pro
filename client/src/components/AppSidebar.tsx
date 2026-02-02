import { useLocation, Link } from "wouter";
import {
  LayoutDashboard,
  Globe,
  FileText,
  DollarSign,
  MessageSquare,
  FileCheck,
  Settings,
  Webhook,
  BookOpen,
  Mic,
  Bell,
  LogOut,
  Plug,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
} from "@/components/ui/sidebar";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";

const mainMenuItems = [
  { title: "Panou de Control", url: "/", icon: LayoutDashboard, testId: "dashboard" },
  { title: "Cereri de Ofertă", url: "/quotes", icon: MessageSquare, testId: "quotes" },
  { title: "Oferte", url: "/offers", icon: FileCheck, testId: "offers" },
  { title: "Bază de Cunoștințe", url: "/knowledge", icon: BookOpen, testId: "knowledge" },
];

const configMenuItems = [
  { title: "Șabloane", url: "/templates", icon: FileText, testId: "templates" },
  { title: "Prețuri", url: "/pricing", icon: DollarSign, testId: "pricing" },
  { title: "Widget Vocal", url: "/widget", icon: Mic, testId: "widget" },
  { title: "Automatizări", url: "/automations", icon: Webhook, testId: "automations" },
];

const systemMenuItems = [
  { title: "Setări", url: "/settings", icon: Settings, testId: "settings" },
  { title: "Domenii", url: "/domains", icon: Globe, testId: "domains" },
];

export function AppSidebar() {
  const [location] = useLocation();
  const { user, domain, logout } = useAuth();

  const userInitials = user?.name
    ? user.name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : user?.email?.slice(0, 2).toUpperCase() || "U";

  return (
    <Sidebar>
      <SidebarHeader className="border-b border-sidebar-border p-4">
        <Link href="/" className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Mic className="h-4 w-4" />
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-semibold" data-testid="text-app-name">
              {domain?.companyName || "VoiceCRM"}
            </span>
            <span className="text-xs text-muted-foreground">
              {domain?.slug || "Automatizare Oferte"}
            </span>
          </div>
        </Link>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Principal</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {mainMenuItems.map((item) => (
                <SidebarMenuItem key={item.testId}>
                  <SidebarMenuButton
                    asChild
                    isActive={location === item.url || (item.url !== "/" && location.startsWith(item.url))}
                  >
                    <Link href={item.url} data-testid={`nav-${item.testId}`}>
                      <item.icon className="h-4 w-4" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>Configurare</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {configMenuItems.map((item) => (
                <SidebarMenuItem key={item.testId}>
                  <SidebarMenuButton
                    asChild
                    isActive={location === item.url || (item.url !== "/" && location.startsWith(item.url))}
                  >
                    <Link href={item.url} data-testid={`nav-${item.testId}`}>
                      <item.icon className="h-4 w-4" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>Sistem</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {systemMenuItems.map((item) => (
                <SidebarMenuItem key={item.testId}>
                  <SidebarMenuButton
                    asChild
                    isActive={location === item.url || (item.url !== "/" && location.startsWith(item.url))}
                  >
                    <Link href={item.url} data-testid={`nav-${item.testId}`}>
                      <item.icon className="h-4 w-4" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="h-8 w-8 shrink-0 rounded-full bg-muted flex items-center justify-center">
              <span className="text-xs font-medium">{userInitials}</span>
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-sm font-medium truncate" data-testid="text-user-name">
                {user?.name || "Utilizator"}
              </span>
              <span className="text-xs text-muted-foreground">
                {user?.role === "admin" ? "Administrator" : user?.role === "operator" ? "Operator" : "Vizitator"}
              </span>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={logout}
            title="Deconectare"
            data-testid="button-logout"
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
