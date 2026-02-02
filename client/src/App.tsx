import { Switch, Route, Redirect, useLocation, useParams } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { ThemeProvider } from "@/components/ThemeProvider";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AppSidebar } from "@/components/AppSidebar";
import { AuthProvider, useAuth } from "@/lib/auth";
import NotFound from "@/pages/not-found";
import Dashboard from "@/pages/Dashboard";
import Domains from "@/pages/Domains";
import Knowledge from "@/pages/Knowledge";
import Quotes from "@/pages/Quotes";
import Offers from "@/pages/Offers";
import Templates from "@/pages/Templates";
import Pricing from "@/pages/Pricing";
import Widget from "@/pages/Widget";
import Automations from "@/pages/Automations";
import Settings from "@/pages/Settings";
import Login from "@/pages/login";
import AdminLogin from "@/pages/AdminLogin";
import AdminDashboard from "@/pages/AdminDashboard";
import DomainLogin from "@/pages/DomainLogin";
import { Loader2 } from "lucide-react";

function ProtectedRoute({ component: Component }: { component: React.ComponentType }) {
  const { isAuthenticated, isLoading } = useAuth();
  const [location] = useLocation();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Redirect to="/login" />;
  }

  return <Component />;
}

function ProtectedAdminRoute({ component: Component }: { component: React.ComponentType }) {
  const { isAuthenticated, isLoading, user } = useAuth();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!isAuthenticated || user?.role !== "super_admin") {
    return <Redirect to="/admin/login" />;
  }

  return <Component />;
}

function Router() {
  return (
    <Switch>
      <Route path="/login" component={Login} />
      <Route path="/admin/login" component={AdminLogin} />
      <Route path="/admin">
        <ProtectedAdminRoute component={AdminDashboard} />
      </Route>
      <Route path="/:slug/login" component={DomainLogin} />
      <Route path="/">
        <ProtectedRoute component={Dashboard} />
      </Route>
      <Route path="/domains">
        <ProtectedRoute component={Domains} />
      </Route>
      <Route path="/knowledge">
        <ProtectedRoute component={Knowledge} />
      </Route>
      <Route path="/quotes">
        <ProtectedRoute component={Quotes} />
      </Route>
      <Route path="/offers">
        <ProtectedRoute component={Offers} />
      </Route>
      <Route path="/templates">
        <ProtectedRoute component={Templates} />
      </Route>
      <Route path="/pricing">
        <ProtectedRoute component={Pricing} />
      </Route>
      <Route path="/widget">
        <ProtectedRoute component={Widget} />
      </Route>
      <Route path="/automations">
        <ProtectedRoute component={Automations} />
      </Route>
      <Route path="/settings">
        <ProtectedRoute component={Settings} />
      </Route>
      <Route path="/:slug">
        {(params) => <DomainDashboard slug={params.slug} />}
      </Route>
      <Route component={NotFound} />
    </Switch>
  );
}

function DomainDashboard({ slug }: { slug: string }) {
  const { isAuthenticated, isLoading, user, domain } = useAuth();
  const [, navigate] = useLocation();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!isAuthenticated) {
    navigate(`/${slug}/login`);
    return null;
  }

  const domainSlug = domain?.slug?.replace(".ro", "") || "";
  if (slug !== domainSlug && user?.role !== "super_admin") {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <h2 className="text-xl font-bold mb-2">Acces interzis</h2>
          <p className="text-muted-foreground">Nu aveți acces la acest domeniu.</p>
        </div>
      </div>
    );
  }

  return <Dashboard />;
}

function AuthenticatedLayout() {
  const { isAuthenticated, isLoading, user, domain, logout } = useAuth();
  const [location] = useLocation();

  const isPublicRoute = location === "/login" || 
                        location === "/admin/login" || 
                        location.match(/^\/[^\/]+\/login$/);
  const isAdminRoute = location.startsWith("/admin");

  if (isPublicRoute) {
    return <Router />;
  }

  if (isAdminRoute) {
    return <Router />;
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Router />;
  }

  const style = {
    "--sidebar-width": "16rem",
    "--sidebar-width-icon": "3rem",
  };

  return (
    <SidebarProvider style={style as React.CSSProperties}>
      <div className="flex h-screen w-full">
        <AppSidebar />
        <div className="flex flex-col flex-1 min-w-0">
          <header className="flex items-center justify-between gap-2 h-14 px-4 border-b bg-background shrink-0">
            <div className="flex items-center gap-2">
              <SidebarTrigger data-testid="button-sidebar-toggle" />
              {domain && (
                <span className="text-sm font-medium text-muted-foreground hidden sm:block" data-testid="text-domain-name">
                  {domain.companyName || domain.name}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {user && (
                <span className="text-sm text-muted-foreground hidden md:block" data-testid="text-user-email">
                  {user.email}
                </span>
              )}
              <ThemeToggle />
            </div>
          </header>
          <main className="flex-1 overflow-auto p-6">
            <Router />
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}

function App() {
  return (
    <ThemeProvider defaultTheme="light" storageKey="voicecrm-theme">
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <AuthProvider>
            <AuthenticatedLayout />
            <Toaster />
          </AuthProvider>
        </TooltipProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
