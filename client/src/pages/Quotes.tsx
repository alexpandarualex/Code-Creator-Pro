import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { 
  MessageSquare, 
  Mail, 
  Globe, 
  Clock, 
  AlertCircle,
  CheckCircle2,
  FileCheck,
  Eye,
  Sparkles,
  Send
} from "lucide-react";
import type { QuoteRequest, Domain } from "@shared/schema";

const statusConfig: Record<string, { label: string; variant: "default" | "secondary" | "outline" | "destructive"; icon: React.ElementType }> = {
  new: { label: "Nouă", variant: "default", icon: MessageSquare },
  processing: { label: "Se procesează", variant: "secondary", icon: Clock },
  missing_details: { label: "Lipsesc detalii", variant: "outline", icon: AlertCircle },
  ready: { label: "Pregătită", variant: "outline", icon: CheckCircle2 },
  offer_generated: { label: "Ofertă generată", variant: "outline", icon: FileCheck },
};

function QuoteCard({ quote, onView }: { quote: QuoteRequest; onView: () => void }) {
  const config = statusConfig[quote.status] || statusConfig.new;
  const StatusIcon = config.icon;

  return (
    <Card className="hover-elevate cursor-pointer" onClick={onView}>
      <CardContent className="p-4">
        <div className="flex items-start gap-4">
          <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center shrink-0">
            {quote.source === "email" ? (
              <Mail className="h-5 w-5 text-muted-foreground" />
            ) : (
              <Globe className="h-5 w-5 text-muted-foreground" />
            )}
          </div>
          
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <h3 className="font-medium truncate">
                {quote.clientName || quote.clientEmail || "Anonymous Client"}
              </h3>
              <Badge variant={config.variant} className="shrink-0">
                <StatusIcon className="h-3 w-3 mr-1" />
                {config.label}
              </Badge>
            </div>
            
            <div className="flex items-center gap-4 text-xs text-muted-foreground mb-2">
              <span className="capitalize">{quote.source}</span>
              <span>{new Date(quote.createdAt).toLocaleString()}</span>
              {quote.clientPhone && <span>{quote.clientPhone}</span>}
            </div>

            {quote.rawText && (
              <p className="text-sm text-muted-foreground line-clamp-2">
                {quote.rawText.substring(0, 200)}
              </p>
            )}

            {quote.missingFields && (quote.missingFields as string[]).length > 0 && (
              <div className="flex items-center gap-1 mt-2">
                <AlertCircle className="h-3 w-3 text-yellow-600" />
                <span className="text-xs text-yellow-600">
                  Missing: {(quote.missingFields as string[]).join(", ")}
                </span>
              </div>
            )}
          </div>

          <div className="flex gap-2 shrink-0">
            <Button variant="ghost" size="icon" className="h-8 w-8" data-testid={`button-view-quote-${quote.id}`}>
              <Eye className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function QuoteDetailDialog({ 
  quote, 
  open, 
  onOpenChange 
}: { 
  quote: QuoteRequest | null; 
  open: boolean; 
  onOpenChange: (open: boolean) => void;
}) {
  const { toast } = useToast();

  const processMutation = useMutation({
    mutationFn: () => apiRequest("POST", `/api/quotes/${quote?.id}/process`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/quotes"] });
      toast({ title: "Quote processing started" });
    },
  });

  const generateOfferMutation = useMutation({
    mutationFn: () => apiRequest("POST", `/api/quotes/${quote?.id}/generate-offer`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/quotes"] });
      queryClient.invalidateQueries({ queryKey: ["/api/offers"] });
      toast({ title: "Offer generated successfully" });
      onOpenChange(false);
    },
  });

  if (!quote) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            Quote Request
            <Badge variant={statusConfig[quote.status]?.variant || "default"}>
              {statusConfig[quote.status]?.label || quote.status}
            </Badge>
          </DialogTitle>
          <DialogDescription>
            From {quote.clientName || quote.clientEmail || "Anonymous"} via {quote.source}
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="max-h-[60vh]">
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Client Name</p>
                <p className="text-sm">{quote.clientName || "-"}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Email</p>
                <p className="text-sm">{quote.clientEmail || "-"}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Phone</p>
                <p className="text-sm">{quote.clientPhone || "-"}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Received</p>
                <p className="text-sm">{new Date(quote.createdAt).toLocaleString()}</p>
              </div>
            </div>

            <Separator />

            {quote.rawText && (
              <div>
                <p className="text-sm font-medium text-muted-foreground mb-2">Raw Request</p>
                <div className="bg-muted p-3 rounded-lg text-sm whitespace-pre-wrap">
                  {quote.rawText}
                </div>
              </div>
            )}

            {quote.transcriptText && (
              <div>
                <p className="text-sm font-medium text-muted-foreground mb-2">Voice Transcript</p>
                <div className="bg-muted p-3 rounded-lg text-sm whitespace-pre-wrap">
                  {quote.transcriptText}
                </div>
              </div>
            )}

            {quote.extractedJson && Object.keys(quote.extractedJson as object).length > 0 && (
              <div>
                <p className="text-sm font-medium text-muted-foreground mb-2">Extracted Data</p>
                <div className="bg-muted p-3 rounded-lg">
                  <pre className="text-xs overflow-auto">
                    {JSON.stringify(quote.extractedJson, null, 2)}
                  </pre>
                </div>
              </div>
            )}

            {quote.missingFields && (quote.missingFields as string[]).length > 0 && (
              <div>
                <p className="text-sm font-medium text-muted-foreground mb-2">Missing Fields</p>
                <div className="flex flex-wrap gap-2">
                  {(quote.missingFields as string[]).map((field) => (
                    <Badge key={field} variant="outline" className="border-yellow-500 text-yellow-600">
                      {field}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </div>
        </ScrollArea>

        <div className="flex justify-end gap-2 pt-4 border-t">
          {quote.status === "new" && (
            <Button 
              variant="outline"
              onClick={() => processMutation.mutate()}
              disabled={processMutation.isPending}
              data-testid="button-process-quote"
            >
              <Sparkles className="h-4 w-4 mr-2" />
              Process with AI
            </Button>
          )}
          {quote.status === "missing_details" && (
            <Button 
              variant="outline"
              onClick={() => toast({ title: "Email sent to client" })}
              data-testid="button-send-followup"
            >
              <Send className="h-4 w-4 mr-2" />
              Send Follow-up Email
            </Button>
          )}
          {(quote.status === "ready" || quote.readinessForOffer) && (
            <Button 
              onClick={() => generateOfferMutation.mutate()}
              disabled={generateOfferMutation.isPending}
              data-testid="button-generate-offer"
            >
              <FileCheck className="h-4 w-4 mr-2" />
              Generate Offer
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function Quotes() {
  const [selectedStatus, setSelectedStatus] = useState<string>("all");
  const [selectedDomain, setSelectedDomain] = useState<string>("all");
  const [viewingQuote, setViewingQuote] = useState<QuoteRequest | null>(null);

  const { data: quotes = [], isLoading: quotesLoading } = useQuery<QuoteRequest[]>({
    queryKey: ["/api/quotes"],
  });

  const { data: domains = [] } = useQuery<Domain[]>({
    queryKey: ["/api/domains"],
  });

  const filteredQuotes = quotes.filter((quote) => {
    if (selectedStatus !== "all" && quote.status !== selectedStatus) return false;
    if (selectedDomain !== "all" && quote.domainId !== selectedDomain) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight" data-testid="page-title">Cereri de Ofertă</h1>
        <p className="text-muted-foreground">
          Cereri primite prin email și asistentul vocal
        </p>
      </div>

      <div className="flex flex-wrap gap-4">
        <Select value={selectedStatus} onValueChange={setSelectedStatus}>
          <SelectTrigger className="w-48" data-testid="select-filter-status">
            <SelectValue placeholder="Filtrează după status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Toate statusurile</SelectItem>
            <SelectItem value="new">Nouă</SelectItem>
            <SelectItem value="processing">Se procesează</SelectItem>
            <SelectItem value="missing_details">Lipsesc detalii</SelectItem>
            <SelectItem value="ready">Pregătită</SelectItem>
            <SelectItem value="offer_generated">Ofertă generată</SelectItem>
          </SelectContent>
        </Select>

        <Select value={selectedDomain} onValueChange={setSelectedDomain}>
          <SelectTrigger className="w-48" data-testid="select-filter-domain">
            <SelectValue placeholder="Filtrează după domeniu" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Toate domeniile</SelectItem>
            {domains.map((domain) => (
              <SelectItem key={domain.id} value={domain.id}>{domain.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {quotesLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardContent className="p-4">
                <div className="flex items-center gap-4">
                  <Skeleton className="h-12 w-12 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-5 w-48" />
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-4 w-full" />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : filteredQuotes.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <MessageSquare className="h-12 w-12 text-muted-foreground/50 mb-4" />
            <h3 className="text-lg font-medium mb-2" data-testid="empty-quotes-title">Nicio cerere de ofertă încă</h3>
            <p className="text-sm text-muted-foreground text-center">
              Cererile vor apărea aici când clienții le trimit prin email sau asistentul vocal.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filteredQuotes.map((quote) => (
            <QuoteCard 
              key={quote.id} 
              quote={quote} 
              onView={() => setViewingQuote(quote)}
            />
          ))}
        </div>
      )}

      <QuoteDetailDialog 
        quote={viewingQuote} 
        open={!!viewingQuote} 
        onOpenChange={(open) => !open && setViewingQuote(null)}
      />
    </div>
  );
}
