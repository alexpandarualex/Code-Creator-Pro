import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  Webhook, 
  Mail, 
  MessageSquare, 
  FileCheck, 
  Clock,
  Zap,
  ArrowRight,
  Settings,
  ExternalLink,
  AlertCircle
} from "lucide-react";
import type { OutboxEvent } from "@shared/schema";

const automationTemplates = [
  {
    id: "new-quote",
    name: "New Quote Notification",
    description: "Send webhook when a new quote request is received",
    trigger: "quote.created",
    icon: MessageSquare,
    enabled: true,
  },
  {
    id: "missing-details",
    name: "Missing Details Follow-up",
    description: "Automatically send email requesting missing information",
    trigger: "quote.missing_details",
    icon: AlertCircle,
    enabled: true,
  },
  {
    id: "offer-ready",
    name: "Offer Ready for Review",
    description: "Notify operator when an offer is ready for approval",
    trigger: "offer.pending_approval",
    icon: FileCheck,
    enabled: true,
  },
  {
    id: "offer-approved",
    name: "Send Approved Offer",
    description: "Automatically email the offer to client after approval",
    trigger: "offer.approved",
    icon: Mail,
    enabled: false,
  },
];

function AutomationCard({ automation }: { automation: typeof automationTemplates[0] }) {
  const Icon = automation.icon;

  return (
    <Card data-testid={`card-automation-${automation.id}`}>
      <CardContent className="p-4">
        <div className="flex items-start gap-4">
          <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
            <Icon className="h-5 w-5 text-primary" />
          </div>
          
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <h3 className="font-medium" data-testid={`text-automation-name-${automation.id}`}>{automation.name}</h3>
              <Badge variant={automation.enabled ? "default" : "secondary"} data-testid={`badge-automation-status-${automation.id}`}>
                {automation.enabled ? "Active" : "Disabled"}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground mb-2">{automation.description}</p>
            <div className="flex items-center gap-2 text-xs">
              <Badge variant="outline" data-testid={`badge-automation-trigger-${automation.id}`}>{automation.trigger}</Badge>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Switch checked={automation.enabled} data-testid={`switch-automation-${automation.id}`} />
            <Button variant="ghost" size="icon" data-testid={`button-automation-settings-${automation.id}`}>
              <Settings className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function OutboxEventCard({ event }: { event: OutboxEvent }) {
  return (
    <div className="flex items-center gap-3 p-3 rounded-lg border" data-testid={`card-event-${event.id}`}>
      <div className={`h-8 w-8 rounded-full flex items-center justify-center shrink-0 ${
        event.status === "delivered" ? "bg-green-100 dark:bg-green-900/20" :
        event.status === "failed" ? "bg-red-100 dark:bg-red-900/20" :
        "bg-yellow-100 dark:bg-yellow-900/20"
      }`}>
        {event.status === "delivered" ? (
          <Zap className="h-4 w-4 text-green-600" />
        ) : event.status === "failed" ? (
          <AlertCircle className="h-4 w-4 text-red-600" />
        ) : (
          <Clock className="h-4 w-4 text-yellow-600" />
        )}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate" data-testid={`text-event-type-${event.id}`}>{event.eventType}</p>
        <p className="text-xs text-muted-foreground" data-testid={`text-event-date-${event.id}`}>
          {new Date(event.createdAt).toLocaleString()}
        </p>
      </div>
      <Badge variant="outline" className="capitalize" data-testid={`badge-event-status-${event.id}`}>{event.status}</Badge>
    </div>
  );
}

export default function Automations() {
  const { data: events = [], isLoading } = useQuery<OutboxEvent[]>({
    queryKey: ["/api/outbox-events"],
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Automations</h1>
        <p className="text-muted-foreground">
          Configure webhooks and automated workflows via n8n
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <Webhook className="h-4 w-4" />
                n8n Integration
              </CardTitle>
              <CardDescription>
                Connect to n8n for advanced workflow automation
              </CardDescription>
            </div>
            <Button variant="outline" asChild>
              <a href="https://n8n.io" target="_blank" rel="noopener noreferrer">
                <ExternalLink className="h-4 w-4 mr-2" />
                Open n8n
              </a>
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4 p-4 rounded-lg bg-muted">
            <div className="flex items-center gap-2 flex-1">
              <Badge variant="outline">Webhook URL</Badge>
              <code className="text-sm bg-background px-2 py-1 rounded">
                {window.location.origin}/api/webhooks/n8n
              </code>
            </div>
            <Button variant="ghost" size="sm">
              Copy
            </Button>
          </div>
          <p className="text-xs text-muted-foreground mt-2">
            Use this URL in n8n's webhook trigger to receive events from VoiceCRM
          </p>
        </CardContent>
      </Card>

      <div>
        <h2 className="text-lg font-semibold mb-4">Automation Rules</h2>
        <div className="space-y-3">
          {automationTemplates.map((automation) => (
            <AutomationCard key={automation.id} automation={automation} />
          ))}
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Event Outbox</CardTitle>
          <CardDescription>
            Recent events sent to external webhooks
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="flex items-center gap-3 p-3 rounded-lg border">
                  <Skeleton className="h-8 w-8 rounded-full" />
                  <div className="flex-1 space-y-1">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-3 w-24" />
                  </div>
                  <Skeleton className="h-5 w-16" />
                </div>
              ))}
            </div>
          ) : events.length === 0 ? (
            <div className="text-center py-8">
              <Webhook className="h-8 w-8 text-muted-foreground/50 mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">No events yet</p>
              <p className="text-xs text-muted-foreground">
                Events will appear here when automations are triggered
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {events.slice(0, 10).map((event) => (
                <OutboxEventCard key={event.id} event={event} />
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Automation Flow</CardTitle>
          <CardDescription>
            How the system processes quote requests
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between gap-2 overflow-x-auto pb-2">
            <div className="flex flex-col items-center gap-2 text-center min-w-[100px]">
              <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
                <MessageSquare className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-xs font-medium">Quote Request</p>
                <p className="text-xs text-muted-foreground">Email / Widget</p>
              </div>
            </div>
            
            <ArrowRight className="h-4 w-4 text-muted-foreground shrink-0" />
            
            <div className="flex flex-col items-center gap-2 text-center min-w-[100px]">
              <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
                <Zap className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-xs font-medium">AI Processing</p>
                <p className="text-xs text-muted-foreground">Extract & Price</p>
              </div>
            </div>
            
            <ArrowRight className="h-4 w-4 text-muted-foreground shrink-0" />
            
            <div className="flex flex-col items-center gap-2 text-center min-w-[100px]">
              <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
                <FileCheck className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-xs font-medium">Generate Offer</p>
                <p className="text-xs text-muted-foreground">Template Fill</p>
              </div>
            </div>
            
            <ArrowRight className="h-4 w-4 text-muted-foreground shrink-0" />
            
            <div className="flex flex-col items-center gap-2 text-center min-w-[100px]">
              <div className="h-12 w-12 rounded-full bg-yellow-100 dark:bg-yellow-900/20 flex items-center justify-center">
                <Clock className="h-5 w-5 text-yellow-600" />
              </div>
              <div>
                <p className="text-xs font-medium">Human Review</p>
                <p className="text-xs text-muted-foreground">Approve / Edit</p>
              </div>
            </div>
            
            <ArrowRight className="h-4 w-4 text-muted-foreground shrink-0" />
            
            <div className="flex flex-col items-center gap-2 text-center min-w-[100px]">
              <div className="h-12 w-12 rounded-full bg-green-100 dark:bg-green-900/20 flex items-center justify-center">
                <Mail className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-xs font-medium">Send to Client</p>
                <p className="text-xs text-muted-foreground">Email / PDF</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
