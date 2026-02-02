import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { 
  FileCheck, 
  Clock, 
  CheckCircle2, 
  XCircle,
  Send,
  Download,
  Eye,
  Edit,
  ThumbsUp,
  DollarSign
} from "lucide-react";
import type { Offer, Domain } from "@shared/schema";

const statusConfig: Record<string, { label: string; variant: "default" | "secondary" | "outline" | "destructive"; icon: React.ElementType; color: string }> = {
  draft: { label: "Ciornă", variant: "secondary", icon: FileCheck, color: "text-muted-foreground" },
  pending_approval: { label: "Așteaptă aprobare", variant: "outline", icon: Clock, color: "text-yellow-600" },
  approved: { label: "Aprobată", variant: "outline", icon: CheckCircle2, color: "text-green-600" },
  sent: { label: "Trimisă", variant: "default", icon: Send, color: "text-primary" },
  rejected: { label: "Respinsă", variant: "destructive", icon: XCircle, color: "text-destructive" },
};

function OfferCard({ offer, onView }: { offer: Offer; onView: () => void }) {
  const config = statusConfig[offer.status] || statusConfig.draft;
  const StatusIcon = config.icon;

  return (
    <Card className="hover-elevate cursor-pointer" onClick={onView}>
      <CardContent className="p-4">
        <div className="flex items-start gap-4">
          <div className={`h-12 w-12 rounded-full bg-muted flex items-center justify-center shrink-0`}>
            <StatusIcon className={`h-5 w-5 ${config.color}`} />
          </div>
          
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <h3 className="font-medium truncate">
                {offer.clientName || offer.clientEmail || `Offer #${offer.id.slice(0, 8)}`}
              </h3>
              <Badge variant={config.variant} className="shrink-0">
                {config.label}
              </Badge>
            </div>
            
            <div className="flex items-center gap-4 text-xs text-muted-foreground mb-2">
              <span>{new Date(offer.createdAt).toLocaleString()}</span>
              {offer.validUntil && (
                <span>Valid until: {new Date(offer.validUntil).toLocaleDateString()}</span>
              )}
            </div>

            {offer.lineItemsJson && (offer.lineItemsJson as unknown[]).length > 0 && (
              <div className="flex items-center gap-4 text-sm">
                <span className="text-muted-foreground">
                  {(offer.lineItemsJson as unknown[]).length} items
                </span>
              </div>
            )}
          </div>

          <div className="text-right shrink-0">
            {offer.totalAmount && (
              <p className="text-lg font-bold">
                ${Number(offer.totalAmount).toLocaleString()}
              </p>
            )}
            {offer.sentAt && (
              <p className="text-xs text-muted-foreground">
                Sent {new Date(offer.sentAt).toLocaleDateString()}
              </p>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function OfferDetailDialog({ 
  offer, 
  open, 
  onOpenChange 
}: { 
  offer: Offer | null; 
  open: boolean; 
  onOpenChange: (open: boolean) => void;
}) {
  const { toast } = useToast();
  const [editableHtml, setEditableHtml] = useState<string>("");
  const [isEditing, setIsEditing] = useState(false);

  const approveMutation = useMutation({
    mutationFn: () => apiRequest("POST", `/api/offers/${offer?.id}/approve`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/offers"] });
      toast({ title: "Offer approved successfully" });
    },
  });

  const sendMutation = useMutation({
    mutationFn: () => apiRequest("POST", `/api/offers/${offer?.id}/send`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/offers"] });
      toast({ title: "Offer sent to client" });
      onOpenChange(false);
    },
  });

  const saveMutation = useMutation({
    mutationFn: (html: string) => apiRequest("PATCH", `/api/offers/${offer?.id}`, { editableHtml: html }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/offers"] });
      toast({ title: "Offer saved" });
      setIsEditing(false);
    },
  });

  if (!offer) return null;

  const config = statusConfig[offer.status] || statusConfig.draft;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh]">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <div>
              <DialogTitle className="flex items-center gap-2">
                Offer Details
                <Badge variant={config.variant}>
                  {config.label}
                </Badge>
              </DialogTitle>
              <DialogDescription>
                For {offer.clientName || offer.clientEmail || "Client"}
              </DialogDescription>
            </div>
            {offer.totalAmount && (
              <div className="text-right">
                <p className="text-sm text-muted-foreground">Total Amount</p>
                <p className="text-2xl font-bold">${Number(offer.totalAmount).toLocaleString()}</p>
              </div>
            )}
          </div>
        </DialogHeader>

        <ScrollArea className="max-h-[50vh]">
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-4">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Client</p>
                <p className="text-sm">{offer.clientName || "-"}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Email</p>
                <p className="text-sm">{offer.clientEmail || "-"}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Valid Until</p>
                <p className="text-sm">
                  {offer.validUntil ? new Date(offer.validUntil).toLocaleDateString() : "-"}
                </p>
              </div>
            </div>

            <Separator />

            {offer.lineItemsJson && (offer.lineItemsJson as unknown[]).length > 0 && (
              <div>
                <p className="text-sm font-medium mb-3">Line Items</p>
                <div className="rounded-lg border overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-muted">
                      <tr>
                        <th className="text-left p-2 font-medium">Item</th>
                        <th className="text-right p-2 font-medium">Qty</th>
                        <th className="text-right p-2 font-medium">Unit Price</th>
                        <th className="text-right p-2 font-medium">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(offer.lineItemsJson as Array<{name: string; quantity: number; unitPrice: number; total: number}>).map((item, idx) => (
                        <tr key={idx} className="border-t">
                          <td className="p-2">{item.name}</td>
                          <td className="text-right p-2">{item.quantity}</td>
                          <td className="text-right p-2">${item.unitPrice.toLocaleString()}</td>
                          <td className="text-right p-2 font-medium">${item.total.toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <Separator />

            <div>
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm font-medium">Offer Content</p>
                {!isEditing && offer.status === "draft" && (
                  <Button 
                    variant="ghost" 
                    size="sm"
                    onClick={() => {
                      setEditableHtml(offer.editableHtml || "");
                      setIsEditing(true);
                    }}
                  >
                    <Edit className="h-3 w-3 mr-1" />
                    Edit
                  </Button>
                )}
              </div>
              
              {isEditing ? (
                <div className="space-y-2">
                  <Textarea 
                    value={editableHtml} 
                    onChange={(e) => setEditableHtml(e.target.value)}
                    className="min-h-[200px] font-mono text-sm"
                    data-testid="textarea-offer-html"
                  />
                  <div className="flex gap-2">
                    <Button 
                      size="sm" 
                      onClick={() => saveMutation.mutate(editableHtml)}
                      disabled={saveMutation.isPending}
                    >
                      Save
                    </Button>
                    <Button 
                      size="sm" 
                      variant="outline" 
                      onClick={() => setIsEditing(false)}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <div 
                  className="border rounded-lg p-4 bg-muted/50 prose prose-sm max-w-none"
                  dangerouslySetInnerHTML={{ __html: offer.editableHtml || "<p>No content</p>" }}
                />
              )}
            </div>
          </div>
        </ScrollArea>

        <DialogFooter className="gap-2">
          {offer.pdfUrl && (
            <Button variant="outline" asChild>
              <a href={offer.pdfUrl} target="_blank" rel="noopener noreferrer">
                <Download className="h-4 w-4 mr-2" />
                Download PDF
              </a>
            </Button>
          )}
          
          {offer.status === "draft" && (
            <Button 
              variant="outline"
              onClick={() => approveMutation.mutate()}
              disabled={approveMutation.isPending}
              data-testid="button-submit-approval"
            >
              <ThumbsUp className="h-4 w-4 mr-2" />
              Trimite pentru Aprobare
            </Button>
          )}

          {offer.status === "pending_approval" && (
            <Button 
              onClick={() => approveMutation.mutate()}
              disabled={approveMutation.isPending}
              data-testid="button-validate-offer"
            >
              <CheckCircle2 className="h-4 w-4 mr-2" />
              Validează Oferta
            </Button>
          )}

          {offer.status === "approved" && (
            <Button 
              onClick={() => sendMutation.mutate()}
              disabled={sendMutation.isPending}
              data-testid="button-send-offer"
            >
              <Send className="h-4 w-4 mr-2" />
              Trimite Oferta
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function Offers() {
  const [selectedStatus, setSelectedStatus] = useState<string>("all");
  const [selectedDomain, setSelectedDomain] = useState<string>("all");
  const [viewingOffer, setViewingOffer] = useState<Offer | null>(null);

  const { data: offers = [], isLoading } = useQuery<Offer[]>({
    queryKey: ["/api/offers"],
  });

  const { data: domains = [] } = useQuery<Domain[]>({
    queryKey: ["/api/domains"],
  });

  const filteredOffers = offers.filter((offer) => {
    if (selectedStatus !== "all" && offer.status !== selectedStatus) return false;
    if (selectedDomain !== "all" && offer.domainId !== selectedDomain) return false;
    return true;
  });

  const stats = {
    total: offers.length,
    pending: offers.filter(o => o.status === "pending_approval").length,
    approved: offers.filter(o => o.status === "approved").length,
    sent: offers.filter(o => o.status === "sent").length,
    totalValue: offers
      .filter(o => o.status === "sent" || o.status === "approved")
      .reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0),
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight" data-testid="page-title">Oferte</h1>
        <p className="text-muted-foreground">
          Gestionați și trimiteți ofertele către clienți
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-muted flex items-center justify-center">
                <FileCheck className="h-5 w-5 text-muted-foreground" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.total}</p>
                <p className="text-xs text-muted-foreground">Total Oferte</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-yellow-100 dark:bg-yellow-900/20 flex items-center justify-center">
                <Clock className="h-5 w-5 text-yellow-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.pending}</p>
                <p className="text-xs text-muted-foreground">În Așteptare</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-green-100 dark:bg-green-900/20 flex items-center justify-center">
                <Send className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.sent}</p>
                <p className="text-xs text-muted-foreground">Trimise</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <DollarSign className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">€{stats.totalValue.toLocaleString("ro-RO")}</p>
                <p className="text-xs text-muted-foreground">Valoare Totală</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-wrap gap-4">
        <Select value={selectedStatus} onValueChange={setSelectedStatus}>
          <SelectTrigger className="w-48" data-testid="select-filter-status">
            <SelectValue placeholder="Filtrează după status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Toate Statusurile</SelectItem>
            <SelectItem value="draft">Ciornă</SelectItem>
            <SelectItem value="pending_approval">Așteaptă Aprobare</SelectItem>
            <SelectItem value="approved">Aprobată</SelectItem>
            <SelectItem value="sent">Trimisă</SelectItem>
            <SelectItem value="rejected">Respinsă</SelectItem>
          </SelectContent>
        </Select>

        <Select value={selectedDomain} onValueChange={setSelectedDomain}>
          <SelectTrigger className="w-48" data-testid="select-filter-domain">
            <SelectValue placeholder="Filtrează după domeniu" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Toate Domeniile</SelectItem>
            {domains.map((domain) => (
              <SelectItem key={domain.id} value={domain.id}>{domain.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardContent className="p-4">
                <div className="flex items-center gap-4">
                  <Skeleton className="h-12 w-12 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-5 w-48" />
                    <Skeleton className="h-4 w-32" />
                  </div>
                  <Skeleton className="h-8 w-24" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : filteredOffers.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <FileCheck className="h-12 w-12 text-muted-foreground/50 mb-4" />
            <h3 className="text-lg font-medium mb-2" data-testid="empty-offers-title">Nicio ofertă încă</h3>
            <p className="text-sm text-muted-foreground text-center">
              Ofertele vor apărea aici când sunt generate din cereri.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filteredOffers.map((offer) => (
            <OfferCard 
              key={offer.id} 
              offer={offer} 
              onView={() => setViewingOffer(offer)}
            />
          ))}
        </div>
      )}

      <OfferDetailDialog 
        offer={viewingOffer} 
        open={!!viewingOffer} 
        onOpenChange={(open) => !open && setViewingOffer(null)}
      />
    </div>
  );
}
