import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  MessageSquare, 
  FileCheck, 
  Clock, 
  TrendingUp,
  Globe,
  AlertCircle,
  CheckCircle2,
  ArrowUpRight,
  BookOpen,
  Mic,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import type { QuoteRequest, Offer } from "@shared/schema";

function StatCard({ 
  title, 
  value, 
  description, 
  icon: Icon, 
  trend,
  loading 
}: { 
  title: string; 
  value: string | number; 
  description: string; 
  icon: React.ElementType;
  trend?: { value: number; positive: boolean };
  loading?: boolean;
}) {
  if (loading) {
    return (
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 w-4" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-8 w-16 mb-1" />
          <Skeleton className="h-3 w-32" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card data-testid={`stat-${title.toLowerCase().replace(/\s+/g, "-")}`}>
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          {trend && (
            <span className={trend.positive ? "text-green-600" : "text-red-600"}>
              {trend.positive ? "+" : ""}{trend.value}%
            </span>
          )}
          <span>{description}</span>
        </div>
      </CardContent>
    </Card>
  );
}

function RecentQuotesList({ quotes, loading }: { quotes: QuoteRequest[]; loading: boolean }) {
  if (loading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="flex items-center gap-3 p-3 rounded-lg border">
            <Skeleton className="h-10 w-10 rounded-full" />
            <div className="flex-1 space-y-1">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-24" />
            </div>
            <Skeleton className="h-5 w-16" />
          </div>
        ))}
      </div>
    );
  }

  if (quotes.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-center" data-testid="empty-quotes">
        <MessageSquare className="h-12 w-12 text-muted-foreground/50 mb-3" />
        <p className="text-sm text-muted-foreground">Nicio cerere de ofertă încă</p>
        <p className="text-xs text-muted-foreground/70">Cererile vor apărea aici când clienții le trimit</p>
      </div>
    );
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "new":
        return <Badge variant="default">Nouă</Badge>;
      case "processing":
        return <Badge variant="secondary">Se procesează</Badge>;
      case "missing_details":
        return <Badge variant="outline" className="border-yellow-500 text-yellow-600">Lipsesc detalii</Badge>;
      case "ready":
        return <Badge variant="outline" className="border-green-500 text-green-600">Pregătită</Badge>;
      case "offer_generated":
        return <Badge variant="outline" className="border-primary text-primary">Ofertă generată</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-3">
      {quotes.slice(0, 5).map((quote) => (
        <div key={quote.id} className="flex items-center gap-3 p-3 rounded-lg border hover-elevate cursor-pointer" data-testid={`quote-item-${quote.id}`}>
          <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center">
            {quote.source === "email" ? (
              <MessageSquare className="h-4 w-4 text-muted-foreground" />
            ) : (
              <Mic className="h-4 w-4 text-muted-foreground" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">
              {quote.clientName || quote.clientEmail || "Anonim"}
            </p>
            <p className="text-xs text-muted-foreground">
              {new Date(quote.createdAt).toLocaleDateString("ro-RO")}
            </p>
          </div>
          {getStatusBadge(quote.status)}
        </div>
      ))}
    </div>
  );
}

function RecentOffersList({ offers, loading }: { offers: Offer[]; loading: boolean }) {
  if (loading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="flex items-center gap-3 p-3 rounded-lg border">
            <Skeleton className="h-10 w-10 rounded-full" />
            <div className="flex-1 space-y-1">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-24" />
            </div>
            <Skeleton className="h-5 w-16" />
          </div>
        ))}
      </div>
    );
  }

  if (offers.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-center" data-testid="empty-offers">
        <FileCheck className="h-12 w-12 text-muted-foreground/50 mb-3" />
        <p className="text-sm text-muted-foreground">Nicio ofertă încă</p>
        <p className="text-xs text-muted-foreground/70">Ofertele generate vor apărea aici</p>
      </div>
    );
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "approved":
      case "sent":
        return <CheckCircle2 className="h-4 w-4 text-green-600" />;
      case "pending_approval":
        return <Clock className="h-4 w-4 text-yellow-600" />;
      case "rejected":
        return <AlertCircle className="h-4 w-4 text-red-600" />;
      default:
        return <FileCheck className="h-4 w-4 text-muted-foreground" />;
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case "draft":
        return "Ciornă";
      case "pending_approval":
        return "Așteaptă aprobare";
      case "approved":
        return "Aprobată";
      case "sent":
        return "Trimisă";
      case "rejected":
        return "Respinsă";
      default:
        return status;
    }
  };

  return (
    <div className="space-y-3">
      {offers.slice(0, 5).map((offer) => (
        <div key={offer.id} className="flex items-center gap-3 p-3 rounded-lg border hover-elevate cursor-pointer" data-testid={`offer-item-${offer.id}`}>
          <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center">
            {getStatusIcon(offer.status)}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">
              {offer.clientName || offer.clientEmail || `Ofertă #${offer.id.slice(0, 8)}`}
            </p>
            <p className="text-xs text-muted-foreground">
              {new Date(offer.createdAt).toLocaleDateString("ro-RO")}
            </p>
          </div>
          <div className="text-right">
            <p className="text-sm font-medium">
              {offer.totalAmount ? `€${Number(offer.totalAmount).toLocaleString("ro-RO")}` : "-"}
            </p>
            <Badge variant="outline" className="text-xs">{getStatusLabel(offer.status)}</Badge>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function Dashboard() {
  const { domain } = useAuth();
  
  const { data: quotes = [], isLoading: quotesLoading } = useQuery<QuoteRequest[]>({
    queryKey: ["/api/quotes"],
  });

  const { data: offers = [], isLoading: offersLoading } = useQuery<Offer[]>({
    queryKey: ["/api/offers"],
  });

  const stats = {
    totalQuotes: quotes.length,
    newQuotes: quotes.filter(q => q.status === "new").length,
    totalOffers: offers.length,
    approvedOffers: offers.filter(o => o.status === "approved" || o.status === "sent").length,
    pendingOffers: offers.filter(o => o.status === "pending_approval").length,
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight" data-testid="page-title">Panou de Control</h1>
        <p className="text-muted-foreground">
          Sumar cereri de ofertă și oferte pentru {domain?.companyName || domain?.name || "domeniul tău"}
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Cereri"
          value={stats.totalQuotes}
          description="toate cererile"
          icon={MessageSquare}
          loading={quotesLoading}
        />
        <StatCard
          title="Cereri Noi"
          value={stats.newQuotes}
          description="așteaptă procesare"
          icon={Clock}
          loading={quotesLoading}
        />
        <StatCard
          title="Oferte Trimise"
          value={stats.approvedOffers}
          description="aprobate și livrate"
          icon={FileCheck}
          loading={offersLoading}
        />
        <StatCard
          title="În Așteptare"
          value={stats.pendingOffers}
          description="necesită aprobare"
          icon={AlertCircle}
          loading={offersLoading}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="text-lg">Cereri Recente</CardTitle>
              <CardDescription>Ultimele cereri de la clienți</CardDescription>
            </div>
            <a href="/quotes" className="text-sm text-primary flex items-center gap-1 hover:underline" data-testid="link-view-all-quotes">
              Vezi toate <ArrowUpRight className="h-3 w-3" />
            </a>
          </CardHeader>
          <CardContent>
            <RecentQuotesList quotes={quotes} loading={quotesLoading} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="text-lg">Oferte Recente</CardTitle>
              <CardDescription>Ultimele oferte generate</CardDescription>
            </div>
            <a href="/offers" className="text-sm text-primary flex items-center gap-1 hover:underline" data-testid="link-view-all-offers">
              Vezi toate <ArrowUpRight className="h-3 w-3" />
            </a>
          </CardHeader>
          <CardContent>
            <RecentOffersList offers={offers} loading={offersLoading} />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Acțiuni Rapide</CardTitle>
          <CardDescription>Sarcini comune pentru a începe</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <a href="/knowledge" className="flex items-center gap-3 p-4 rounded-lg border hover-elevate cursor-pointer" data-testid="action-knowledge">
              <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <BookOpen className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="font-medium text-sm">Bază de Cunoștințe</p>
                <p className="text-xs text-muted-foreground">Adaugă documente noi</p>
              </div>
            </a>
            <a href="/pricing" className="flex items-center gap-3 p-4 rounded-lg border hover-elevate cursor-pointer" data-testid="action-pricing">
              <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <TrendingUp className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="font-medium text-sm">Gestionare Prețuri</p>
                <p className="text-xs text-muted-foreground">Actualizează costurile</p>
              </div>
            </a>
            <a href="/templates" className="flex items-center gap-3 p-4 rounded-lg border hover-elevate cursor-pointer" data-testid="action-templates">
              <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <FileCheck className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="font-medium text-sm">Șabloane Oferte</p>
                <p className="text-xs text-muted-foreground">Personalizează aspectul</p>
              </div>
            </a>
            <a href="/widget" className="flex items-center gap-3 p-4 rounded-lg border hover-elevate cursor-pointer" data-testid="action-widget">
              <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <Mic className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="font-medium text-sm">Widget Vocal</p>
                <p className="text-xs text-muted-foreground">Integrează pe site</p>
              </div>
            </a>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
