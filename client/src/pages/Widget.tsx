import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Copy, Check, Mic, MessageSquare, Settings, Code } from "lucide-react";
import type { Domain, Tenant } from "@shared/schema";

export default function Widget() {
  const { toast } = useToast();
  const [selectedDomain, setSelectedDomain] = useState<string>("");
  const [copiedCode, setCopiedCode] = useState(false);
  const [widgetPosition, setWidgetPosition] = useState<string>("bottom-right");
  const [widgetColor, setWidgetColor] = useState<string>("#6366f1");

  const { data: domains = [] } = useQuery<Domain[]>({
    queryKey: ["/api/domains"],
  });

  const { data: tenant } = useQuery<Tenant>({
    queryKey: ["/api/tenant"],
  });

  const tenantId = tenant?.id || "";
  const widgetUrl = "/widget.js";

  const getEmbedCode = () => {
    if (!selectedDomain) return "";
    
    return `<!-- VoiceCRM Widget -->
<script>
  window.VoiceCRMConfig = {
    tenantId: "${tenantId}",
    domainId: "${selectedDomain}",
    position: "${widgetPosition}",
    primaryColor: "${widgetColor}",
  };
</script>
<script src="${widgetUrl}" async></script>`;
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(getEmbedCode());
    setCopiedCode(true);
    toast({ title: "Widget code copied to clipboard" });
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const selectedDomainData = domains.find(d => d.id === selectedDomain);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Widget</h1>
        <p className="text-muted-foreground">
          Embed the voice assistant on your website
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Configuration</CardTitle>
              <CardDescription>
                Customize the widget appearance and behavior
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Domain</Label>
                <Select value={selectedDomain} onValueChange={setSelectedDomain}>
                  <SelectTrigger data-testid="select-widget-domain">
                    <SelectValue placeholder="Select a domain" />
                  </SelectTrigger>
                  <SelectContent>
                    {domains.map((domain) => (
                      <SelectItem key={domain.id} value={domain.id}>
                        {domain.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Position</Label>
                <Select value={widgetPosition} onValueChange={setWidgetPosition}>
                  <SelectTrigger data-testid="select-widget-position">
                    <SelectValue placeholder="Select position" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="bottom-right">Bottom Right</SelectItem>
                    <SelectItem value="bottom-left">Bottom Left</SelectItem>
                    <SelectItem value="top-right">Top Right</SelectItem>
                    <SelectItem value="top-left">Top Left</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Primary Color</Label>
                <div className="flex gap-2">
                  <Input 
                    type="color" 
                    value={widgetColor} 
                    onChange={(e) => setWidgetColor(e.target.value)}
                    className="w-12 h-9 p-1"
                    data-testid="input-widget-color"
                  />
                  <Input 
                    type="text" 
                    value={widgetColor} 
                    onChange={(e) => setWidgetColor(e.target.value)}
                    className="flex-1"
                    data-testid="input-widget-color-hex"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Code className="h-4 w-4" />
                Embed Code
              </CardTitle>
              <CardDescription>
                Add this code to your website's HTML
              </CardDescription>
            </CardHeader>
            <CardContent>
              {selectedDomain ? (
                <div className="space-y-3">
                  <pre className="bg-muted p-4 rounded-lg overflow-x-auto text-sm">
                    <code>{getEmbedCode()}</code>
                  </pre>
                  <Button onClick={copyToClipboard} className="w-full" data-testid="button-copy-widget-code">
                    {copiedCode ? (
                      <>
                        <Check className="h-4 w-4 mr-2" />
                        Copied!
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4 mr-2" />
                        Copy Code
                      </>
                    )}
                  </Button>
                </div>
              ) : (
                <div className="text-center py-6 text-muted-foreground">
                  <p>Select a domain to generate the embed code</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Preview</CardTitle>
              <CardDescription>
                See how the widget will look on your website
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="relative bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-800 dark:to-slate-900 rounded-lg h-80 overflow-hidden" data-testid="widget-preview-container">
                <div className="absolute inset-4 bg-background rounded-lg shadow-sm border flex items-center justify-center">
                  <p className="text-muted-foreground text-sm">Your website content</p>
                </div>
                
                {selectedDomain && (
                  <div 
                    className={`absolute ${widgetPosition.includes('bottom') ? 'bottom-4' : 'top-4'} ${widgetPosition.includes('right') ? 'right-4' : 'left-4'}`}
                    data-testid="widget-preview-button"
                  >
                    <div 
                      className="h-14 w-14 rounded-full shadow-lg flex items-center justify-center cursor-pointer"
                      style={{ backgroundColor: widgetColor }}
                    >
                      <Mic className="h-6 w-6 text-white" />
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Features</CardTitle>
              <CardDescription>
                What the widget provides
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                    <Mic className="h-4 w-4 text-primary" />
                  </div>
                  <div>
                    <p className="font-medium text-sm">Voice Input</p>
                    <p className="text-xs text-muted-foreground">
                      Clients can speak their quote request naturally
                    </p>
                  </div>
                </div>
                
                <div className="flex items-start gap-3">
                  <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                    <MessageSquare className="h-4 w-4 text-primary" />
                  </div>
                  <div>
                    <p className="font-medium text-sm">AI Conversation</p>
                    <p className="text-xs text-muted-foreground">
                      Smart follow-up questions based on your domain schema
                    </p>
                  </div>
                </div>
                
                <div className="flex items-start gap-3">
                  <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                    <Settings className="h-4 w-4 text-primary" />
                  </div>
                  <div>
                    <p className="font-medium text-sm">Shadow DOM Isolation</p>
                    <p className="text-xs text-muted-foreground">
                      Widget styles won't affect your website design
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {selectedDomainData && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Domain Info</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">Name</span>
                    <span className="text-sm font-medium" data-testid="text-domain-name">{selectedDomainData.name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">Status</span>
                    <Badge variant={selectedDomainData.isActive ? "default" : "secondary"} data-testid="badge-domain-status">
                      {selectedDomainData.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">Pricing Logic</span>
                    <span className="text-sm" data-testid="text-pricing-logic">{selectedDomainData.pricingLogicType}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
