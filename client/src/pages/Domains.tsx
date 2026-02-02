import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Plus, Globe, Settings, FileText, Trash2, Edit } from "lucide-react";
import type { Domain } from "@shared/schema";

const domainFormSchema = z.object({
  name: z.string().min(2, "Numele trebuie să aibă cel puțin 2 caractere"),
  slug: z.string().min(3, "Slug-ul trebuie să aibă cel puțin 3 caractere"),
  companyName: z.string().optional(),
  description: z.string().optional(),
  aiSystemPrompt: z.string().min(10, "System prompt trebuie să aibă cel puțin 10 caractere"),
  extractionSchemaJson: z.string().transform((val, ctx) => {
    try {
      return JSON.parse(val);
    } catch {
      ctx.addIssue({ code: "custom", message: "Invalid JSON format" });
      return z.NEVER;
    }
  }),
  pricingLogicType: z.string().default("standard"),
  isActive: z.boolean().default(true),
});

type DomainFormValues = z.input<typeof domainFormSchema>;

function DomainCard({ domain, onEdit }: { domain: Domain; onEdit: () => void }) {
  const { toast } = useToast();

  const deleteMutation = useMutation({
    mutationFn: () => apiRequest("DELETE", `/api/domains/${domain.id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/domains"] });
      toast({ title: "Domain deleted successfully" });
    },
  });

  return (
    <Card className="relative">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
              <Globe className="h-5 w-5 text-primary" />
            </div>
            <div>
              <CardTitle className="text-base">{domain.name}</CardTitle>
              <CardDescription className="text-xs">
                {domain.pricingLogicType} pricing
              </CardDescription>
            </div>
          </div>
          <Badge variant={domain.isActive ? "default" : "secondary"}>
            {domain.isActive ? "Active" : "Inactive"}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {domain.description && (
          <p className="text-sm text-muted-foreground line-clamp-2">{domain.description}</p>
        )}
        
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <FileText className="h-3 w-3" />
          <span>
            {(domain.extractionSchemaJson as { requiredFields?: unknown[] })?.requiredFields?.length || 0} required fields
          </span>
        </div>

        <div className="flex gap-2 pt-2">
          <Button variant="outline" size="sm" onClick={onEdit} data-testid={`button-edit-domain-${domain.id}`}>
            <Edit className="h-3 w-3 mr-1" />
            Edit
          </Button>
          <Button 
            variant="ghost" 
            size="sm" 
            className="text-destructive hover:text-destructive"
            onClick={() => deleteMutation.mutate()}
            disabled={deleteMutation.isPending}
            data-testid={`button-delete-domain-${domain.id}`}
          >
            <Trash2 className="h-3 w-3" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function DomainFormDialog({ 
  open, 
  onOpenChange, 
  domain 
}: { 
  open: boolean; 
  onOpenChange: (open: boolean) => void; 
  domain?: Domain;
}) {
  const { toast } = useToast();
  const isEditing = !!domain;

  const form = useForm<DomainFormValues>({
    resolver: zodResolver(domainFormSchema),
    defaultValues: {
      name: domain?.name || "",
      slug: domain?.slug || "",
      companyName: domain?.companyName || "",
      description: domain?.description || "",
      aiSystemPrompt: domain?.aiSystemPrompt || `Ești un asistent AI pentru {domain_name}. 
Scopul tău este să colectezi toate informațiile necesare de la client pentru a genera o ofertă.
Fii profesionist, prietenos și pune întrebări de clarificare când este necesar.`,
      extractionSchemaJson: JSON.stringify(
        domain?.extractionSchemaJson || {
          requiredFields: [
            { name: "project_description", type: "text", label: "Project Description", required: true },
            { name: "budget_range", type: "text", label: "Budget Range", required: false },
            { name: "timeline", type: "text", label: "Timeline", required: true },
          ]
        }, 
        null, 
        2
      ),
      pricingLogicType: domain?.pricingLogicType || "standard",
      isActive: domain?.isActive ?? true,
    },
  });

  const mutation = useMutation({
    mutationFn: (data: DomainFormValues) => {
      if (isEditing) {
        return apiRequest("PATCH", `/api/domains/${domain.id}`, data);
      }
      return apiRequest("POST", "/api/domains", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/domains"] });
      toast({ title: isEditing ? "Domain updated successfully" : "Domain created successfully" });
      onOpenChange(false);
      form.reset();
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEditing ? "Editează Domeniu" : "Creează Domeniu Nou"}</DialogTitle>
          <DialogDescription>
            Configurează comportamentul AI și extracția datelor pentru acest domeniu.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit((data) => mutation.mutate(data))} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nume Domeniu</FormLabel>
                    <FormControl>
                      <Input placeholder="ex: Pergole & Terase" {...field} data-testid="input-domain-name" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="slug"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Slug (URL)</FormLabel>
                    <FormControl>
                      <Input placeholder="ex: tende.ro (doar domeniul)" {...field} data-testid="input-domain-slug" />
                    </FormControl>
                    <FormDescription>Introdu doar numele domeniului, fără https:// sau www.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="companyName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nume Companie</FormLabel>
                    <FormControl>
                      <Input placeholder="ex: PergolaTrade SRL" {...field} data-testid="input-company-name" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="pricingLogicType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Tip Preturi</FormLabel>
                    <FormControl>
                      <Input placeholder="standard, hourly, fixed" {...field} data-testid="input-pricing-logic" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Descriere</FormLabel>
                  <FormControl>
                    <Textarea 
                      placeholder="Descriere scurtă a domeniului de servicii..."
                      className="min-h-[60px]"
                      {...field} 
                      data-testid="input-domain-description"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="aiSystemPrompt"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Prompt AI</FormLabel>
                  <FormDescription>
                    Instrucțiuni pentru AI când gestionează conversațiile pentru acest domeniu.
                  </FormDescription>
                  <FormControl>
                    <Textarea 
                      className="min-h-[120px] font-mono text-sm"
                      placeholder="Ești un asistent AI..."
                      {...field} 
                      data-testid="input-ai-prompt"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="extractionSchemaJson"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Schema Extracție (JSON)</FormLabel>
                  <FormDescription>
                    Definește câmpurile pe care AI-ul trebuie să le extragă din conversații.
                  </FormDescription>
                  <FormControl>
                    <Textarea 
                      className="min-h-[150px] font-mono text-sm"
                      placeholder='{"requiredFields": [...]}'
                      {...field} 
                      data-testid="input-extraction-schema"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="isActive"
              render={({ field }) => (
                <FormItem className="flex items-center justify-between rounded-lg border p-3">
                  <div className="space-y-0.5">
                    <FormLabel className="text-base">Activ</FormLabel>
                    <FormDescription>
                      Activează acest domeniu pentru procesarea cererilor de ofertă
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} data-testid="switch-domain-active" />
                  </FormControl>
                </FormItem>
              )}
            />

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Anulează
              </Button>
              <Button type="submit" disabled={mutation.isPending} data-testid="button-save-domain">
                {mutation.isPending ? "Se salvează..." : isEditing ? "Actualizează" : "Creează Domeniu"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

export default function Domains() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingDomain, setEditingDomain] = useState<Domain | undefined>();

  const { data: domains = [], isLoading } = useQuery<Domain[]>({
    queryKey: ["/api/domains"],
  });

  const handleEdit = (domain: Domain) => {
    setEditingDomain(domain);
    setDialogOpen(true);
  };

  const handleCreate = () => {
    setEditingDomain(undefined);
    setDialogOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Domains</h1>
          <p className="text-muted-foreground">
            Configure service domains with AI prompts and extraction schemas
          </p>
        </div>
        <Button onClick={handleCreate} data-testid="button-create-domain">
          <Plus className="h-4 w-4 mr-2" />
          Add Domain
        </Button>
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardHeader>
                <Skeleton className="h-10 w-10 rounded-lg" />
                <Skeleton className="h-5 w-32 mt-2" />
                <Skeleton className="h-3 w-24" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-4 w-full mb-2" />
                <Skeleton className="h-4 w-2/3" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : domains.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Globe className="h-12 w-12 text-muted-foreground/50 mb-4" />
            <h3 className="text-lg font-medium mb-2">No domains configured</h3>
            <p className="text-sm text-muted-foreground text-center mb-4">
              Create your first domain to start configuring AI behavior and data extraction.
            </p>
            <Button onClick={handleCreate}>
              <Plus className="h-4 w-4 mr-2" />
              Create Domain
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {domains.map((domain) => (
            <DomainCard 
              key={domain.id} 
              domain={domain} 
              onEdit={() => handleEdit(domain)}
            />
          ))}
        </div>
      )}

      <DomainFormDialog 
        open={dialogOpen} 
        onOpenChange={setDialogOpen} 
        domain={editingDomain}
      />
    </div>
  );
}
